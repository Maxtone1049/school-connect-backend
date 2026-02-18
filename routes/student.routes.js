import express from 'express';
import { body, validationResult } from 'express-validator';
import Student from '../models/student.model.js';
import User from '../models/user.model.js';
import School from '../models/school.model.js';
import { protect, schoolAdminOnly, teacherOrAbove, checkLicense } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   POST /api/students
// @desc    Create a new student
// @access  Private/SchoolAdmin
router.post(
  '/',
  protect,
  schoolAdminOnly,
  checkLicense,
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('studentId').trim().notEmpty().withMessage('Student ID is required'),
    body('currentClass').trim().notEmpty().withMessage('Class is required'),
    body('parentEmail').optional().isEmail().withMessage('Invalid parent email')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { 
        firstName, 
        lastName, 
        studentId, 
        currentClass, 
        parentEmail, 
        parentPhone,
        dateOfBirth,
        gender,
        address,
        medicalInfo
      } = req.body;

      // Check if student ID exists in this school
      const studentExists = await Student.findOne({ 
        school: req.user.school, 
        studentId 
      });

      if (studentExists) {
        return res.status(400).json({ 
          success: false, 
          message: 'Student ID already exists in this school' 
        });
      }

      // Find or create parent
      let parent = await User.findOne({ email: parentEmail });
      
      if (!parent && parentEmail) {
        // Create new parent user
        const tempPassword = Math.random().toString(36).slice(-8);
        parent = await User.create({
          firstName: 'Parent',
          lastName: 'of ' + firstName,
          email: parentEmail,
          phone: parentPhone || '',
          password: tempPassword,
          role: 'parent',
          school: req.user.school
        });
      }

      if (!parent) {
        return res.status(400).json({ 
          success: false, 
          message: 'Parent email is required or parent not found' 
        });
      }

      const student = await Student.create({
        firstName,
        lastName,
        studentId,
        school: req.user.school,
        currentClass,
        parent: parent._id,
        dateOfBirth,
        gender,
        address,
        medicalInfo,
        createdBy: req.user._id
      });

      // Update school stats
      await School.findByIdAndUpdate(req.user.school, {
        $inc: { 'stats.totalStudents': 1, 'stats.totalParents': parentEmail ? 1 : 0 }
      });

      res.status(201).json({
        success: true,
        message: 'Student created successfully',
        data: await Student.findById(student._id)
          .populate('parent', 'firstName lastName email phone')
          .populate('currentClass', 'name level section')
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
  }
);

// @route   GET /api/students
// @desc    Get all students
// @access  Private
router.get('/', protect, async (req, res) => {
  try {
    let query = {};
    
    if (req.user.role === 'school_admin') {
      query.school = req.user.school;
    } else if (req.user.role === 'teacher') {
      query.school = req.user.school;
      // Teachers see students in their assigned classes
      if (req.user.assignedClasses && req.user.assignedClasses.length > 0) {
        query.currentClass = { $in: req.user.assignedClasses };
      }
    } else if (req.user.role === 'parent') {
      query.parent = req.user._id;
    } else if (req.user.role === 'admin' && req.query.school) {
      query.school = req.query.school;
    }

    const students = await Student.find(query)
      .populate('parent', 'firstName lastName email phone')
      .populate('currentClass', 'name level section')
      .populate('school', 'name code')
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

// @route   GET /api/students/:id
// @desc    Get student by ID
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id)
      .populate('parent', 'firstName lastName email phone')
      .populate('secondaryParent', 'firstName lastName email phone')
      .populate('currentClass', 'name level section')
      .populate('school', 'name code');

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Check authorization
    if (req.user.role === 'parent' && student.parent._id.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (req.user.role !== 'admin' && 
        req.user.role !== 'parent' &&
        student.school._id.toString() !== req.user.school?.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.json({
      success: true,
      data: student
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/students/:id
// @desc    Update student
// @access  Private/SchoolAdmin
router.put('/:id', protect, schoolAdminOnly, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Check if student belongs to user's school
    if (student.school.toString() !== req.user.school.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const { 
      firstName, 
      lastName, 
      currentClass, 
      dateOfBirth, 
      gender, 
      address, 
      medicalInfo,
      status 
    } = req.body;

    if (firstName) student.firstName = firstName;
    if (lastName) student.lastName = lastName;
    if (currentClass) student.currentClass = currentClass;
    if (dateOfBirth) student.dateOfBirth = dateOfBirth;
    if (gender) student.gender = gender;
    if (address) student.address = { ...student.address, ...address };
    if (medicalInfo) student.medicalInfo = { ...student.medicalInfo, ...medicalInfo };
    if (status) student.status = status;

    await student.save();

    res.json({
      success: true,
      message: 'Student updated successfully',
      data: await Student.findById(student._id)
        .populate('parent', 'firstName lastName email phone')
        .populate('currentClass', 'name level section')
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/students/:id
// @desc    Delete student
// @access  Private/SchoolAdmin
router.delete('/:id', protect, schoolAdminOnly, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Check if student belongs to user's school
    if (student.school.toString() !== req.user.school.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await Student.findByIdAndDelete(req.params.id);

    // Update school stats
    await School.findByIdAndUpdate(req.user.school, {
      $inc: { 'stats.totalStudents': -1 }
    });

    res.json({
      success: true,
      message: 'Student deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/students/:id/reports
// @desc    Get student reports
// @access  Private
router.get('/:id/reports', protect, async (req, res) => {
  try {
    const student = await Student.findById(req.params.id);

    if (!student) {
      return res.status(404).json({ success: false, message: 'Student not found' });
    }

    // Check authorization
    if (req.user.role === 'parent' && student.parent.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    if (req.user.role !== 'admin' && 
        req.user.role !== 'parent' &&
        student.school.toString() !== req.user.school?.toString()) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const Report = (await import('../models/report.model.js')).default;
    
    const reports = await Report.find({
      $or: [
        { class: student.currentClass, type: 'class' },
        { student: req.params.id, type: 'individual' }
      ]
    })
      .populate('teacher', 'firstName lastName')
      .populate('class', 'name level')
      .sort({ date: -1 });

    res.json({
      success: true,
      count: reports.length,
      data: reports
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

export default router;
