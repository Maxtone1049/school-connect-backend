import mongoose from 'mongoose';

const schoolSchema = new mongoose.Schema({
  // Basic Information
  name: {
    type: String,
    required: [true, 'School name is required'],
    trim: true,
    maxlength: [100, 'School name cannot exceed 100 characters']
  },
  
  // Unique School Code (for identification)
  code: {
    type: String,
    unique: true,
    required: true,
    uppercase: true
  },
  
  // Address
  address: {
    street: { type: String, trim: true },
    city: { type: String, trim: true },
    state: { type: String, trim: true },
    country: { type: String, default: 'Nigeria', trim: true }
  },
  
  // Contact
  email: {
    type: String,
    trim: true,
    lowercase: true
  },
  phone: {
    type: String,
    trim: true
  },
  
  // School Type
  type: {
    type: String,
    enum: ['primary', 'secondary', 'combined', 'nursery', 'creche'],
    default: 'primary'
  },
  
  // School Category
  category: {
    type: String,
    enum: ['public', 'private', 'missionary', 'international'],
    default: 'private'
  },
  
  // License Information
  license: {
    code: {
      type: String,
      unique: true,
      sparse: true
    },
    status: {
      type: String,
      enum: ['inactive', 'active', 'expired', 'suspended'],
      default: 'inactive'
    },
    activatedAt: {
      type: Date,
      default: null
    },
    expiresAt: {
      type: Date,
      default: null
    },
    tier: {
      type: String,
      enum: ['basic', 'pro', 'enterprise'],
      default: 'basic'
    }
  },
  
  // Branding
  branding: {
    logo: {
      type: String,
      default: null
    },
    primaryColor: {
      type: String,
      default: '#10B981'
    },
    secondaryColor: {
      type: String,
      default: '#3B82F6'
    }
  },
  
  // Modules (can be enabled/disabled by school admin)
  modules: {
    payments: {
      type: Boolean,
      default: false
    },
    attendance: {
      type: Boolean,
      default: true
    },
    reports: {
      type: Boolean,
      default: true
    },
    announcements: {
      type: Boolean,
      default: true
    },
    analytics: {
      type: Boolean,
      default: true
    }
  },
  
  // Payment Settings
  paymentSettings: {
    bankAccount: {
      bankName: String,
      accountNumber: String,
      accountName: String
    },
    paystackEnabled: {
      type: Boolean,
      default: false
    },
    flutterwaveEnabled: {
      type: Boolean,
      default: false
    }
  },
  
  // Academic Year Settings
  academicYear: {
    currentTerm: {
      type: String,
      enum: ['first', 'second', 'third'],
      default: 'first'
    },
    termStartDate: Date,
    termEndDate: Date
  },
  
  // Statistics
  stats: {
    totalStudents: {
      type: Number,
      default: 0
    },
    totalTeachers: {
      type: Number,
      default: 0
    },
    totalParents: {
      type: Number,
      default: 0
    },
    totalReports: {
      type: Number,
      default: 0
    }
  },
  
  // Status
  isActive: {
    type: Boolean,
    default: true
  },
  
  // Created By (General Admin)
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Index for faster queries
schoolSchema.index({ code: 1 });
schoolSchema.index({ 'license.code': 1 });
schoolSchema.index({ 'license.status': 1 });

// Method to check if license is valid
schoolSchema.methods.isLicenseValid = function() {
  if (this.license.status !== 'active') {
    return false;
  }
  
  if (!this.license.expiresAt) {
    return false;
  }
  
  return new Date() < this.license.expiresAt;
};

// Method to get license days remaining
schoolSchema.methods.getLicenseDaysRemaining = function() {
  if (!this.license.expiresAt || this.license.status !== 'active') {
    return 0;
  }
  
  const now = new Date();
  const expiry = new Date(this.license.expiresAt);
  const diffTime = expiry - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays > 0 ? diffDays : 0;
};

// Method to activate license
schoolSchema.methods.activateLicense = function(licenseCode, tier = 'basic') {
  const durationDays = parseInt(process.env.LICENSE_DURATION_DAYS) || 365;
  const expiresAt = new Date();
  expiresAt.setDate(expiresAt.getDate() + durationDays);
  
  this.license.code = licenseCode;
  this.license.status = 'active';
  this.license.activatedAt = new Date();
  this.license.expiresAt = expiresAt;
  this.license.tier = tier;
  
  return this.save();
};

// Method to renew license
schoolSchema.methods.renewLicense = function() {
  if (this.license.status !== 'active' && this.license.status !== 'expired') {
    throw new Error('License must be active or expired to renew');
  }
  
  const durationDays = parseInt(process.env.LICENSE_DURATION_DAYS) || 365;
  const currentExpiry = this.license.expiresAt && new Date(this.license.expiresAt) > new Date() 
    ? new Date(this.license.expiresAt) 
    : new Date();
  
  currentExpiry.setDate(currentExpiry.getDate() + durationDays);
  
  this.license.status = 'active';
  this.license.expiresAt = currentExpiry;
  
  return this.save();
};

const School = mongoose.model('School', schoolSchema);

export default School;
