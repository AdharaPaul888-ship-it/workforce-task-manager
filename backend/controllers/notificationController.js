const Notification = require("../models/Notification");
const User = require("../models/User");

// ==========================================
// 1. GET NOTIFICATIONS (FILTERABLE & PAGINATED)
// ==========================================
exports.getNotifications = async (req, res) => {
  try {
    const { category, unreadOnly, page, limit } = req.query;
    const pageNum = parseInt(page) || 1;
    const pageSize = parseInt(limit) || 25;
    const skip = (pageNum - 1) * pageSize;

    const userId = req.user._id;
    const userRole = req.user.role;
    const userDept = req.user.department || req.user.dept;

    // Filter: Belongs to user's tenant AND
    // (Either sent directly to user OR is a broadcast for all/dept/role)
    const filter = {
      tenant: req.tenantId,
      $or: [
        { recipients: userId },
        { isBroadcast: true },
        { audienceRole: userRole },
        { audienceDept: userDept },
      ],
    };

    if (category && category !== "All") {
      filter.category = category;
    }

    if (unreadOnly === "true") {
      filter.readBy = { $ne: userId };
    }

    const [notifications, total, unreadCount] = await Promise.all([
      Notification.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(pageSize)
        .lean(),
      Notification.countDocuments(filter),
      Notification.countDocuments({
        tenant: req.tenantId,
        $or: [
          { recipients: userId },
          { isBroadcast: true },
          { audienceRole: userRole },
          { audienceDept: userDept },
        ],
        readBy: { $ne: userId },
      }),
    ]);

    // Attach isRead flag for the current user
    const formatted = notifications.map((n) => ({
      ...n,
      isRead: Array.isArray(n.readBy) && n.readBy.some((id) => id.toString() === userId.toString()),
    }));

    res.status(200).json({
      success: true,
      data: formatted,
      total,
      unreadCount,
      page: pageNum,
      pages: Math.ceil(total / pageSize),
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 2. UNREAD COUNT FOR TOPBAR
// ==========================================
exports.getUnreadCount = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;
    const userDept = req.user.department || req.user.dept;

    const unreadCount = await Notification.countDocuments({
      tenant: req.tenantId,
      $or: [
        { recipients: userId },
        { isBroadcast: true },
        { audienceRole: userRole },
        { audienceDept: userDept },
      ],
      readBy: { $ne: userId },
    });

    res.status(200).json({
      success: true,
      unreadCount,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 3. MARK AS READ (SINGLE & ALL)
// ==========================================
exports.markNotificationRead = async (req, res) => {
  try {
    const { id } = req.params;
    const updated = await Notification.findByIdAndUpdate(
      id,
      { $addToSet: { readBy: req.user._id } },
      { new: true }
    );

    res.status(200).json({ success: true, data: updated });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.markAllAsRead = async (req, res) => {
  try {
    const userId = req.user._id;
    const userRole = req.user.role;
    const userDept = req.user.department || req.user.dept;

    await Notification.updateMany(
      {
        tenant: req.tenantId,
        $or: [
          { recipients: userId },
          { isBroadcast: true },
          { audienceRole: userRole },
          { audienceDept: userDept },
        ],
        readBy: { $ne: userId },
      },
      { $addToSet: { readBy: userId } }
    );

    res.status(200).json({ success: true, message: "All notifications marked as read" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 4. CREATE ANNOUNCEMENT / BROADCAST
// ==========================================
exports.createAnnouncement = async (req, res) => {
  try {
    const { title, message, priority, audienceDept, audienceRole } = req.body;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: "Title and Message are required" });
    }

    const announcement = await Notification.create({
      tenant: req.tenantId,
      sender: req.user._id,
      senderName: req.user.name || "Management",
      title,
      message,
      category: "announcement",
      type: "announcement",
      priority: priority || "Normal",
      isBroadcast: !audienceDept && !audienceRole,
      audienceDept,
      audienceRole,
      linkTab: "notifications",
    });

    res.status(201).json({
      success: true,
      data: announcement,
      message: "Announcement broadcasted successfully",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 5. TRIGGER IN-APP ALERT / REMINDER
// ==========================================
exports.triggerAlert = async (req, res) => {
  try {
    const {
      recipientId,
      recipients,
      title,
      message,
      category,
      type,
      priority,
      linkTab,
    } = req.body;

    if (!title || !message) {
      return res.status(400).json({ success: false, message: "Title and Message are required" });
    }

    let recipientList = [];
    if (recipientId) recipientList.push(recipientId);
    if (Array.isArray(recipients)) recipientList = [...recipientList, ...recipients];

    const notification = await Notification.create({
      tenant: req.tenantId,
      sender: req.user?._id,
      senderName: req.user?.name || "System",
      recipients: recipientList,
      title,
      message,
      category: category || "deadline",
      type: type || "alert",
      priority: priority || "Normal",
      linkTab: linkTab || "dashboard",
    });

    res.status(201).json({
      success: true,
      data: notification,
      message: "Alert notification triggered",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 6. DELETE NOTIFICATION
// ==========================================
exports.deleteNotification = async (req, res) => {
  try {
    const notification = await Notification.findOneAndDelete({
      _id: req.params.id,
      tenant: req.tenantId,
    });

    if (!notification) {
      return res.status(404).json({ success: false, message: "Notification not found" });
    }

    res.status(200).json({ success: true, message: "Notification deleted" });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
