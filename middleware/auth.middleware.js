import jwt from 'jsonwebtoken';
import User from '../models/user.model.js';

// Protect routes - verify JWT token
export const protect = async (req, res, next) => {
  let token;

  if (req.headers.authorization && req.headers.authorization.startsWith('Bearer')) {
    try {
      // Get token from header
      token = req.headers.authorization.split(' ')[1];

      // Verify token
      const decoded = jwt.verify(token, process.env.JWT_SECRET);

      // Get user from token
      req.user = await User.findById(decoded.id).select('-password');

      if (!req.user) {
        return res.status(401).json({ success: false, message: 'User not found' });
      }

      next();
    } catch (error) {
      console.error(error);
      return res.status(401).json({ success: false, message: 'Not authorized, token failed' });
    }
  }

  if (!token) {
    return res.status(401).json({ success: false, message: 'Not authorized, no token' });
  }
};

// Admin only middleware
export const adminOnly = (req, res, next) => {
  if (req.user && req.user.role === 'admin') {
    next();
  } else {
    return res.status(403).json({ success: false, message: 'Not authorized as admin' });
  }
};

// School Sub Admin middleware
export const schoolAdminOnly = (req, res, next) => {
  if (req.user && (req.user.role === 'school_admin' || req.user.role === 'admin')) {
    next();
  } else {
    return res.status(403).json({ success: false, message: 'Not authorized as school admin' });
  }
};

// Teacher or above middleware
export const teacherOrAbove = (req, res, next) => {
  if (req.user && ['teacher', 'school_admin', 'admin'].includes(req.user.role)) {
    next();
  } else {
    return res.status(403).json({ success: false, message: 'Not authorized as teacher' });
  }
};

// Parent middleware
export const parentOnly = (req, res, next) => {
  if (req.user && req.user.role === 'parent') {
    next();
  } else {
    return res.status(403).json({ success: false, message: 'Not authorized as parent' });
  }
};

// Check license validity middleware
export const checkLicense = async (req, res, next) => {
  try {
    const School = (await import('../models/school.model.js')).default;
    
    // If user is admin, skip license check
    if (req.user.role === 'admin') {
      return next();
    }

    let schoolId;
    
    // Get school ID based on user role
    if (req.user.role === 'school_admin') {
      schoolId = req.user.school;
    } else if (req.user.role === 'teacher') {
      schoolId = req.user.school;
    } else if (req.user.role === 'parent') {
      // For parents, check if they have children in the school
      const Student = (await import('../models/student.model.js')).default;
      const children = await Student.find({ parent: req.user._id });
      if (children.length === 0) {
        return res.status(403).json({ success: false, message: 'No children linked to account' });
      }
      schoolId = children[0].school;
    }

    if (!schoolId) {
      return res.status(403).json({ success: false, message: 'No school associated with user' });
    }

    const school = await School.findById(schoolId);
    
    if (!school) {
      return res.status(404).json({ success: false, message: 'School not found' });
    }

    if (!school.isLicenseValid()) {
      return res.status(403).json({ 
        success: false, 
        message: 'School license has expired. Please renew to continue.',
        licenseStatus: 'expired',
        expiryDate: school.licenseExpiry
      });
    }

    req.school = school;
    next();
  } catch (error) {
    console.error(error);
    return res.status(500).json({ success: false, message: 'Error checking license' });
  }
};
