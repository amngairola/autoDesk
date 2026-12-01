const Ticket = require('../models/Ticket');
const Comment = require('../models/Comment');
const Notification = require('../models/Notification');
const ActivityLog = require('../models/ActivityLog');
const ApiError = require('../utils/ApiError');
const appEventEmitter = require('../events/eventEmitter');
const { enqueueOutboxEvent, withTransaction } = require('../events/outbox');

class TicketService {
  /**
   * Create a new ticket (regular user)
   */
  async createTicket(ticketData, user) {
    const { title, description, category, priority } = ticketData;

    const ticket = await withTransaction(async (session) => {
      const [created] = await Ticket.create([{
        title, description, category, priority: priority || 'MEDIUM', status: 'OPEN', createdBy: user._id,
      }], { session });
      await enqueueOutboxEvent(session, 'ticket.created', {
        ticket: { _id: created._id, title: created.title, category: created.category, priority: created.priority, status: created.status, createdBy: created.createdBy },
        actor: { _id: user._id, name: user.name, role: user.role },
      });
      return created;
    });
    appEventEmitter.emit('outbox.wakeup');

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role');

    return populatedTicket;
  }

  /**
   * Get user's own tickets with pagination, search, and filtering
   */
  async getUserTickets(user, query) {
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

    const filter = { createdBy: user._id };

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
   * Get ticket details with IDOR protection
   * Regular users only see their own tickets (returns 404 if not found or unauthorized)
   */
  async getTicketById(ticketId, user) {
    const filter = { _id: ticketId };
    if (user.role !== 'ADMIN') {
      filter.createdBy = user._id;
    }

    const ticket = await Ticket.findOne(filter)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role');

    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    return ticket;
  }

  /**
   * Update user ticket (only title, description, category; only while status is OPEN)
   */
  async updateUserTicket(ticketId, updateData, user) {
    // Check ownership; 404 if not found to prevent IDOR leaks
    const ticket = await Ticket.findOne({ _id: ticketId, createdBy: user._id });
    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    if (ticket.status !== 'OPEN') {
      throw new ApiError(400, 'Tickets can only be modified while in OPEN status');
    }

    const allowedFields = ['title', 'description', 'category'];
    const changes = {};

    allowedFields.forEach((field) => {
      if (updateData[field] !== undefined && updateData[field] !== ticket[field]) {
        changes[field] = { old: ticket[field], new: updateData[field] };
        ticket[field] = updateData[field];
      }
    });

    if (Object.keys(changes).length === 0) {
      return ticket;
    }

    const eventPayload = {
      ticket: { _id: ticket._id, title: ticket.title, createdBy: ticket.createdBy },
      actor: { _id: user._id, name: user.name, role: user.role }, changes,
    };
    await withTransaction(async (session) => {
      await ticket.save({ session });
      await enqueueOutboxEvent(session, 'ticket.updated', eventPayload);
    });
    appEventEmitter.emit('outbox.wakeup');

    const populatedTicket = await Ticket.findById(ticket._id)
      .populate('createdBy', 'name email role')
      .populate('assignedTo', 'name email role');

    return populatedTicket;
  }

  /**
   * Delete eligible ticket (user can delete only own ticket while status is OPEN)
   */
  async deleteUserTicket(ticketId, user) {
    const ticket = await Ticket.findOne({ _id: ticketId, createdBy: user._id });
    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    if (ticket.status !== 'OPEN') {
      throw new ApiError(400, 'Tickets can only be deleted while in OPEN status');
    }

    const ticketTitle = ticket.title;
    const ownerId = ticket.createdBy;

    // Clean up associated comments and notifications to maintain consistency
    // Note: ActivityLog audit records are deliberately preserved for compliance history
    await withTransaction(async (session) => {
      await Ticket.deleteOne({ _id: ticketId }, { session });
      await Comment.deleteMany({ ticket: ticketId }, { session });
      await Notification.deleteMany({ ticket: ticketId }, { session });
      await enqueueOutboxEvent(session, 'ticket.deleted', {
        ticketId, ticketTitle, ownerId,
        actor: { _id: user._id, name: user.name, role: user.role },
      });
    });
    appEventEmitter.emit('outbox.wakeup');

    return { message: 'Ticket deleted successfully' };
  }

  /**
   * Get ticket activity logs
   */
  async getTicketActivity(ticketId, user) {
    // Ensure user has access to ticket first
    await this.getTicketById(ticketId, user);

    const activities = await ActivityLog.find({ ticket: ticketId })
      .populate('actor', 'name email role')
      .sort({ createdAt: -1 });

    return activities;
  }
}

module.exports = new TicketService();
