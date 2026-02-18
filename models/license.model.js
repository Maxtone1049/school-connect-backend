import mongoose from 'mongoose';

const licenseSchema = new mongoose.Schema({
  // License Code (unique identifier)
  code: {
    type: String,
    required: true,
    unique: true,
    uppercase: true
  },
  
  // License Tier
  tier: {
    type: String,
    enum: ['basic', 'pro', 'enterprise'],
    default: 'basic'
  },
  
  // Status
  status: {
    type: String,
    enum: ['unused', 'active', 'expired', 'suspended'],
    default: 'unused'
  },
  
  // Duration in days
  durationDays: {
    type: Number,
    default: 365
  },
  
  // School that activated this license
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    default: null
  },
  
  // Activation Details
  activatedAt: {
    type: Date,
    default: null
  },
  
  expiresAt: {
    type: Date,
    default: null
  },
  
  // Pricing
  price: {
    type: Number,
    default: 0
  },
  
  currency: {
    type: String,
    default: 'NGN'
  },
  
  // Created By (General Admin)
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Notes
  notes: {
    type: String,
    trim: true
  },
  
  // For tracking
  isActive: {
    type: Boolean,
    default: true
  }
}, {
  timestamps: true
});

// Index for faster queries
licenseSchema.index({ code: 1 });
licenseSchema.index({ status: 1 });
licenseSchema.index({ school: 1 });

// Pre-save middleware to generate license code if not provided
licenseSchema.pre('save', function(next) {
  if (!this.code) {
    this.code = generateLicenseCode();
  }
  next();
});

// Static method to generate unique license code
licenseSchema.statics.generateCode = function() {
  const prefix = 'USC';
  const timestamp = Date.now().toString(36).toUpperCase();
  const random = Math.random().toString(36).substring(2, 6).toUpperCase();
  return `${prefix}-${timestamp}-${random}`;
};

// Method to activate license for a school
licenseSchema.methods.activate = function(schoolId) {
  this.school = schoolId;
  this.status = 'active';
  this.activatedAt = new Date();
  
  const expiryDate = new Date();
  expiryDate.setDate(expiryDate.getDate() + this.durationDays);
  this.expiresAt = expiryDate;
  
  return this.save();
};

// Method to check if license is expired
licenseSchema.methods.isExpired = function() {
  if (!this.expiresAt) return false;
  return new Date() > this.expiresAt;
};

// Method to get days remaining
licenseSchema.methods.getDaysRemaining = function() {
  if (!this.expiresAt || this.status !== 'active') {
    return 0;
  }
  
  const now = new Date();
  const expiry = new Date(this.expiresAt);
  const diffTime = expiry - now;
  const diffDays = Math.ceil(diffTime / (1000 * 60 * 60 * 24));
  
  return diffDays > 0 ? diffDays : 0;
};

const License = mongoose.model('License', licenseSchema);

export default License;
