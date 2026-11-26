const appEventEmitter = require('./eventEmitter');
const { TICKET_EVENTS } = require('./ticket.events');
const ActivityLog = require('../models/ActivityLog');
const Notification = require('../models/Notification');
const User = require('../models/User');

let isListenersRegistered = false;

/**
 * Register all event listeners.
 * MUST be invoked once during server/app initialization.
 * Guaranteed idempotent: subsequent invocations are no-ops.
 */
const registerTicketEventListeners = () => {
  if (isListenersRegistered) {
    return;
  }
  isListenersRegistered = true;
  // 1. TICKET CREATED
  appEventEmitter.on(TICKET_EVENTS.CREATED, async ({ ticket, actor }) => {
    try {
      // Create immutable activity log
      await ActivityLog.create({
        ticket: ticket._id,
        actor: actor._id,
        action: 'TICKET_CREATED',
        details: {
          title: ticket.title,
          category: ticket.category,
          priority: ticket.priority,
          status: ticket.status,
        },
      });

      // Notify all active administrators about new incoming ticket
      const admins = await User.find({ role: 'ADMIN' }).select('_id');
      const notifications = admins
        .filter((admin) => admin._id.toString() !== actor._id.toString())
        .map((admin) => ({
          recipient: admin._id,
          ticket: ticket._id,
          message: `New ticket created by ${actor.name || 'User'}: "${ticket.title}"`,
          type: 'TICKET_CREATED',
        }));

      if (notifications.length > 0) {
        await Notification.insertMany(notifications);
      }
    } catch (err) {
      console.error(`[Event Error] ${TICKET_EVENTS.CREATED}:`, err.message);
    }
  });

  // 2. TICKET UPDATED
  appEventEmitter.on(TICKET_EVENTS.UPDATED, async ({ ticket, actor, changes }) => {
    try {
      await ActivityLog.create({
        ticket: ticket._id,
        actor: actor._id,
        action: 'TICKET_UPDATED',
        details: changes,
      });

      const ownerId = ticket.createdBy._id || ticket.createdBy;
      if (ownerId.toString() !== actor._id.toString()) {
        await Notification.create({
          recipient: ownerId,
          ticket: ticket._id,
          message: `Ticket "${ticket.title}" details have been updated.`,
          type: 'STATUS_UPDATED',
        });
      }
    } catch (err) {
      console.error(`[Event Error] ${TICKET_EVENTS.UPDATED}:`, err.message);
    }
  });

  // 3. STATUS CHANGED
  appEventEmitter.on(TICKET_EVENTS.STATUS_CHANGED, async ({ ticket, actor, oldStatus, newStatus }) => {
    try {
      await ActivityLog.create({
        ticket: ticket._id,
        actor: actor._id,
        action: 'STATUS_CHANGED',
        details: { oldStatus, newStatus },
      });

      const ownerId = ticket.createdBy._id || ticket.createdBy;
      // If new status is RESOLVED, the dedicated RESOLVED event handles the notification to avoid duplicates
      if (newStatus !== 'RESOLVED' && ownerId.toString() !== actor._id.toString()) {
        await Notification.create({
          recipient: ownerId,
          ticket: ticket._id,
          message: `Ticket "${ticket.title}" status changed to ${newStatus}.`,
          type: 'STATUS_UPDATED',
        });
      }
    } catch (err) {
      console.error(`[Event Error] ${TICKET_EVENTS.STATUS_CHANGED}:`, err.message);
    }
  });

  // 4. PRIORITY CHANGED
  appEventEmitter.on(TICKET_EVENTS.PRIORITY_CHANGED, async ({ ticket, actor, oldPriority, newPriority }) => {
    try {
      await ActivityLog.create({
        ticket: ticket._id,
        actor: actor._id,
        action: 'PRIORITY_CHANGED',
        details: { oldPriority, newPriority },
      });

      const ownerId = ticket.createdBy._id || ticket.createdBy;
      if (ownerId.toString() !== actor._id.toString()) {
        await Notification.create({
          recipient: ownerId,
          ticket: ticket._id,
          message: `Ticket "${ticket.title}" priority changed to ${newPriority}.`,
          type: 'PRIORITY_UPDATED',
        });
      }
    } catch (err) {
      console.error(`[Event Error] ${TICKET_EVENTS.PRIORITY_CHANGED}:`, err.message);
    }
  });

  // 5. COMMENT ADDED
  appEventEmitter.on(TICKET_EVENTS.COMMENT_ADDED, async ({ ticket, comment, actor }) => {
    try {
      await ActivityLog.create({
        ticket: ticket._id,
        actor: actor._id,
        action: 'COMMENT_ADDED',
        details: {
          commentId: comment._id,
          authorRole: actor.role,
        },
      });

      const ownerId = (ticket.createdBy._id || ticket.createdBy).toString();
      const actorId = actor._id.toString();

      // If user commented, notify assigned admin or all admins
      if (actorId === ownerId) {
        if (ticket.assignedTo) {
          const assignedAdminId = (ticket.assignedTo._id || ticket.assignedTo).toString();
          if (assignedAdminId !== actorId) {
            await Notification.create({
              recipient: assignedAdminId,
              ticket: ticket._id,
              message: `New response on ticket "${ticket.title}" from user.`,
              type: 'NEW_COMMENT',
            });
          }
        } else {
          // Notify admins
          const admins = await User.find({ role: 'ADMIN' }).select('_id');
          const notifications = admins
            .filter((admin) => admin._id.toString() !== actorId)
            .map((admin) => ({
              recipient: admin._id,
              ticket: ticket._id,
              message: `New comment on ticket "${ticket.title}"`,
              type: 'NEW_COMMENT',
            }));
          if (notifications.length > 0) {
            await Notification.insertMany(notifications);
          }
        }
      } else {
        // Admin commented, notify user/owner
        await Notification.create({
          recipient: ownerId,
          ticket: ticket._id,
          message: `Support team commented on your ticket "${ticket.title}".`,
          type: 'NEW_COMMENT',
        });
      }
    } catch (err) {
      console.error(`[Event Error] ${TICKET_EVENTS.COMMENT_ADDED}:`, err.message);
    }
  });

  // 6. TICKET RESOLVED
  appEventEmitter.on(TICKET_EVENTS.RESOLVED, async ({ ticket, actor }) => {
    try {
      await ActivityLog.create({
        ticket: ticket._id,
        actor: actor._id,
        action: 'TICKET_RESOLVED',
        details: {
          resolvedAt: new Date(),
        },
      });

      const ownerId = ticket.createdBy._id || ticket.createdBy;
      if (ownerId.toString() !== actor._id.toString()) {
        await Notification.create({
          recipient: ownerId,
          ticket: ticket._id,
          message: `Your ticket "${ticket.title}" has been marked as RESOLVED.`,
          type: 'TICKET_RESOLVED',
        });
      }
    } catch (err) {
      console.error(`[Event Error] ${TICKET_EVENTS.RESOLVED}:`, err.message);
    }
  });

  // 7. TICKET DELETED
  appEventEmitter.on(TICKET_EVENTS.DELETED, async ({ ticketId, ticketTitle, actor, ownerId }) => {
    try {
      await ActivityLog.create({
        ticket: ticketId,
        actor: actor._id,
        action: 'TICKET_DELETED',
        details: {
          title: ticketTitle,
          deletedAt: new Date(),
        },
      });
    } catch (err) {
      console.error(`[Event Error] ${TICKET_EVENTS.DELETED}:`, err.message);
    }
  });

  console.log('[Events] Ticket event listeners initialized successfully.');
};

/**
 * Reset listeners flag (strictly for testing harness isolation)
 */
const _resetListenersForTesting = () => {
  appEventEmitter.removeAllListeners();
  isListenersRegistered = false;
};

module.exports = {
  registerTicketEventListeners,
  _resetListenersForTesting,
};
