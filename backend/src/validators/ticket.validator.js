const { body, param, query } = require('express-validator');

const createTicketValidator = [
  body('title')
    .trim()
    .notEmpty()
    .withMessage('Ticket title is required')
    .isLength({ min: 3, max: 150 })
    .withMessage('Title must be between 3 and 150 characters'),
  body('description')
    .trim()
    .notEmpty()
    .withMessage('Ticket description is required')
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must be between 10 and 5000 characters'),
  body('category')
    .trim()
    .notEmpty()
    .withMessage('Category is required')
    .isIn(['TECHNICAL', 'BILLING', 'GENERAL', 'OTHER'])
    .withMessage('Category must be one of: TECHNICAL, BILLING, GENERAL, OTHER'),
  body('priority')
    .optional()
    .trim()
    .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
    .withMessage('Priority must be one of: LOW, MEDIUM, HIGH, URGENT'),
];

const updateTicketValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ticket ID format'),
  body('title')
    .optional()
    .trim()
    .isLength({ min: 3, max: 150 })
    .withMessage('Title must be between 3 and 150 characters'),
  body('description')
    .optional()
    .trim()
    .isLength({ min: 10, max: 5000 })
    .withMessage('Description must be between 10 and 5000 characters'),
  body('category')
    .optional()
    .trim()
    .isIn(['TECHNICAL', 'BILLING', 'GENERAL', 'OTHER'])
    .withMessage('Category must be one of: TECHNICAL, BILLING, GENERAL, OTHER'),
  // Explicitly disallow status/priority modification via user endpoint
  body('status')
    .not()
    .exists()
    .withMessage('Changing ticket status is not permitted for regular users'),
  body('priority')
    .not()
    .exists()
    .withMessage('Changing ticket priority is not permitted for regular users'),
];

const adminUpdateTicketValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ticket ID format'),
  body('status')
    .optional()
    .trim()
    .isIn(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'])
    .withMessage('Status must be one of: OPEN, IN_PROGRESS, RESOLVED, CLOSED'),
  body('priority')
    .optional()
    .trim()
    .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
    .withMessage('Priority must be one of: LOW, MEDIUM, HIGH, URGENT'),
  body('assignedTo')
    .optional({ nullable: true })
    .isMongoId()
    .withMessage('assignedTo must be a valid MongoDB User ID'),
];

const assignTicketValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ticket ID format'),
  body('assignedTo')
    .notEmpty()
    .withMessage('assignedTo admin ID is required')
    .isMongoId()
    .withMessage('assignedTo must be a valid MongoDB User ID'),
];

const ticketIdParamValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ticket ID format'),
];

const ticketQueryValidator = [
  query('page')
    .optional()
    .isInt({ min: 1 })
    .withMessage('Page must be a positive integer')
    .toInt(),
  query('limit')
    .optional()
    .isInt({ min: 1, max: 100 })
    .withMessage('Limit must be an integer between 1 and 100')
    .toInt(),
  query('status')
    .optional()
    .isIn(['OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'])
    .withMessage('Invalid status filter'),
  query('priority')
    .optional()
    .isIn(['LOW', 'MEDIUM', 'HIGH', 'URGENT'])
    .withMessage('Invalid priority filter'),
  query('category')
    .optional()
    .isIn(['TECHNICAL', 'BILLING', 'GENERAL', 'OTHER'])
    .withMessage('Invalid category filter'),
  query('search')
    .optional()
    .isString()
    .trim(),
  query('sortBy')
    .optional()
    .isIn(['createdAt', 'updatedAt', 'title', 'priority', 'status'])
    .withMessage('Invalid sortBy field'),
  query('sortOrder')
    .optional()
    .isIn(['asc', 'desc'])
    .withMessage('Sort order must be asc or desc'),
];

module.exports = {
  createTicketValidator,
  updateTicketValidator,
  adminUpdateTicketValidator,
  assignTicketValidator,
  ticketIdParamValidator,
  ticketQueryValidator,
};
