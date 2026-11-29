const User = require("../models/User");
const Task = require("../models/Task");
const Attendance = require("../models/Attendance");
const TimeEntry = require("../models/TimeEntry");
const Payroll = require("../models/Payroll");
const LeaveRequest = require("../models/LeaveRequest");
const Goal = require("../models/Goal");
const KPI = require("../models/KPI");
const PerformanceReview = require("../models/PerformanceReview");
const Appraisal = require("../models/Appraisal");

// ─── HELPERS ──────────────────────────────────────────────────────────────────
const tenantFilter = (req) => ({ tenant: req.tenantId });
const dateRange = (from, to) => {
  const f = {};
  if (from) f.$gte = new Date(from);
  if (to) f.$lte = new Date(new Date(to).setHours(23, 59, 59));
  return Object.keys(f).length ? f : undefined;
};

// ─── ATTENDANCE REPORT ────────────────────────────────────────────────────────
exports.attendanceReport = async (req, res) => {
  const { from, to, userId, department } = req.query;
  const base = tenantFilter(req);

  const dateQ = dateRange(from, to);
  if (dateQ) base.date = dateQ;

  let userIds = null;
  if (userId) {
    userIds = [userId];
  } else if (department) {
    const deptUsers = await User.find({ ...tenantFilter(req), department }).select("_id");
    userIds = deptUsers.map((u) => u._id);
  }
  if (userIds) base.user = { $in: userIds };

  const records = await Attendance.find(base)
    .populate("user", "name email department designation")
    .sort({ date: -1 })
    .lean();

  // Aggregate summary
  const summary = {
    total: records.length,
    present: records.filter((r) => r.status === "Present").length,
    absent: records.filter((r) => r.status === "Absent").length,
    late: records.filter((r) => r.status === "Late").length,
    halfDay: records.filter((r) => r.status === "Half-Day").length,
  };
  summary.attendanceRate =
    summary.total > 0
      ? Math.round(((summary.present + summary.late) / summary.total) * 100)
      : 0;

  // Monthly breakdown
  const monthlyMap = {};
  records.forEach((r) => {
    const key = r.date ? `${new Date(r.date).getFullYear()}-${String(new Date(r.date).getMonth() + 1).padStart(2, "0")}` : "Unknown";
    if (!monthlyMap[key]) monthlyMap[key] = { month: key, present: 0, absent: 0, late: 0 };
    if (r.status === "Present") monthlyMap[key].present++;
    else if (r.status === "Absent") monthlyMap[key].absent++;
    else if (r.status === "Late") monthlyMap[key].late++;
  });

  res.json({
    success: true,
    data: { records, summary, monthlyBreakdown: Object.values(monthlyMap).sort((a, b) => a.month.localeCompare(b.month)) },
  });
};

// ─── TASK REPORT ──────────────────────────────────────────────────────────────
exports.taskReport = async (req, res) => {
  const { from, to, userId, status, priority } = req.query;
  const base = tenantFilter(req);

  const dateQ = dateRange(from, to);
  if (dateQ) base.due = dateQ;
  if (userId) base.owner = userId;
  if (status) base.status = status;
  if (priority) base.priority = priority;

  const tasks = await Task.find(base)
    .populate("owner", "name email department")
    .sort({ createdAt: -1 })
    .lean();

  const summary = {
    total: tasks.length,
    draft: tasks.filter((t) => t.status === "Draft").length,
    submitted: tasks.filter((t) => t.status === "Submitted").length,
    approved: tasks.filter((t) => t.status === "Approved").length,
    rejected: tasks.filter((t) => t.status === "Rejected").length,
    inProgress: tasks.filter((t) => t.status === "In Progress").length,
    completed: tasks.filter((t) => t.status === "Completed").length,
    overdue: tasks.filter((t) => t.due && new Date(t.due) < new Date() && !["Approved", "Completed"].includes(t.status)).length,
  };

  const byPriority = {
    Critical: tasks.filter((t) => t.priority === "Critical").length,
    High: tasks.filter((t) => t.priority === "High").length,
    Medium: tasks.filter((t) => t.priority === "Medium").length,
    Low: tasks.filter((t) => t.priority === "Low").length,
  };

  // Per-user breakdown
  const userMap = {};
  tasks.forEach((t) => {
    const uid = t.owner?._id?.toString() || "unassigned";
    const name = t.owner?.name || "Unassigned";
    if (!userMap[uid]) userMap[uid] = { name, total: 0, approved: 0, submitted: 0, overdue: 0 };
    userMap[uid].total++;
    if (t.status === "Approved" || t.status === "Completed") userMap[uid].approved++;
    if (t.status === "Submitted") userMap[uid].submitted++;
    if (t.due && new Date(t.due) < new Date() && !["Approved", "Completed"].includes(t.status)) userMap[uid].overdue++;
  });

  res.json({
    success: true,
    data: { tasks, summary, byPriority, byUser: Object.values(userMap) },
  });
};

