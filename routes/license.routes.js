import express from 'express';
import { body, validationResult } from 'express-validator';
import License from '../models/license.model.js';
import School from '../models/school.model.js';
import { protect, adminOnly, schoolAdminOnly } from '../middleware/auth.middleware.js';

const router = express.Router();

// @route   POST /api/licenses
// @desc    Create new license codes (Admin only)
// @access  Private/Admin
router.post(
  '/',
  protect,
  adminOnly,
  [
    body('count').optional().isInt({ min: 1, max: 100 }).withMessage('Count must be between 1 and 100'),
    body('tier').optional().isIn(['basic', 'pro', 'enterprise']).withMessage('Invalid tier'),
    body('durationDays').optional().isInt({ min: 30 }).withMessage('Duration must be at least 30 days'),
    body('price').optional().isNumeric().withMessage('Price must be a number')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { count = 1, tier = 'basic', durationDays = 365, price = 0, notes } = req.body;

      const licenses = [];
      
      for (let i = 0; i < count; i++) {
        const license = await License.create({
          code: License.generateCode(),
          tier,
          durationDays,
          price,
          notes,
          createdBy: req.user._id
        });
        licenses.push(license);
      }

      res.status(201).json({
        success: true,
        message: `${count} license(s) created successfully`,
        data: licenses
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
  }
);

// @route   GET /api/licenses
// @desc    Get all licenses (Admin only)
// @access  Private/Admin
router.get('/', protect, adminOnly, async (req, res) => {
  try {
    const { status, tier } = req.query;
    
    let query = {};
    if (status) query.status = status;
    if (tier) query.tier = tier;

    const licenses = await License.find(query)
      .populate('school', 'name code')
      .populate('createdBy', 'firstName lastName')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      count: licenses.length,
      data: licenses
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   POST /api/licenses/activate
// @desc    Activate license for a school
// @access  Private/SchoolAdmin
router.post(
  '/activate',
  protect,
  schoolAdminOnly,
  [
    body('licenseCode').trim().notEmpty().withMessage('License code is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { licenseCode } = req.body;

      // Find the license
      const license = await License.findOne({ code: licenseCode.toUpperCase() });
      
      if (!license) {
        return res.status(404).json({ success: false, message: 'Invalid license code' });
      }

      if (license.status !== 'unused') {
        return res.status(400).json({ 
          success: false, 
          message: `License is already ${license.status}` 
        });
      }

      // Get the school
      const school = await School.findById(req.user.school);
      
      if (!school) {
        return res.status(404).json({ success: false, message: 'School not found' });
      }

      // Activate license
      await license.activate(school._id);

      // Update school with license info
      school.license.code = license.code;
      school.license.status = 'active';
      school.license.activatedAt = license.activatedAt;
      school.license.expiresAt = license.expiresAt;
      school.license.tier = license.tier;
      
      await school.save();

      res.json({
        success: true,
        message: 'License activated successfully',
        data: {
          license: {
            code: license.code,
            tier: license.tier,
            status: license.status,
            activatedAt: license.activatedAt,
            expiresAt: license.expiresAt,
            daysRemaining: license.getDaysRemaining()
          },
          school: {
            id: school._id,
            name: school.name,
            licenseStatus: school.license.status
          }
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
  }
);

// @route   POST /api/licenses/renew
// @desc    Renew school license (Admin only)
// @access  Private/Admin
router.post(
  '/renew',
  protect,
  adminOnly,
  [
    body('schoolId').trim().notEmpty().withMessage('School ID is required')
  ],
  async (req, res) => {
    try {
      const errors = validationResult(req);
      if (!errors.isEmpty()) {
        return res.status(400).json({ success: false, errors: errors.array() });
      }

      const { schoolId } = req.body;

      const school = await School.findById(schoolId);
      
      if (!school) {
        return res.status(404).json({ success: false, message: 'School not found' });
      }

      if (school.license.status !== 'active' && school.license.status !== 'expired') {
        return res.status(400).json({ 
          success: false, 
          message: 'License must be active or expired to renew' 
        });
      }

      // Renew license
      await school.renewLicense();

      // Update license document
      const license = await License.findOne({ code: school.license.code });
      if (license) {
        license.expiresAt = school.license.expiresAt;
        license.status = 'active';
        await license.save();
      }

      res.json({
        success: true,
        message: 'License renewed successfully',
        data: {
          school: {
            id: school._id,
            name: school.name,
            license: {
              status: school.license.status,
              expiresAt: school.license.expiresAt,
              daysRemaining: school.getLicenseDaysRemaining()
            }
          }
        }
      });
    } catch (error) {
      console.error(error);
      res.status(500).json({ success: false, message: 'Server error', error: error.message });
    }
  }
);

// @route   GET /api/licenses/check/:code
// @desc    Check license validity
// @access  Public
router.get('/check/:code', async (req, res) => {
  try {
    const license = await License.findOne({ code: req.params.code.toUpperCase() })
      .populate('school', 'name code');

    if (!license) {
      return res.status(404).json({ success: false, message: 'License not found' });
    }

    res.json({
      success: true,
      data: {
        code: license.code,
        status: license.status,
        tier: license.tier,
        isExpired: license.isExpired(),
        daysRemaining: license.getDaysRemaining(),
        activatedAt: license.activatedAt,
        expiresAt: license.expiresAt,
        school: license.school
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

// @route   GET /api/licenses/stats
// @desc    Get license statistics (Admin only)
// @access  Private/Admin
router.get('/stats/overview', protect, adminOnly, async (req, res) => {
  try {
    const stats = await License.aggregate([
      {
        $group: {
          _id: '$status',
          count: { $sum: 1 }
        }
      }
    ]);

    const tierStats = await License.aggregate([
      {
        $group: {
          _id: '$tier',
          count: { $sum: 1 },
          totalRevenue: { $sum: '$price' }
        }
      }
    ]);

    const totalLicenses = await License.countDocuments();
    const activeLicenses = await License.countDocuments({ status: 'active' });
    const expiredLicenses = await License.countDocuments({ status: 'expired' });
    const unusedLicenses = await License.countDocuments({ status: 'unused' });

    res.json({
      success: true,
      data: {
        total: totalLicenses,
        active: activeLicenses,
        expired: expiredLicenses,
        unused: unusedLicenses,
        byStatus: stats,
        byTier: tierStats
      }
    });
  } catch (error) {
    console.error(error);
    res.status(500).json({ success: false, message: 'Server error', error: error.message });
  }
});

export default router;
