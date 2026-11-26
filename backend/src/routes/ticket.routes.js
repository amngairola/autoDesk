const express = require('express');
const router = express.Router();
const ticketController = require('../controllers/ticket.controller');
const commentController = require('../controllers/comment.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  createTicketValidator,
  updateTicketValidator,
  ticketIdParamValidator,
  ticketQueryValidator,
} = require('../validators/ticket.validator');
const { createCommentValidator } = require('../validators/comment.validator');

// All ticket routes require authentication
router.use(requireAuth);

router
  .route('/')
  .post(validate(createTicketValidator), ticketController.createTicket)
  .get(validate(ticketQueryValidator), ticketController.getUserTickets);

router
  .route('/:id')
  .get(validate(ticketIdParamValidator), ticketController.getTicketById)
  .patch(validate(updateTicketValidator), ticketController.updateTicket)
  .delete(validate(ticketIdParamValidator), ticketController.deleteTicket);

// Nested routes for comments on ticket
router
  .route('/:id/comments')
  .post(validate(createCommentValidator), commentController.addComment)
  .get(validate(ticketIdParamValidator), commentController.getComments);

// Activity logs for ticket
router.get(
  '/:id/activity',
  validate(ticketIdParamValidator),
  ticketController.getTicketActivity
);

module.exports = router;
