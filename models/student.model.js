import mongoose from 'mongoose';

const studentSchema = new mongoose.Schema({
  // Student Information
  firstName: {
    type: String,
    required: [true, 'First name is required'],
    trim: true
  },
  lastName: {
    type: String,
    required: [true, 'Last name is required'],
    trim: true
  },
  
  // Student ID (unique within school)
  studentId: {
    type: String,
    required: true
  },
  
  // School
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  
  // Current Class
  currentClass: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  
  // Parent/Guardian
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Additional Parent/Guardian (optional)
  secondaryParent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  
  // Date of Birth
  dateOfBirth: {
    type: Date
  },
  
  // Gender
  gender: {
    type: String,
    enum: ['male', 'female', 'other'],
    default: 'other'
  },
  
  // Address
  address: {
    street: String,
    city: String,
    state: String
  },
  
  // Admission Information
  admissionDate: {
    type: Date,
    default: Date.now
  },
  
  // Academic Year
  academicYear: {
    type: String,
    default: () => new Date().getFullYear().toString()
  },
  
  // Status
  status: {
    type: String,
    enum: ['active', 'inactive', 'graduated', 'transferred', 'suspended'],
    default: 'active'
  },
  
  // Profile Picture
  profilePicture: {
    type: String,
    default: null
  },
  
  // Medical Information
  medicalInfo: {
    bloodGroup: String,
    allergies: [String],
    conditions: [String],
    emergencyContact: {
      name: String,
      phone: String,
      relationship: String
    }
  },
  
  // Created By
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Virtual for full name
studentSchema.virtual('fullName').get(function() {
  return `${this.firstName} ${this.lastName}`;
});

// Compound index for unique student ID within a school
studentSchema.index({ school: 1, studentId: 1 }, { unique: true });
studentSchema.index({ parent: 1 });
studentSchema.index({ currentClass: 1 });

const Student = mongoose.model('Student', studentSchema);

export default Student;
