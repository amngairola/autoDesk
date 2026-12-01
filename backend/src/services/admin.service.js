const Ticket = require('../models/Ticket');
const User = require('../models/User');
const ActivityLog = require('../models/ActivityLog');
const ApiError = require('../utils/ApiError');
const appEventEmitter = require('../events/eventEmitter');
const { enqueueOutboxEvent, withTransaction } = require('../events/outbox');

class AdminService {
  /**
   * List all system tickets with filtering, search, pagination, and sorting
   */
  async getAllTickets(query) {
    const {
      page = 1,
      limit = 10,
      status,
      priority,
      category,
      search,
      sortBy = 'createdAt',
      sortOrder = 'desc',
    } = query;

    const filter = {};

    if (status) filter.status = status;
    if (priority) filter.priority = priority;
    if (category) filter.category = category;
    if (search && search.trim()) {
      filter.$or = [
        { title: { $regex: search.trim(), $options: 'i' } },
        { description: { $regex: search.trim(), $options: 'i' } },
      ];
    }

    const skip = (parseInt(page, 10) - 1) * parseInt(limit, 10);
    const parsedLimit = parseInt(limit, 10);

    const sortOptions = {};
    sortOptions[sortBy] = sortOrder === 'asc' ? 1 : -1;

    const [tickets, total] = await Promise.all([
      Ticket.find(filter)
        .populate('createdBy', 'name email role')
        .populate('assignedTo', 'name email role')
        .sort(sortOptions)
        .skip(skip)
        .limit(parsedLimit),
      Ticket.countDocuments(filter),
    ]);

    return {
      tickets,
      pagination: {
        page: parseInt(page, 10),
        limit: parsedLimit,
        total,
        totalPages: Math.ceil(total / parsedLimit) || 1,
      },
    };
  }

  /**
   * Get ticket by ID for admin
   */
  async getTicketById(ticketId) {
    const ticket = await Ticket.findById(ticketId)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role');

    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    return ticket;
  }

  /**
   * Update ticket status, priority, or assigned admin
   */
  async updateTicket(ticketId, updateData, adminUser) {
    const ticket = await Ticket.findById(ticketId);
    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    const { status, priority, assignedTo } = updateData;
    const oldStatus = ticket.status;
    const oldPriority = ticket.priority;
    const oldAssignedTo = ticket.assignedTo ? ticket.assignedTo.toString() : null;

    let statusChanged = false;
    let priorityChanged = false;

    if (status && status !== oldStatus) {
      ticket.status = status;
      statusChanged = true;
    }

    if (priority && priority !== oldPriority) {
      ticket.priority = priority;
      priorityChanged = true;
    }

    if (assignedTo !== undefined) {
      if (assignedTo === null || assignedTo === '') {
        ticket.assignedTo = null;
      } else {
        const assignedAdmin = await User.findById(assignedTo);
        if (!assignedAdmin || assignedAdmin.role !== 'ADMIN') {
          throw new ApiError(400, 'Assigned user must be an active administrator');
        }
        ticket.assignedTo = assignedAdmin._id;
      }
    }

    const assignedChanged = oldAssignedTo !== (ticket.assignedTo ? ticket.assignedTo.toString() : null);

    const eventPayload = {
      ticket: { _id: ticket._id, title: ticket.title, createdBy: ticket.createdBy },
      actor: { _id: adminUser._id, name: adminUser.name, role: adminUser.role },
      oldStatus, newStatus: ticket.status, oldPriority, newPriority: ticket.priority,
    };
    await withTransaction(async (session) => {
      await ticket.save({ session });
      if (statusChanged) {
        await enqueueOutboxEvent(session, 'ticket.statusChanged', eventPayload);
        if (ticket.status === 'RESOLVED') await enqueueOutboxEvent(session, 'ticket.resolved', eventPayload);
      }
      if (priorityChanged) await enqueueOutboxEvent(session, 'ticket.priorityChanged', eventPayload);
      if (assignedChanged) await enqueueOutboxEvent(session, 'ticket.assigned', {
        ...eventPayload,
        assignedTo: ticket.assignedTo ? { id: ticket.assignedTo } : null,
      });
    });
    if (statusChanged || priorityChanged || assignedChanged) appEventEmitter.emit('outbox.wakeup');

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role');

    return populatedTicket;
  }

  /**
   * Assign ticket to an admin
   */
  async assignTicket(ticketId, assignedToId, adminUser) {
    const ticket = await Ticket.findById(ticketId);
    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    const assignedAdmin = await User.findById(assignedToId);
    if (!assignedAdmin || assignedAdmin.role !== 'ADMIN') {
      throw new ApiError(400, 'Assigned target must be a valid administrator');
    }

    const previousAssignedTo = ticket.assignedTo;
    ticket.assignedTo = assignedAdmin._id;
    await withTransaction(async (session) => {
      await ticket.save({ session });
      await enqueueOutboxEvent(session, 'ticket.assigned', {
        ticket: { _id: ticket._id, title: ticket.title, createdBy: ticket.createdBy },
        actor: { _id: adminUser._id, name: adminUser.name, role: adminUser.role },
        assignedTo: { id: assignedAdmin._id, name: assignedAdmin.name, previousId: previousAssignedTo },
      });
    });
    appEventEmitter.emit('outbox.wakeup');

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role');

    return populatedTicket;
  }

  /**
   * Get all admins for assignment dropdown
   */
  async getAdmins() {
    return User.find({ role: 'ADMIN' }).select('name email role');
  }

  /**
   * Get dashboard statistics
   */
  async getDashboardStats() {
    const [
      totalTickets,
      openTickets,
      inProgressTickets,
      resolvedTickets,
      closedTickets,
      priorityCounts,
      recentActivities,
    ] = await Promise.all([
      Ticket.countDocuments(),
      Ticket.countDocuments({ status: 'OPEN' }),
      Ticket.countDocuments({ status: 'IN_PROGRESS' }),
      Ticket.countDocuments({ status: 'RESOLVED' }),
      Ticket.countDocuments({ status: 'CLOSED' }),
      Ticket.aggregate([
        {
          $group: {
            _id: '$priority',
            count: { $sum: 1 },
          },
        },
      ]),
      ActivityLog.find()
        .populate('ticket', 'title status priority')
        .populate('actor', 'name email role')
        .sort({ createdAt: -1 })
        .limit(10),
    ]);

    const priorityDistribution = {
      LOW: 0,
      MEDIUM: 0,
      HIGH: 0,
      URGENT: 0,
    };

    priorityCounts.forEach((item) => {
      if (item._id && priorityDistribution.hasOwnProperty(item._id)) {
        priorityDistribution[item._id] = item.count;
      }
    });

    return {
      overview: {
        total: totalTickets,
        open: openTickets,
        inProgress: inProgressTickets,
        resolved: resolvedTickets,
        closed: closedTickets,
      },
      priorityDistribution,
      recentActivities,
    };
  }
}

module.exports = new AdminService();
