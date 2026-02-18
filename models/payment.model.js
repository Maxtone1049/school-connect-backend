import mongoose from 'mongoose';

const paymentSchema = new mongoose.Schema({
  // Payment Title/Description
  title: {
    type: String,
    required: [true, 'Payment title is required'],
    trim: true
  },
  
  // School
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  
  // Payment Type
  type: {
    type: String,
    enum: ['school_fees', 'pta_levy', 'event', 'exam', 'excursion', 'uniform', 'book', 'other'],
    required: true
  },
  
  // Amount
  amount: {
    type: Number,
    required: [true, 'Amount is required'],
    min: [0, 'Amount cannot be negative']
  },
  
  // Currency
  currency: {
    type: String,
    default: 'NGN'
  },
  
  // Target (who should pay)
  target: {
    type: {
      type: String,
      enum: ['class', 'student', 'school'],
      required: true
    },
    class: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Class',
      default: null
    },
    student: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student',
      default: null
    }
  },
  
  // Due Date
  dueDate: {
    type: Date,
    required: true
  },
  
  // Academic Term
  term: {
    type: String,
    enum: ['first', 'second', 'third'],
    required: true
  },
  
  // Academic Year
  academicYear: {
    type: String,
    default: () => new Date().getFullYear().toString()
  },
  
  // Created By
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Status
  status: {
    type: String,
    enum: ['active', 'closed', 'cancelled'],
    default: 'active'
  },
  
  // Description/Notes
  description: {
    type: String,
    trim: true
  },
  
  // Total expected amount (calculated)
  totalExpected: {
    type: Number,
    default: 0
  },
  
  // Total collected
  totalCollected: {
    type: Number,
    default: 0
  },
  
  // Number of payers
  payerCount: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Index for faster queries
paymentSchema.index({ school: 1, status: 1 });
paymentSchema.index({ school: 1, type: 1 });
paymentSchema.index({ dueDate: 1 });

const Payment = mongoose.model('Payment', paymentSchema);

export default Payment;
