const Notification = require('../models/Notification');
const ApiError = require('../utils/ApiError');

class NotificationService {
  /**
   * Get notifications for authenticated user
   */
  async getUserNotifications(userId) {
    const [notifications, unreadCount] = await Promise.all([
      Notification.find({ recipient: userId })
        .populate('ticket', 'title status priority')
        .sort({ createdAt: -1 })
        .limit(50),
      Notification.countDocuments({ recipient: userId, isRead: false }),
    ]);

    return {
      notifications,
      unreadCount,
    };
  }

  /**
   * Mark single notification as read
   */
  async markAsRead(notificationId, userId) {
    const notification = await Notification.findOne({
      _id: notificationId,
      recipient: userId,
    });

    if (!notification) {
      throw new ApiError(404, 'Notification not found');
    }

    notification.isRead = true;
    await notification.save();

    return notification;
  }

  /**
   * Mark all notifications as read for user
   */
  async markAllAsRead(userId) {
    const result = await Notification.updateMany(
      { recipient: userId, isRead: false },
      { $set: { isRead: true } }
    );

    return {
      message: 'All notifications marked as read',
      modifiedCount: result.modifiedCount,
    };
  }
}

module.exports = new NotificationService();
