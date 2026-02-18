import mongoose from 'mongoose';

const notificationSchema = new mongoose.Schema({
  // Recipient
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  
  // School
  school: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'School',
    required: true
  },
  
  // Type
  type: {
    type: String,
    enum: ['academic', 'attendance', 'announcement', 'reminder', 'payment', 'system'],
    required: true
  },
  
  // Title
  title: {
    type: String,
    required: true,
    trim: true
  },
  
  // Message
  message: {
    type: String,
    required: true
  },
  
  // Related Entity (optional)
  relatedTo: {
    model: {
      type: String,
      enum: ['Report', 'Payment', 'Student', 'Class', null],
      default: null
    },
    id: {
      type: mongoose.Schema.Types.ObjectId,
      default: null
    }
  },
  
  // Child Info (for personalized notifications)
  childInfo: {
    studentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Student'
    },
    studentName: String,
    className: String
  },
  
  // Delivery Channels
  channels: {
    push: {
      type: Boolean,
      default: true
    },
    sms: {
      type: Boolean,
      default: false
    },
    email: {
      type: Boolean,
      default: false
    }
  },
  
  // Delivery Status
  deliveryStatus: {
    push: {
      sent: { type: Boolean, default: false },
      delivered: { type: Boolean, default: false },
      sentAt: { type: Date, default: null },
      deliveredAt: { type: Date, default: null }
    },
    sms: {
      sent: { type: Boolean, default: false },
      delivered: { type: Boolean, default: false },
      sentAt: { type: Date, default: null },
      deliveredAt: { type: Date, default: null }
    },
    email: {
      sent: { type: Boolean, default: false },
      delivered: { type: Boolean, default: false },
      sentAt: { type: Date, default: null },
      deliveredAt: { type: Date, default: null }
    }
  },
  
  // Read Status
  isRead: {
    type: Boolean,
    default: false
  },
  readAt: {
    type: Date,
    default: null
  },
  
  // Created By
  createdBy: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User'
  }
}, {
  timestamps: true
});

// Index for faster queries
notificationSchema.index({ recipient: 1, createdAt: -1 });
notificationSchema.index({ recipient: 1, isRead: 1 });
notificationSchema.index({ school: 1, type: 1 });

const Notification = mongoose.model('Notification', notificationSchema);

export default Notification;
