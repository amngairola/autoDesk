const express = require('express');
const router = express.Router();
const commentController = require('../controllers/comment.controller');
const { requireAuth } = require('../middleware/auth.middleware');
const { validate } = require('../middleware/validate.middleware');
const { commentIdParamValidator } = require('../validators/comment.validator');

// DELETE /api/comments/:id
router.delete('/:id', requireAuth, validate(commentIdParamValidator), commentController.deleteComment);

module.exports = router;
