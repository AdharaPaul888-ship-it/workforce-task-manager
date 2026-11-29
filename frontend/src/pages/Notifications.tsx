import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "../context/AppContext";
import { apiClient } from "../services/apiClient";
import { useNavigate } from "react-router-dom";

export interface NotificationItem {
  _id: string;
  id?: string;
  senderName?: string;
  title: string;
  message: string;
  category:
    | "announcement"
    | "deadline"
    | "attendance"
    | "leave"
    | "payroll"
    | "timesheet"
    | "plan"
    | "security"
    | "recruitment"
    | "onboarding";
  priority: "Low" | "Normal" | "High" | "Urgent";
  type?: "alert" | "reminder" | "update" | "announcement";
  linkTab?: string;
  isBroadcast?: boolean;
  isRead?: boolean;
  createdAt?: string;
}

const MOCK_NOTIFICATIONS: NotificationItem[] = [
  {
    _id: "notif-1",
    senderName: "HR Director",
    title: "Year-End Performance Review & Holiday Schedule Announcement",
    message:
      "All team leads and employees are requested to submit Q4 goals evaluation by December 10th. The official holiday calendar for the upcoming month is now published.",
    category: "announcement",
    priority: "High",
    type: "announcement",
    isBroadcast: true,
    isRead: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 30).toISOString(), // 30 mins ago
  },
  {
    _id: "notif-2",
    senderName: "Task Manager Bot",
    title: "Task Deadline Reminder: Sprint 4 Milestone Review",
    message:
      'The deadline for task "Platform Core API Refactoring" is approaching today at 5:00 PM. Please submit your progress proofs.',
    category: "deadline",
    priority: "Urgent",
    type: "reminder",
    linkTab: "tasks",
    isRead: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 120).toISOString(), // 2 hours ago
  },
  {
    _id: "notif-3",
    senderName: "Attendance System",
    title: "Attendance Notice: Late Punch-in Recorded",
    message:
      "Your check-in was logged at 09:42 AM today (Grace period: 15 minutes). Ensure regular clock-in to avoid monthly deduction.",
    category: "attendance",
    priority: "Normal",
    type: "alert",
    linkTab: "attendance",
    isRead: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 360).toISOString(), // 6 hours ago
  },
  {
    _id: "notif-4",
    senderName: "Department Manager",
    title: "Leave Request Approved: Casual Leave (2 Days)",
    message:
      "Your casual leave application for upcoming Sunday & Monday has been reviewed and approved by the department manager.",
    category: "leave",
    priority: "Normal",
    type: "update",
    linkTab: "leave",
    isRead: false,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 24).toISOString(), // 1 day ago
  },
  {
    _id: "notif-5",
    senderName: "Finance Payroll Desk",
    title: "Monthly Salary Disbursed: November 2026",
    message:
      "Your salary for November 2026 has been successfully credited via Bank Transfer. Official payslip is ready for download.",
    category: "payroll",
    priority: "High",
    type: "update",
    linkTab: "payroll",
    isRead: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 48).toISOString(), // 2 days ago
  },
  {
    _id: "notif-6",
    senderName: "Recruitment Desk",
    title: "New Candidate Application Received",
    message:
      'Candidate "Tanzim Hasan" submitted application for Senior Full Stack Engineer opening.',
    category: "recruitment",
    priority: "Normal",
    type: "alert",
    linkTab: "recruitment",
    isRead: true,
    createdAt: new Date(Date.now() - 1000 * 60 * 60 * 72).toISOString(),
  },
];

const CATEGORIES = [
  { key: "All", label: "All Alerts", icon: "🔔" },
  { key: "announcement", label: "Announcements", icon: "📢" },
  { key: "deadline", label: "Deadlines", icon: "⏰" },
  { key: "attendance", label: "Attendance", icon: "⏱️" },
  { key: "leave", label: "Leaves", icon: "🌴" },
  { key: "payroll", label: "Payroll", icon: "💰" },
];

