const express = require('express');
const router = express.Router();
const notificationController = require('../controllers/notification.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { ticketIdParamValidator } = require('../validators/ticket.validator');

// All notification routes require authentication
router.use(requireAuth);

router.get('/', notificationController.getUserNotifications);
router.patch('/read-all', notificationController.markAllAsRead);
router.patch('/:id/read', validate(ticketIdParamValidator), notificationController.markAsRead);

module.exports = router;
