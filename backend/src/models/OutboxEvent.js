const mongoose = require('mongoose');

const outboxEventSchema = new mongoose.Schema({
  type: { type: String, required: true },
  payload: { type: mongoose.Schema.Types.Mixed, required: true },
  status: { type: String, enum: ['PENDING', 'PROCESSING', 'PROCESSED', 'FAILED'], default: 'PENDING' },
  attempts: { type: Number, default: 0 },
  nextAttemptAt: { type: Date, default: Date.now },
  lockUntil: { type: Date, default: null },
  processedAt: { type: Date, default: null },
  lastError: { type: String, default: null },
}, { timestamps: true });

outboxEventSchema.index({ status: 1, nextAttemptAt: 1, createdAt: 1 });

module.exports = mongoose.model('OutboxEvent', outboxEventSchema);
