import express from 'express';
import { body, validationResult } from 'express-validator';
import Class from '../models/class.model.js';
import User from '../models/user.model.js';
import { protect, adminOnly, schoolAdminOnly, checkLicense } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   POST /api/classes
// @desc    Create a new class
// @access  Private/SchoolAdmin
router.post(
  '/',
  protect,
  schoolAdminOnly,
  checkLicense,
  [
    body('name').trim().notEmpty().withMessage('Class name is required'),
    body('level').trim().notEmpty().withMessage('Class level is required'),
    body('section').optional().trim().isLength({ max: 5 }).withMessage('Section too long')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { name, level, section = 'A', capacity, classTeacher } = req.body;

      // Generate class code
      const code = `${level.replace(/\s/g, '').toUpperCase()}-${section}`;

      // Check if class exists
      const classExists = await Class.findOne({ 
        school: req.user.school, 
        code 
      });

      if (classExists) {
        return res.status(400).json({ 
          success: false, 
          message: 'Class with this level and section already exists' 
        });
      }

      const newClass = await Class.create({
        name,
        code,
        level,
        section: section.toUpperCase(),
        school: req.user.school,
        capacity: capacity || 40,
        classTeacher: classTeacher || null,
        createdBy: req.user._id
      });

      res.status(201).json({
        success: true,
        message: 'Class created successfully',
        data: newClass
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
  }
);

// @route   GET /api/classes
// @desc    Get all classes for a school
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    let query = {};
    
    if (req.user.role === 'school_admin') {
      query.school = req.user.school;
    } else if (req.user.role === 'teacher') {
      query.school = req.user.school;
      query.$or = [
        { classTeacher: req.user._id },
        { _id: { $in: req.user.assignedClasses || [] } }
      ];
    } else if (req.user.role === 'admin') {
      // Admin can see all classes or filter by school
      if (req.query.school) {
        query.school = req.query.school;
      }
    } else {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const classes = await Class.find(query)
      .populate('classTeacher', 'firstName lastName email')
      .populate('school', 'name code')
      .sort({ level: 1, section: 1 });

    res.json({
      success: true,
      count: classes.length,
      data: classes
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/classes/:id
// @desc    Get class by ID
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id)
      .populate('classTeacher', 'firstName lastName email phone')
      .populate('school', 'name code')
      .populate('subjects.teacher', 'firstName lastName');

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    // Check authorization
    if (req.user.role !== 'admin' && 
        classData.school._id.toString() !== req.user.school?.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.json({
      success: true,
      data: classData
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/classes/:id
// @desc    Update class
// @access  Private/SchoolAdmin
router.put('/:id', protect, schoolAdminOnly, async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    // Check if class belongs to user's school
    if (classData.school.toString() !== req.user.school.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const { name, classTeacher, capacity, subjects, isActive } = req.body;

    if (name) classData.name = name;
    if (classTeacher !== undefined) classData.classTeacher = classTeacher;
    if (capacity) classData.capacity = capacity;
    if (subjects) classData.subjects = subjects;
    if (isActive !== undefined) classData.isActive = isActive;

    await classData.save();

    res.json({
      success: true,
      message: 'Class updated successfully',
      data: classData
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/classes/:id
// @desc    Delete class
// @access  Private/SchoolAdmin
router.delete('/:id', protect, schoolAdminOnly, async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    // Check if class belongs to user's school
    if (classData.school.toString() !== req.user.school.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await Class.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'Class deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/classes/:id/students
// @desc    Get all students in a class
// @access  Private
router.get('/:id/students', protect, async (req, res) => {
  try {
    const classData = await Class.findById(req.params.id);

    if (!classData) {
      return res.status(404).json({ success: false, message: 'Class not found' });
    }

    // Check authorization
    if (req.user.role !== 'admin' && 
        classData.school.toString() !== req.user.school?.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const Student = (await import('../models/student.model.js')).default;
    
    const students = await Student.find({ 
      currentClass: req.params.id,
      status: 'active'
    })
      .populate('parent', 'firstName lastName email phone')
      .sort({ firstName: 1 });

    res.json({
      success: true,
      count: students.length,
      data: students
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

export default router;