// ─── TIME TRACKING REPORT ─────────────────────────────────────────────────────
exports.timeReport = async (req, res) => {
  const { from, to, userId } = req.query;
  const base = tenantFilter(req);

  const dateQ = dateRange(from, to);
  if (dateQ) base.date = dateQ;
  if (userId) base.user = userId;

  const entries = await TimeEntry.find(base)
    .populate("user", "name email department")
    .sort({ date: -1 })
    .lean();

  const totalMinutes = entries.reduce((sum, e) => sum + (e.duration || 0), 0);

  const summary = {
    totalEntries: entries.length,
    totalHours: Math.round((totalMinutes / 60) * 10) / 10,
    avgHoursPerDay: entries.length > 0 ? Math.round((totalMinutes / 60 / Math.max(1, new Set(entries.map((e) => e.date?.toISOString?.()?.slice(0, 10))).size)) * 10) / 10 : 0,
  };

  // Per-user summary
  const userMap = {};
  entries.forEach((e) => {
    const uid = e.user?._id?.toString() || "unknown";
    const name = e.user?.name || "Unknown";
    if (!userMap[uid]) userMap[uid] = { name, totalMinutes: 0, entries: 0 };
    userMap[uid].totalMinutes += e.duration || 0;
    userMap[uid].entries++;
  });

  const byUser = Object.values(userMap).map((u) => ({
    ...u,
    totalHours: Math.round((u.totalMinutes / 60) * 10) / 10,
  }));

  // Daily breakdown
  const dayMap = {};
  entries.forEach((e) => {
    const key = e.date?.toISOString?.()?.slice(0, 10) || "unknown";
    if (!dayMap[key]) dayMap[key] = { date: key, minutes: 0 };
    dayMap[key].minutes += e.duration || 0;
  });

  res.json({
    success: true,
    data: {
      entries,
      summary,
      byUser,
      dailyBreakdown: Object.values(dayMap).sort((a, b) => a.date.localeCompare(b.date)).map((d) => ({ ...d, hours: Math.round((d.minutes / 60) * 10) / 10 })),
    },
  });
};

