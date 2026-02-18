import mongoose from 'mongoose';

const reportSchema = new mongoose.Schema({
  // Report Type
  type: {
    type: String,
    enum: ['class', 'individual'],
    required: true
  },
  
  // School
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  
  // Class
  class: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Class',
    required: true
  },
  
  // Teacher who created the report
  teacher: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Subject
  subject: {
    type: String,
    required: true,
    trim: true
  },
  
  // Date of lesson
  date: {
    type: Date,
    default: Date.now,
    required: true
  },
  
  // Lesson Details
  lesson: {
    topic: {
      type: String,
      required: true,
      trim: true
    },
    keyPoints: {
      type: String,
      required: true
    },
    assignment: {
      type: String,
      default: null
    }
  },
  
  // For individual reports - specific student
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    default: null
  },
  
  // For individual reports - note type
  noteType: {
    type: String,
    enum: ['academic', 'behavioral', 'general'],
    default: null
  },
  
  // For individual reports - note content
  note: {
    type: String,
    default: null
  },
  
  // Recipients (for tracking who received this report)
  recipients: [{
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student'
    },
    parent: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User'
    },
    sentAt: {
      type: Date,
      default: Date.now
    },
    readAt: {
      type: Date,
      default: null
    },
    delivered: {
      type: Boolean,
      default: false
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
  
  // Status
  status: {
    type: String,
    enum: ['draft', 'sent', 'archived'],
    default: 'sent'
  }
}, {
  timestamps: true
});

// Index for faster queries
reportSchema.index({ school: 1, date: -1 });
reportSchema.index({ class: 1, date: -1 });
reportSchema.index({ teacher: 1 });
reportSchema.index({ student: 1 });
reportSchema.index({ type: 1 });

const Report = mongoose.model('Report', reportSchema);

export default Report;
