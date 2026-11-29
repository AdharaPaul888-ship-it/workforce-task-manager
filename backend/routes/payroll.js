const express = require("express");
const router = express.Router();
const { protect, tenantScope } = require("../middlewares/auth");
const {
  getPayrollStats,
  getPayrolls,
  getMyPayrolls,
  getPayrollById,
  generateMonthlyPayroll,
  createPayroll,
  updatePayroll,
  disbursePayroll,
  deletePayroll,
} = require("../controllers/payrollController");

router.use(protect);
router.use(tenantScope);

// Stats & Summaries
router.get("/stats", getPayrollStats);
router.get("/me", getMyPayrolls);

// CRUD & Generation
router.get("/", getPayrolls);
router.get("/:id", getPayrollById);
router.post("/generate", generateMonthlyPayroll);
router.post("/", createPayroll);
router.put("/:id", updatePayroll);
router.post("/:id/disburse", disbursePayroll);
router.delete("/:id", deletePayroll);

module.exports = router;
