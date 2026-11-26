const notificationService = require('../services/notification.service');
const ApiResponse = require('../utils/ApiResponse');
const asyncHandler = require('../utils/asyncHandler');

const getUserNotifications = asyncHandler(async (req, res) => {
  const result = await notificationService.getUserNotifications(req.user._id);
  return new ApiResponse(200, result, 'Notifications retrieved successfully').send(res);
});

const markAsRead = asyncHandler(async (req, res) => {
  const notification = await notificationService.markAsRead(
    req.params.id,
    req.user._id
  );
  return new ApiResponse(200, notification, 'Notification marked as read').send(res);
});

const markAllAsRead = asyncHandler(async (req, res) => {
  const result = await notificationService.markAllAsRead(req.user._id);
  return new ApiResponse(200, result, 'All notifications marked as read').send(res);
});

module.exports = {
  getUserNotifications,
  markAsRead,
  markAllAsRead,
};
