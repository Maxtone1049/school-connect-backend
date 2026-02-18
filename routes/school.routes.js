import express from 'express';
import { body, validationResult } from 'express-validator';
import School from '../models/school.model.js';
import User from '../models/user.model.js';
import { protect, adminOnly, schoolAdminOnly, checkLicense } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   POST /api/schools
// @desc    Create a new school (Admin only)
// @access  Private/Admin
router.post(
  '/',
  protect,
  adminOnly,
  [
    body('name').trim().notEmpty().withMessage('School name is required'),
    body('code').trim().notEmpty().withMessage('School code is required'),
    body('type').optional().isIn(['primary', 'secondary', 'combined', 'nursery', 'creche']),
    body('category').optional().isIn(['public', 'private', 'missionary', 'international'])
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { name, code, type, category, address, email, phone } = req.body;

      // Check if school code exists
      const schoolExists = await School.findOne({ code: code.toUpperCase() });
      if (schoolExists) {
        return res.status(400).json({ success: false, message: 'School code already exists' });
      }

      const school = await School.create({
        name,
        code: code.toUpperCase(),
        type,
        category,
        address,
        email,
        phone,
        createdBy: req.user._id
      });

      res.status(201).json({
        success: true,
        message: 'School created successfully',
        data: school
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
  }
);

// @route   GET /api/schools
// @desc    Get all schools
// @access  Private/Admin
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const schools = await School.find()
      .populate('createdBy', 'firstName lastName email')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: schools.length,
      data: schools
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/schools/my-school
// @desc    Get current user's school
// @access  Private
router.get('/my-school', protect, async (req, res) => {
  try {
    let school;
    
    if (req.user.role === 'admin') {
      return res.status(400).json({ success: false, message: 'Admin does not have a specific school' });
    }
    
    if (req.user.school) {
      school = await School.findById(req.user.school);
    }
    
    if (!school) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    // Check license status
    const licenseStatus = {
      status: school.license.status,
      isValid: school.isLicenseValid(),
      daysRemaining: school.getLicenseDaysRemaining(),
      tier: school.license.tier,
      expiresAt: school.license.expiresAt
    };

    res.json({
      success: true,
      data: {
        ...school.toObject(),
        licenseStatus
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/schools/:id
// @desc    Get school by ID
// @access  Private
router.get('/:id', protect, async (req, res) => {
  try {
    const school = await School.findById(req.params.id)
      .populate('createdBy', 'firstName lastName email');

    if (!school) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    res.json({
      success: true,
      data: school
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   PUT /api/schools/:id
// @desc    Update school
// @access  Private/SchoolAdmin or Admin
router.put('/:id', protect, async (req, res) => {
  try {
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    // Check authorization
    if (req.user.role !== 'admin' && 
        (req.user.role !== 'school_admin' || req.user.school.toString() !== req.params.id)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    const { name, address, email, phone, branding, modules, paymentSettings } = req.body;

    if (name) school.name = name;
    if (address) school.address = { ...school.address, ...address };
    if (email) school.email = email;
    if (phone) school.phone = phone;
    if (branding) school.branding = { ...school.branding, ...branding };
    if (modules) school.modules = { ...school.modules, ...modules };
    if (paymentSettings) school.paymentSettings = { ...school.paymentSettings, ...paymentSettings };

    await school.save();

    res.json({
      success: true,
      message: 'School updated successfully',
      data: school
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/schools/:id/stats
// @desc    Get school statistics
// @access  Private
router.get('/:id/stats', protect, async (req, res) => {
  try {
    const school = await School.findById(req.params.id);

    if (!school) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    // Check authorization
    if (req.user.role !== 'admin' && 
        (req.user.role !== 'school_admin' || req.user.school.toString() !== req.params.id)) {
      return res.status(403).json({ success: false, message: 'Not authorized' });
    }

    // Get actual counts
    const teacherCount = await User.countDocuments({ school: req.params.id, role: 'teacher' });
    const parentCount = await User.countDocuments({ school: req.params.id, role: 'parent' });

    res.json({
      success: true,
      data: {
        ...school.stats,
        totalTeachers: teacherCount,
        totalParents: parentCount,
        licenseStatus: {
          status: school.license.status,
          isValid: school.isLicenseValid(),
          daysRemaining: school.getLicenseDaysRemaining(),
          tier: school.license.tier,
          expiresAt: school.license.expiresAt
        }
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

export default router;