// ─── PAYROLL REPORT ───────────────────────────────────────────────────────────
exports.payrollReport = async (req, res) => {
  try {
    const { year, month, userId, status } = req.query;
    const base = tenantFilter(req);

    if (userId) base.user = userId;
    if (status) base.status = status;
    if (month) {
      base.month = new RegExp(month, "i");
    } else if (year) {
      base.month = new RegExp(`^${year}`, "i");
    }

    const records = await Payroll.find(base)
      .populate("user", "name email dept role baseSalary")
      .sort({ createdAt: -1 })
      .lean();

    const formattedRecords = records.map((r) => ({
      ...r,
      employee: r.user || { name: r.empCode, email: "", department: r.dept, designation: r.role },
      grossSalary: r.baseSalary || 0,
      totalDeductions: r.deductions || 0,
      netSalary: r.netSalary || r.baseSalary || 0,
      year: r.month && typeof r.month === "string" ? parseInt(r.month.split("-")[0]) || new Date(r.createdAt || Date.now()).getFullYear() : new Date().getFullYear(),
      month: r.month && typeof r.month === "string" ? parseInt(r.month.split("-")[1]) || 11 : 11,
    }));

    const totalGross = formattedRecords.reduce((s, r) => s + (r.grossSalary || 0), 0);
    const totalNet = formattedRecords.reduce((s, r) => s + (r.netSalary || 0), 0);
    const totalDeductions = formattedRecords.reduce((s, r) => s + (r.totalDeductions || 0), 0);

    const summary = {
      totalRecords: formattedRecords.length,
      totalGross: Math.round(totalGross),
      totalNet: Math.round(totalNet),
      totalDeductions: Math.round(totalDeductions),
      paid: formattedRecords.filter((r) => r.status === "Paid" || r.status === "Disbursed").length,
      pending: formattedRecords.filter((r) => r.status === "Draft" || r.status === "Pending").length,
      processing: formattedRecords.filter((r) => r.status === "Calculated" || r.status === "Processing" || r.status === "Approved").length,
    };

    // Monthly totals
    const monthMap = {};
    formattedRecords.forEach((r) => {
      const key = `${r.year}-${String(r.month).padStart(2, "0")}`;
      if (!monthMap[key]) monthMap[key] = { period: key, gross: 0, net: 0, count: 0 };
      monthMap[key].gross += r.grossSalary || 0;
      monthMap[key].net += r.netSalary || 0;
      monthMap[key].count++;
    });

    res.json({
      success: true,
      data: {
        records: formattedRecords,
        summary,
        monthlyTotals: Object.values(monthMap).sort((a, b) => a.period.localeCompare(b.period)),
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ─── LEAVE REPORT ─────────────────────────────────────────────────────────────
exports.leaveReport = async (req, res) => {
  const { from, to, userId, status, leaveType } = req.query;
  const base = tenantFilter(req);

  const dateQ = dateRange(from, to);
  if (dateQ) base.startDate = dateQ;
  if (userId) base.user = userId;
  if (status) base.status = status;
  if (leaveType) base.leaveType = leaveType;

  const records = await LeaveRequest.find(base)
    .populate("user", "name email department designation")
    .sort({ createdAt: -1 })
    .lean();

  const summary = {
    total: records.length,
    approved: records.filter((r) => r.status === "Approved").length,
    pending: records.filter((r) => r.status === "Pending").length,
    rejected: records.filter((r) => r.status === "Rejected").length,
    totalDays: records.filter((r) => r.status === "Approved").reduce((s, r) => s + (r.days || r.totalDays || 1), 0),
  };

  const byType = {};
  records.forEach((r) => {
    const t = r.leaveType || "Other";
    if (!byType[t]) byType[t] = { type: t, total: 0, approved: 0 };
    byType[t].total++;
    if (r.status === "Approved") byType[t].approved++;
  });

  const byUser = {};
  records.forEach((r) => {
    const uid = r.user?._id?.toString() || "unknown";
    const name = r.user?.name || "Unknown";
    if (!byUser[uid]) byUser[uid] = { name, total: 0, approved: 0, days: 0 };
    byUser[uid].total++;
    if (r.status === "Approved") { byUser[uid].approved++; byUser[uid].days += r.days || r.totalDays || 1; }
  });

  res.json({
    success: true,
    data: { records, summary, byType: Object.values(byType), byUser: Object.values(byUser) },
  });
};

// ─── PERFORMANCE REPORT ───────────────────────────────────────────────────────
exports.performanceReport = async (req, res) => {
  const { from, to, userId, reviewCycle } = req.query;
  const base = tenantFilter(req);

  if (userId) base.employee = userId;
  if (reviewCycle) base.reviewCycle = reviewCycle;
  const dateQ = dateRange(from, to);
  if (dateQ) base.reviewDate = dateQ;

  const reviews = await PerformanceReview.find(base)
    .populate("employee", "name email department designation")
    .populate("reviewer", "name")
    .sort({ reviewDate: -1 })
    .lean();

  const goals = await Goal.find(tenantFilter(req)).lean();
  const kpis = await KPI.find(tenantFilter(req)).lean();
  const appraisals = await Appraisal.find(tenantFilter(req)).lean();

  const avgScore = reviews.length > 0
    ? Math.round((reviews.reduce((s, r) => s + (r.overallScore || r.finalScore || 0), 0) / reviews.length) * 10) / 10
    : 0;

  const summary = {
    totalReviews: reviews.length,
    avgScore,
    totalGoals: goals.length,
    goalsCompleted: goals.filter((g) => g.status === "Completed").length,
    totalKPIs: kpis.length,
    kpisExceeded: kpis.filter((k) => k.status === "Exceeded").length,
    totalAppraisals: appraisals.length,
  };

  const scoreDistribution = { "1-2": 0, "2-3": 0, "3-4": 0, "4-5": 0 };
  reviews.forEach((r) => {
    const s = r.overallScore || r.finalScore || 0;
    if (s <= 2) scoreDistribution["1-2"]++;
    else if (s <= 3) scoreDistribution["2-3"]++;
    else if (s <= 4) scoreDistribution["3-4"]++;
    else scoreDistribution["4-5"]++;
  });

  res.json({
    success: true,
    data: { reviews, goals, kpis, appraisals, summary, scoreDistribution },
  });
};

// ─── OVERVIEW (all modules summary) ──────────────────────────────────────────
exports.overviewReport = async (req, res) => {
  const base = tenantFilter(req);

  const [users, tasks, leaves, payrolls, reviews] = await Promise.all([
    User.countDocuments(base),
    Task.find(base).lean(),
    LeaveRequest.find(base).lean(),
    Payroll.find(base).lean(),
    PerformanceReview.find(base).lean(),
  ]);

  res.json({
    success: true,
    data: {
      workforce: { totalEmployees: users },
      tasks: {
        total: tasks.length,
        completed: tasks.filter((t) => ["Approved", "Completed"].includes(t.status)).length,
        pending: tasks.filter((t) => ["Draft", "Submitted", "In Progress"].includes(t.status)).length,
        overdue: tasks.filter((t) => t.due && new Date(t.due) < new Date() && !["Approved", "Completed"].includes(t.status)).length,
      },
      leave: {
        total: leaves.length,
        approved: leaves.filter((l) => l.status === "Approved").length,
        pending: leaves.filter((l) => l.status === "Pending").length,
      },
      payroll: {
        total: payrolls.length,
        totalPaid: Math.round(payrolls.filter((p) => p.status === "Paid").reduce((s, p) => s + (p.netSalary || 0), 0)),
        pending: payrolls.filter((p) => p.status === "Pending").length,
      },
      performance: {
        totalReviews: reviews.length,
        avgScore: reviews.length > 0 ? Math.round((reviews.reduce((s, r) => s + (r.overallScore || r.finalScore || 0), 0) / reviews.length) * 10) / 10 : 0,
      },
    },
  });
};
