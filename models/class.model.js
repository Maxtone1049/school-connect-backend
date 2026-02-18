import mongoose from 'mongoose';

const classSchema = new mongoose.Schema({
  // Class Name
  name: {
    type: String,
    required: [true, 'Class name is required'],
    trim: true
  },
  
  // Class Code (unique within school)
  code: {
    type: String,
    required: true
  },
  
  // School
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  
  // Class Level (e.g., Primary 1, JSS 1, SS 3)
  level: {
    type: String,
    required: true,
    trim: true
  },
  
  // Section (e.g., A, B, C for multiple arms)
  section: {
    type: String,
    default: 'A',
    trim: true,
    uppercase: true
  },
  
  // Class Teacher
  classTeacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    default: null
  },
  
  // Subjects taught in this class
  subjects: [{
    name: {
      type: String,
      required: true
    },
    teacher: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null
    }
  }],
  
  // Academic Year
  academicYear: {
    type: String,
    default: () => new Date().getFullYear().toString()
  },
  
  // Term
  term: {
    type: String,
    enum: ['first', 'second', 'third'],
    default: 'first'
  },
  
  // Capacity
  capacity: {
    type: Number,
    default: 40
  },
  
  // Current student count
  studentCount: {
    type: Number,
    default: 0
  },
  
  // Status
  isActive: {
    type: Boolean,
    default: true
  },
  
  // Created By
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Compound index for unique class code within a school
classSchema.index({ school: 1, code: 1 }, { unique: true });

// Method to get full class name
classSchema.methods.getFullName = function() {
  return `${this.level} ${this.section}`;
};

const Class = mongoose.model('Class', classSchema);

export default Class;
