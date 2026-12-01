const mongoose = require('mongoose');
const OutboxEvent = require('../models/OutboxEvent');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const User = require('../models/User');
const appEventEmitter = require('./eventEmitter');

const MAX_ATTEMPTS = 8;
const BASE_BACKOFF_MS = 1000;
const POLL_INTERVAL_MS = 1000;
const LEASE_MS = 30000;

const idOf = (value) => value?._id || value;

const processTicketEvent = async (event, session) => {
  const { type, payload, _id: eventId } = event;
  const { ticket = {}, actor = {}, changes, oldStatus, newStatus, oldPriority, newPriority,
    comment = {}, ticketId, ticketTitle, ownerId } = payload;
  const ticketIdValue = idOf(ticket._id || ticketId);
  const actorId = idOf(actor._id || actor);
  const owner = idOf(ticket.createdBy || ownerId);
  const ticketName = ticket.title || ticketTitle || 'ticket';
  const activity = async (action, details = {}) => ActivityLog.updateOne(
    { eventId },
    { $setOnInsert: { eventId, ticket: ticketIdValue, actor: actorId, action, details } },
    { upsert: true, session }
  );
  const notify = async (recipient, message, notificationType) => {
    if (!recipient) return;
    await Notification.updateOne(
      { eventId, recipient },
      { $setOnInsert: { eventId, recipient, ticket: ticketIdValue, message, type: notificationType } },
      { upsert: true, session }
    );
  };

  if (type === 'ticket.created') {
    await activity('TICKET_CREATED', { title: ticket.title, category: ticket.category, priority: ticket.priority, status: ticket.status });
    const admins = await User.find({ role: 'ADMIN', _id: { $ne: actorId } }).select('_id').session(session);
    for (const admin of admins) await notify(admin._id, `New ticket created by ${actor.name || 'User'}: "${ticketName}"`, 'TICKET_CREATED');
  } else if (type === 'ticket.updated') {
    await activity('TICKET_UPDATED', changes || {});
    if (String(owner) !== String(actorId)) await notify(owner, `Ticket "${ticketName}" details have been updated.`, 'STATUS_UPDATED');
  } else if (type === 'ticket.statusChanged') {
    await activity('STATUS_CHANGED', { oldStatus, newStatus });
    if (newStatus !== 'RESOLVED' && String(owner) !== String(actorId))
      await notify(owner, `Ticket "${ticketName}" status changed to ${newStatus}.`, 'STATUS_UPDATED');
  } else if (type === 'ticket.priorityChanged') {
    await activity('PRIORITY_CHANGED', { oldPriority, newPriority });
    if (String(owner) !== String(actorId)) await notify(owner, `Ticket "${ticketName}" priority changed to ${newPriority}.`, 'PRIORITY_UPDATED');
  } else if (type === 'ticket.commentAdded') {
    await activity('COMMENT_ADDED', { commentId: idOf(comment._id || comment), authorRole: actor.role });
    if (String(actorId) === String(owner)) {
      if (ticket.assignedTo) await notify(idOf(ticket.assignedTo), `New response on ticket "${ticketName}" from user.`, 'NEW_COMMENT');
      else {
        const admins = await User.find({ role: 'ADMIN' }).select('_id').session(session);
        for (const admin of admins) if (String(admin._id) !== String(actorId)) await notify(admin._id, `New comment on ticket "${ticketName}"`, 'NEW_COMMENT');
      }
    } else await notify(owner, `Support team commented on your ticket "${ticketName}".`, 'NEW_COMMENT');
  } else if (type === 'ticket.resolved') {
    await activity('TICKET_RESOLVED', { resolvedAt: new Date() });
    if (String(owner) !== String(actorId)) await notify(owner, `Your ticket "${ticketName}" has been marked as RESOLVED.`, 'TICKET_RESOLVED');
  } else if (type === 'ticket.deleted') {
    await activity('TICKET_DELETED', { title: ticketName, deletedAt: new Date() });
  } else if (type === 'ticket.assigned') {
    await activity('TICKET_UPDATED', { assignedTo: payload.assignedTo });
    if (String(owner) !== String(actorId)) await notify(owner, `Ticket "${ticketName}" was assigned to a support agent.`, 'TICKET_ASSIGNED');
  } else {
    throw new Error(`Unknown outbox event type: ${type}`);
  }
};

let timer;
let running = false;
let stopped = false;
let wakeRequested = false;

const claimNext = async () => OutboxEvent.findOneAndUpdate({
  $or: [
    { status: 'PENDING', nextAttemptAt: { $lte: new Date() } },
    { status: 'PROCESSING', lockUntil: { $lte: new Date() } },
  ],
}, { $set: { status: 'PROCESSING', lockUntil: new Date(Date.now() + LEASE_MS) }, $inc: { attempts: 1 } }, {
  sort: { createdAt: 1 }, new: true,
});

const processOne = async () => {
  const event = await claimNext();
  if (!event) return false;
  try {
    // Business side effects and processed marker commit together. Unique eventId indexes
    // also protect against duplicate delivery across workers or after a crash.
    const session = await mongoose.startSession();
    try {
      await session.withTransaction(async () => {
        await processTicketEvent(event, session);
        await OutboxEvent.updateOne({ _id: event._id }, {
          $set: { status: 'PROCESSED', processedAt: new Date(), lockUntil: null, lastError: null },
        }, { session });
      });
    } finally { await session.endSession(); }
  } catch (error) {
    const terminal = event.attempts >= MAX_ATTEMPTS;
    const delay = Math.min(BASE_BACKOFF_MS * (2 ** (event.attempts - 1)), 5 * 60 * 1000);
    await OutboxEvent.updateOne({ _id: event._id }, { $set: {
      status: terminal ? 'FAILED' : 'PENDING',
      nextAttemptAt: new Date(Date.now() + delay), lockUntil: null,
      lastError: error.message.slice(0, 1000),
    } });
    console.error(`[Outbox] event ${event._id} failed (attempt ${event.attempts}/${MAX_ATTEMPTS}):`, error.message);
  }
  return true;
};

const drain = async () => {
  if (running || stopped) return;
  running = true;
  try {
    do {
      wakeRequested = false;
      while (!stopped && await processOne()) { /* drain available events */ }
    } while (wakeRequested && !stopped);
  } catch (error) {
    console.error('[Outbox] worker poll failed:', error.message);
  } finally { running = false; }
};

const startOutboxWorker = () => {
  stopped = false;
  appEventEmitter.on('outbox.wakeup', drain);
  timer = setInterval(drain, POLL_INTERVAL_MS);
  timer.unref?.();
  drain();
};

const stopOutboxWorker = () => {
  stopped = true;
  if (timer) clearInterval(timer);
  appEventEmitter.removeListener('outbox.wakeup', drain);
};

// Kept as a compatibility export for existing test setup; durable processing starts
// explicitly from server.js after MongoDB is connected.
const registerTicketEventListeners = () => {};

module.exports = { registerTicketEventListeners, startOutboxWorker, stopOutboxWorker, processTicketEvent };
