const express = require('express');
const router = express.Router();
const adminController = require('../controllers/admin.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { requireRole } = require('../middleware/role.middleware');
const { validate } = require('../middleware/validate.middleware');
const {
  adminUpdateTicketValidator,
  assignTicketValidator,
  ticketIdParamValidator,
  ticketQueryValidator,
} = require('../validators/ticket.validator');

// All admin routes require authentication and ADMIN role
router.use(requireAuth, requireRole('ADMIN'));

// Dashboard statistics
router.get('/dashboard', adminController.getDashboardStats);

// List all active administrators for assignment
router.get('/admins', adminController.getAdmins);

// Admin tickets management
router
  .route('/tickets')
  .get(validate(ticketQueryValidator), adminController.getAllTickets);

router
  .route('/tickets/:id')
  .get(validate(ticketIdParamValidator), adminController.getTicketById)
  .patch(validate(adminUpdateTicketValidator), adminController.updateTicket);

router.patch(
  '/tickets/:id/assign',
  validate(assignTicketValidator),
  adminController.assignTicket
);

module.exports = router;
