const mongoose = require('mongoose');

const notificationSchema = new mongoose.Schema(
  {
    recipient: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Notification must have a recipient'],
      index: true,
    },
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: [true, 'Notification must reference a ticket'],
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    type: {
      type: String,
      required: true,
      enum: [
        'TICKET_CREATED',
        'STATUS_UPDATED',
        'PRIORITY_UPDATED',
        'NEW_COMMENT',
        'TICKET_ASSIGNED',
        'TICKET_RESOLVED',
        'TICKET_DELETED',
      ],
    },
    isRead: {
      type: Boolean,
      default: false,
      index: true,
    },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'OutboxEvent' },
  },
  {
    timestamps: true,
  }
);

notificationSchema.index({ recipient: 1, isRead: 1, createdAt: -1 });
notificationSchema.index({ eventId: 1, recipient: 1 }, { unique: true, sparse: true });

const Notification = mongoose.model('Notification', notificationSchema);

module.exports = Notification;
