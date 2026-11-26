const Comment = require('../models/Comment');
const Ticket = require('../models/Ticket');
const ApiError = require('../utils/ApiError');
const appEventEmitter = require('../events/eventEmitter');
const { TICKET_EVENTS } = require('../events/ticket.events');

class CommentService {
  /**
   * Add a new comment to a ticket
   */
  async addComment(ticketId, message, user) {
    const filter = { _id: ticketId };
    if (user.role !== 'ADMIN') {
      filter.createdBy = user._id;
    }

    const ticket = await Ticket.findOne(filter);
    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    if (ticket.status === 'CLOSED') {
      throw new ApiError(400, 'Cannot add comments to a closed ticket');
    }

    const comment = await Comment.create({
      ticket: ticket._id,
      author: user._id,
      message,
    });

    const populatedComment = await Comment.findById(comment._id).populate(
      'author',
      'name email role'
    );

    try {
      appEventEmitter.emit(TICKET_EVENTS.COMMENT_ADDED, {
        ticket,
        comment: populatedComment,
        actor: user,
      });
    } catch (err) {
      console.error('[Event Emit Error]:', err.message);
    }

    return populatedComment;
  }

  /**
   * Get all comments for a ticket
   */
  async getCommentsByTicket(ticketId, user) {
    const filter = { _id: ticketId };
    if (user.role !== 'ADMIN') {
      filter.createdBy = user._id;
    }

    const ticket = await Ticket.findOne(filter);
    if (!ticket) {
      throw new ApiError(404, 'Ticket not found');
    }

    const comments = await Comment.find({ ticket: ticketId })
      .populate('author', 'name email role')
      .sort({ createdAt: 1 });

    return comments;
  }

  /**
   * Delete a comment (author or admin)
   */
  async deleteComment(commentId, user) {
    const comment = await Comment.findById(commentId);
    if (!comment) {
      throw new ApiError(404, 'Comment not found');
    }

    const isAuthor = comment.author.toString() === user._id.toString();
    const isAdmin = user.role === 'ADMIN';

    if (!isAuthor && !isAdmin) {
      throw new ApiError(403, 'You do not have permission to delete this comment');
    }

    const ticket = await Ticket.findById(comment.ticket);
    if (ticket && ticket.status === 'CLOSED' && !isAdmin) {
      throw new ApiError(400, 'Cannot delete comments on a closed ticket');
    }

    await Comment.deleteOne({ _id: commentId });
    return { message: 'Comment deleted successfully' };
  }
}

module.exports = new CommentService();
