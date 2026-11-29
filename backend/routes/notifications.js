const express = require("express");
const router = express.Router();
const { protect, tenantScope } = require("../middlewares/auth");
const {
  getNotifications,
  getUnreadCount,
  markNotificationRead,
  markAllAsRead,
  createAnnouncement,
  triggerAlert,
  deleteNotification,
} = require("../controllers/notificationController");

router.use(protect);
router.use(tenantScope);

router.get("/", getNotifications);
router.get("/unread-count", getUnreadCount);
router.put("/read-all", markAllAsRead);
router.put("/:id/read", markNotificationRead);
router.post("/announcement", createAnnouncement);
router.post("/trigger-alert", triggerAlert);
router.delete("/:id", deleteNotification);

module.exports = router;
