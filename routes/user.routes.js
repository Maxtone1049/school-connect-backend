import express from 'express';
import { body, validationResult } from 'express-validator';
import User from '../models/user.model.js';
import { protect, adminOnly, schoolAdminOnly } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   GET /api/users
// @desc    Get all users (Admin only)
// @access  Private/Admin
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const { role, school } = req.query;
    
    let query = {};
    if (role) query.role = role;
    if (school) query.school = school;

    const users = await User.find(query)
      .populate('school', 'name code')
      .select('-password')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: users.length,
      data: users
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/users/teachers
// @desc    Get all teachers for a school
// @access  Private/SchoolAdmin or Admin
router.get('/teachers', protect, async (req, res) => {
  try {
    let query = { role: 'teacher' };
    
    if (req.user.role === 'school_admin') {
      query.school = req.user.school;
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const teachers = await User.find(query)
      .populate('school', 'name code')
      .populate('assignedClasses', 'name level section')
      .select('-password')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: teachers.length,
      data: teachers
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/users/parents
// @desc    Get all parents for a school
// @access  Private/SchoolAdmin or Admin
router.get('/parents', protect, async (req, res) => {
  try {
    let query = { role: 'parent' };
    
    if (req.user.role === 'school_admin') {
      query.school = req.user.school;
    } else if (req.user.role !== 'admin') {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const parents = await User.find(query)
      .populate('school', 'name code')
      .select('-password')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: parents.length,
      data: parents
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   POST /api/users/teacher
// @desc    Create a new teacher (School Admin only)
// @access  Private/SchoolAdmin
router.post(
  '/teacher',
  protect,
  schoolAdminOnly,
  [
    body('firstName').trim().notEmpty().withMessage('First name is required'),
    body('lastName').trim().notEmpty().withMessage('Last name is required'),
    body('email').isEmail().withMessage('Please enter a valid email'),
    body('phone').trim().notEmpty().withMessage('Phone number is required'),
    body('password').isLength({ min: 6 }).withMessage('Password must be at least 6 characters')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { firstName, lastName, email, phone, password, subjects } = req.body;

      // Check if user exists
      const userExists = await User.findOne({ email });
      if (userExists) {
        return res.status(400).json({ success: false, message: 'User already exists' });
      }

      const teacher = await User.create({
        firstName,
        lastName,
        email,
        phone,
        password,
        role: 'teacher',
        school: req.user.school,
        subjects: subjects || []
      });

      res.status(201).json({
        success: true,
        message: 'Teacher created successfully',
        data: {
          id: teacher._id,
          firstName: teacher.firstName,
          lastName: teacher.lastName,
          email: teacher.email,
          phone: teacher.phone,
          role: teacher.role,
          subjects: teacher.subjects,
          school: teacher.school
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
  }
);

// @route   GET /api/users/:id
// @desc    Get user by ID
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const user = await User.findById(req.params.id)
      .populate('school', 'name code')
      .populate('assignedClasses', 'name level section')
      .select('-password');

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check authorization
    if (req.user.role !== 'admin' && 
        req.user._id.toString() !== req.params.id &&
        (req.user.role !== 'school_admin' || user.school?.toString() !== req.user.school.toString())) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    res.json({
      success: true,
      data: user
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/users/:id
// @desc    Update user
// @access  Private
router.put('/:id', protect, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check authorization
    if (req.user.role !== 'admin' && 
        req.user._id.toString() !== req.params.id &&
        (req.user.role !== 'school_admin' || user.school?.toString() !== req.user.school.toString())) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const { firstName, lastName, phone, subjects, assignedClasses, isActive } = req.body;

    if (firstName) user.firstName = firstName;
    if (lastName) user.lastName = lastName;
    if (phone) user.phone = phone;
    if (subjects) user.subjects = subjects;
    if (assignedClasses) user.assignedClasses = assignedClasses;
    if (isActive !== undefined && req.user.role !== 'parent') user.isActive = isActive;

    await user.save();

    res.json({
      success: true,
      message: 'User updated successfully',
      data: {
        id: user._id,
        firstName: user.firstName,
        lastName: user.lastName,
        email: user.email,
        phone: user.phone,
        role: user.role,
        subjects: user.subjects,
        assignedClasses: user.assignedClasses,
        isActive: user.isActive
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   DELETE /api/users/:id
// @desc    Delete user
// @access  Private/Admin or SchoolAdmin
router.delete('/:id', protect, async (req, res) => {
  try {
    const user = await User.findById(req.params.id);

    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // Check authorization
    if (req.user.role !== 'admin' && 
        (req.user.role !== 'school_admin' || user.school?.toString() !== req.user.school.toString())) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    await User.findByIdAndDelete(req.params.id);

    res.json({
      success: true,
      message: 'User deleted successfully'
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

export default router;
