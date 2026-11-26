const commentService = require('../services/comment.service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const addComment = asyncHandler(async (req, res) => {
  const comment = await commentService.addComment(
    req.params.id,
    req.body.message,
    req.user
  );
  return new ApiResponse(201, comment, 'Comment added successfully').send(res);
});

const getComments = asyncHandler(async (req, res) => {
  const comments = await commentService.getCommentsByTicket(
    req.params.id,
    req.user
  );
  return new ApiResponse(200, comments, 'Comments retrieved successfully').send(res);
});

const deleteComment = asyncHandler(async (req, res) => {
  const result = await commentService.deleteComment(
    req.params.id,
    req.user
  );
  return new ApiResponse(200, result, 'Comment deleted successfully').send(res);
});

module.exports = {
  addComment,
  getComments,
  deleteComment,
};
