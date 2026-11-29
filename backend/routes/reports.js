const router = require("express").Router();
const auth = require("../middlewares/auth");
const {
  attendanceReport,
  taskReport,
  timeReport,
  payrollReport,
  leaveReport,
  performanceReport,
  overviewReport,
} = require("../controllers/reportsController");

router.use(auth.protect, auth.tenantScope);

router.get("/overview", overviewReport);
router.get("/attendance", attendanceReport);
router.get("/tasks", taskReport);
router.get("/time", timeReport);
router.get("/payroll", payrollReport);
router.get("/leave", leaveReport);
router.get("/performance", performanceReport);

try {
  const { getUserLog, exportUserLogCSV } = require("../controllers/userLogController");
  router.get("/user-log", getUserLog);
  router.get("/user-log/export", exportUserLogCSV);
} catch (e) {}

module.exports = router;