const Notifications: React.FC = () => {
  const { user } = useAuth();
  const navigate = useNavigate();

  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [selectedCategory, setSelectedCategory] = useState<string>("All");
  const [unreadOnly, setUnreadOnly] = useState<boolean>(false);
  const [loading, setLoading] = useState<boolean>(true);
  const [actionMsg, setActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(
    null
  );

  // Announcement Modal
  const [showBroadcastModal, setShowBroadcastModal] = useState<boolean>(false);
  const [announcementForm, setAnnouncementForm] = useState({
    title: "",
    message: "",
    priority: "Normal",
    audienceDept: "All",
  });

  const isHRorAdmin =
    user?.role === "Super Admin" ||
    user?.role === "Admin" ||
    user?.role === "HR" ||
    user?.role === "Manager";

  const showNotificationMsg = (type: "success" | "error", text: string) => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const fetchNotifications = async () => {
    try {
      setLoading(true);
      const res = await apiClient.get("/notifications", {
        params: {
          category: selectedCategory,
          unreadOnly: unreadOnly ? "true" : undefined,
        },
      });
      setNotifications(res.data.data || []);
    } catch {
      // Local fallback for offline mode
      setNotifications(MOCK_NOTIFICATIONS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchNotifications();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedCategory, unreadOnly]);

  // ----------------------------------------------------
  // ACTION HANDLERS
  // ----------------------------------------------------
  const handleMarkAsRead = async (id: string) => {
    try {
      await apiClient.put(`/notifications/${id}/read`);
    } catch {}

    setNotifications((prev) =>
      prev.map((n) => (n._id === id ? { ...n, isRead: true } : n))
    );
  };

  const handleMarkAllAsRead = async () => {
    try {
      await apiClient.put("/notifications/read-all");
    } catch {}

    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
    showNotificationMsg("success", "All notifications marked as read!");
  };

  const handleDeleteNotification = async (id: string) => {
    try {
      await apiClient.delete(`/notifications/${id}`);
    } catch {}

    setNotifications((prev) => prev.filter((n) => n._id !== id));
    showNotificationMsg("success", "Notification removed");
  };

  const handleCreateAnnouncement = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post("/notifications/announcement", {
        title: announcementForm.title,
        message: announcementForm.message,
        priority: announcementForm.priority,
        audienceDept:
          announcementForm.audienceDept === "All"
            ? undefined
            : announcementForm.audienceDept,
      });
      fetchNotifications();
    } catch {
      // Offline fallback: add to state
      const newAnn: NotificationItem = {
        _id: `notif-${Date.now()}`,
        senderName: user?.name || "Management",
        title: announcementForm.title,
        message: announcementForm.message,
        category: "announcement",
        priority: announcementForm.priority as any,
        type: "announcement",
        isBroadcast: true,
        isRead: false,
        createdAt: new Date().toISOString(),
      };
      setNotifications((prev) => [newAnn, ...prev]);
    }

    showNotificationMsg("success", "Announcement published successfully!");
    setShowBroadcastModal(false);
    setAnnouncementForm({
      title: "",
      message: "",
      priority: "Normal",
      audienceDept: "All",
    });
  };

  // Filtered Items
  const filteredNotifications = useMemo(() => {
    return notifications.filter((item) => {
      const matchCat =
        selectedCategory === "All" || item.category === selectedCategory;
      const matchUnread = !unreadOnly || !item.isRead;
      return matchCat && matchUnread;
    });
  }, [notifications, selectedCategory, unreadOnly]);

  const unreadCount = useMemo(() => {
    return notifications.filter((n) => !n.isRead).length;
  }, [notifications]);

  return (
    <div className="space-y-6">
      {/* Alert Banner */}
      {actionMsg && (
        <div
          className={`p-4 rounded-xl flex items-center justify-between text-sm ${
            actionMsg.type === "success"
              ? "bg-emerald-50 text-emerald-800 border border-emerald-200"
              : "bg-rose-50 text-rose-800 border border-rose-200"
          }`}
        >
          <span>{actionMsg.text}</span>
          <button
            onClick={() => setActionMsg(null)}
            className="text-xs font-bold uppercase underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Header Section */}
      <div className="bg-white p-6 rounded-xl shadow-sm border border-gray-100 flex flex-col md:flex-row md:items-center md:justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="bg-rose-100 text-rose-800 text-xs px-2.5 py-1 rounded-full font-semibold">
              Module 3 — Notifications & Communication
            </span>
            <span className="text-xs bg-indigo-50 text-indigo-700 px-2 py-0.5 rounded-full font-medium">
              Real-time In-App Feeds
            </span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">
            Notification Center & Communications
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            In-app alerts, deadline reminders, attendance alerts, leave status updates, payroll notifications, and organization announcements.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="flex flex-wrap items-center gap-2">
          {unreadCount > 0 && (
            <button
              onClick={handleMarkAllAsRead}
              className="px-3.5 py-2 bg-gray-100 hover:bg-gray-200 text-gray-800 rounded-lg text-sm font-semibold transition"
            >
              ✓ Mark All as Read ({unreadCount})
            </button>
          )}

          {isHRorAdmin && (
            <button
              onClick={() => setShowBroadcastModal(true)}
              className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-semibold shadow-sm transition flex items-center gap-1.5"
            >
              <span>📢</span> Post Announcement
            </button>
          )}
        </div>
      </div>

      {/* Category Pills & Filters */}
      <div className="bg-white p-3 rounded-xl shadow-sm border border-gray-100 flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-1.5">
          {CATEGORIES.map((cat) => (
            <button
              key={cat.key}
              onClick={() => setSelectedCategory(cat.key)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-semibold transition flex items-center gap-1.5 ${
                selectedCategory === cat.key
                  ? "bg-rose-600 text-white shadow-sm"
                  : "bg-gray-50 text-gray-600 hover:bg-gray-100"
              }`}
            >
              <span>{cat.icon}</span>
              <span>{cat.label}</span>
            </button>
          ))}
        </div>

        {/* Unread Toggle */}
        <label className="flex items-center gap-2 cursor-pointer text-xs font-semibold text-gray-700 bg-gray-50 px-3 py-1.5 rounded-lg border border-gray-200">
          <input
            type="checkbox"
            checked={unreadOnly}
            onChange={(e) => setUnreadOnly(e.target.checked)}
            className="h-4 w-4 rounded text-rose-600 focus:ring-rose-500 border-gray-300"
          />
          <span>Show Unread Only ({unreadCount})</span>
        </label>
      </div>

      {/* Notifications List */}
      <div className="space-y-3">
        {filteredNotifications.length === 0 ? (
          <div className="bg-white p-12 rounded-xl text-center border border-gray-100">
            <span className="text-4xl block mb-2">📭</span>
            <h3 className="font-bold text-gray-800 text-base">No notifications found</h3>
            <p className="text-xs text-gray-400 mt-1">
              You are all caught up! There are no alerts in this category.
            </p>
          </div>
        ) : (
          filteredNotifications.map((item) => (
            <div
              key={item._id}
              className={`p-4 rounded-xl border transition flex flex-col md:flex-row md:items-start justify-between gap-3 ${
                item.isRead
                  ? "bg-white border-gray-200 text-gray-700"
                  : "bg-rose-50/40 border-rose-200 shadow-sm text-gray-900"
              }`}
            >
              <div className="flex items-start gap-3 flex-1">
                {/* Category Icon Badge */}
                <div
                  className={`w-10 h-10 rounded-xl flex items-center justify-center text-lg flex-shrink-0 ${
                    item.category === "announcement"
                      ? "bg-purple-100 text-purple-700"
                      : item.category === "deadline"
                      ? "bg-rose-100 text-rose-700"
                      : item.category === "attendance"
                      ? "bg-amber-100 text-amber-700"
                      : item.category === "payroll"
                      ? "bg-teal-100 text-teal-700"
                      : "bg-blue-100 text-blue-700"
                  }`}
                >
                  {item.category === "announcement"
                    ? "📢"
                    : item.category === "deadline"
                    ? "⏰"
                    : item.category === "attendance"
                    ? "⏱️"
                    : item.category === "payroll"
                    ? "💰"
                    : "🌴"}
                </div>

                {/* Content */}
                <div className="space-y-1 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span
                      className={`text-[10px] uppercase font-bold tracking-wider px-2 py-0.5 rounded ${
                        item.category === "announcement"
                          ? "bg-purple-100 text-purple-800"
                          : item.category === "deadline"
                          ? "bg-rose-100 text-rose-800"
                          : item.category === "attendance"
                          ? "bg-amber-100 text-amber-800"
                          : item.category === "payroll"
                          ? "bg-teal-100 text-teal-800"
                          : "bg-blue-100 text-blue-800"
                      }`}
                    >
                      {item.category}
                    </span>

                    {item.priority === "Urgent" && (
                      <span className="text-[10px] bg-red-600 text-white font-extrabold px-1.5 py-0.5 rounded animate-pulse">
                        URGENT
                      </span>
                    )}

                    {!item.isRead && (
                      <span className="w-2 h-2 rounded-full bg-rose-600 inline-block"></span>
                    )}

                    <span className="text-xs text-gray-400 font-medium">
                      from <strong>{item.senderName || "System"}</strong>
                    </span>

                    {item.createdAt && (
                      <span className="text-xs text-gray-400">
                        &bull; {new Date(item.createdAt).toLocaleDateString([], { month: "short", day: "numeric" })}{" "}
                        at {new Date(item.createdAt).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}
                      </span>
                    )}
                  </div>

                  <h3 className={`text-base font-bold ${!item.isRead ? "text-gray-900" : "text-gray-800"}`}>
                    {item.title}
                  </h3>
                  <p className="text-xs text-gray-600 leading-relaxed max-w-3xl">
                    {item.message}
                  </p>

                  {/* Context link */}
                  {item.linkTab && (
                    <div className="pt-1.5">
                      <button
                        onClick={() => navigate(`/${item.linkTab}`)}
                        className="text-xs font-bold text-rose-700 hover:underline flex items-center gap-1"
                      >
                        Open {item.linkTab.charAt(0).toUpperCase() + item.linkTab.slice(1)} &rarr;
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Action buttons */}
              <div className="flex items-center gap-2 self-end md:self-center">
                {!item.isRead && (
                  <button
                    onClick={() => handleMarkAsRead(item._id)}
                    className="text-xs bg-white border border-gray-200 hover:bg-gray-50 text-gray-700 px-2.5 py-1 rounded font-medium"
                    title="Mark as read"
                  >
                    ✓ Mark Read
                  </button>
                )}
                <button
                  onClick={() => handleDeleteNotification(item._id)}
                  className="text-xs text-gray-400 hover:text-rose-600 p-1"
                  title="Remove alert"
                >
                  ✕
                </button>
              </div>
            </div>
          ))
        )}
      </div>

      {/* ==================================================== */}
      {/* MODAL: BROADCAST ANNOUNCEMENT                       */}
      {/* ==================================================== */}
      {showBroadcastModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-lg w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900">Broadcast Organization Announcement</h3>
              <button
                onClick={() => setShowBroadcastModal(false)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleCreateAnnouncement} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Announcement Title *
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Office Holiday Notice / Project Milestone"
                  value={announcementForm.title}
                  onChange={(e) =>
                    setAnnouncementForm({ ...announcementForm, title: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Priority Level
                  </label>
                  <select
                    value={announcementForm.priority}
                    onChange={(e) =>
                      setAnnouncementForm({ ...announcementForm, priority: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  >
                    <option value="Normal">Normal</option>
                    <option value="High">High</option>
                    <option value="Urgent">Urgent Alert</option>
                    <option value="Low">Low</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-gray-700 mb-1">
                    Audience Department
                  </label>
                  <select
                    value={announcementForm.audienceDept}
                    onChange={(e) =>
                      setAnnouncementForm({ ...announcementForm, audienceDept: e.target.value })
                    }
                    className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                  >
                    <option value="All">All Organization</option>
                    <option value="Engineering">Engineering Only</option>
                    <option value="Design">Design Only</option>
                    <option value="Human Resources">HR Only</option>
                    <option value="Operations">Operations Only</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Announcement Body / Detailed Message *
                </label>
                <textarea
                  required
                  rows={4}
                  placeholder="Write message details for the workforce..."
                  value={announcementForm.message}
                  onChange={(e) =>
                    setAnnouncementForm({ ...announcementForm, message: e.target.value })
                  }
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-rose-500"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowBroadcastModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white rounded-lg text-sm font-semibold shadow-sm"
                >
                  Broadcast to Staff
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default Notifications;
