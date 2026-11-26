const { body, param } = require('express-validator');

const createCommentValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid ticket ID format'),
  body('message')
    .trim()
    .notEmpty()
    .withMessage('Comment message is required')
    .isLength({ min: 1, max: 2000 })
    .withMessage('Comment must be between 1 and 2000 characters'),
];

const commentIdParamValidator = [
  param('id')
    .isMongoId()
    .withMessage('Invalid comment ID format'),
];

module.exports = {
  createCommentValidator,
  commentIdParamValidator,
};
