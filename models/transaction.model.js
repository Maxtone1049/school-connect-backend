import mongoose from 'mongoose';

const transactionSchema = new mongoose.Schema({
  // Transaction Reference
  reference: {
    type: String,
    required: true,
    unique: true
  },
  
  // Payment Event
  payment: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Payment',
    required: true
  },
  
  // School
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  
  // Student
  student: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Student',
    required: true
  },
  
  // Parent who made payment
  parent: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // Amount
  amount: {
    type: Number,
    required: true
  },
  
  // Currency
  currency: {
    type: String,
    default: 'NGN'
  },
  
  // Payment Method
  method: {
    type: String,
    enum: ['card', 'bank_transfer', 'ussd', 'wallet', 'cash', 'bank_deposit'],
    required: true
  },
  
  // Payment Provider (for online payments)
  provider: {
    type: String,
    enum: ['paystack', 'flutterwave', 'opay', 'manual', null],
    default: null
  },
  
  // Provider Reference
  providerReference: {
    type: String,
    default: null
  },
  
  // Status
  status: {
    type: String,
    enum: ['pending', 'success', 'failed', 'refunded'],
    default: 'pending'
  },
  
  // Paid At
  paidAt: {
    type: Date,
    default: null
  },
  
  // Metadata
  metadata: {
    type: mongoose.Schema.Types.Mixed,
    default: {}
  }
}, {
  timestamps: true
});

// Index for faster queries
transactionSchema.index({ reference: 1 });
transactionSchema.index({ payment: 1 });
transactionSchema.index({ student: 1 });
transactionSchema.index({ parent: 1 });
transactionSchema.index({ status: 1 });

const Transaction = mongoose.model('Transaction', transactionSchema);

export default Transaction;
