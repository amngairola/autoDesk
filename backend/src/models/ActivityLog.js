const mongoose = require('mongoose');

const activityLogSchema = new mongoose.Schema(
  {
    ticket: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Ticket',
      required: [true, 'Activity log must be associated with a ticket'],
      index: true,
    },
    actor: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Activity log must record an actor'],
    },
    action: {
      type: String,
      required: true,
      enum: {
        values: [
          'TICKET_CREATED',
          'TICKET_UPDATED',
          'PRIORITY_CHANGED',
          'STATUS_CHANGED',
          'COMMENT_ADDED',
          'TICKET_RESOLVED',
          'TICKET_DELETED',
        ],
        message: '{VALUE} is not a recognized activity action',
      },
    },
    details: {
      type: mongoose.Schema.Types.Mixed,
      default: {},
    },
    eventId: { type: mongoose.Schema.Types.ObjectId, ref: 'OutboxEvent' },
  },
  {
    timestamps: true,
  }
);

activityLogSchema.index({ ticket: 1, createdAt: -1 });
activityLogSchema.index({ eventId: 1 }, { unique: true, sparse: true });

const ActivityLog = mongoose.model('ActivityLog', activityLogSchema);

module.exports = ActivityLog;
