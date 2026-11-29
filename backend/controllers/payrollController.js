const Payroll = require("../models/Payroll");
const User = require("../models/User");
const Attendance = require("../models/Attendance");
const Notification = require("../models/Notification");

const hasPayrollProcessAccess = (req) =>
  req.user?.role === "Super Admin" ||
  req.user?.role === "Admin" ||
  req.user?.role === "HR" ||
  (Array.isArray(req.permissions) &&
    (req.permissions.includes("*") || req.permissions.includes("payroll.process"))) ||
  (Array.isArray(req.user?.permissions) && req.user.permissions.includes("payroll.process"));

// Helper to notify an employee on payroll events
const notifyEmployee = async (tenantId, userId, title, message, linkTab = "payroll") => {
  try {
    await Notification.create({
      tenant: tenantId,
      recipients: [userId],
      title,
      message,
      category: "payroll",
      linkTab,
    });
  } catch (err) {
    console.error("Failed to create payroll notification:", err.message);
  }
};

// ==========================================
// 1. STATS & SUMMARY
// ==========================================
exports.getPayrollStats = async (req, res) => {
  try {
    const tenantId = req.tenantId;
    const currentMonth = req.query.month || new Date().toISOString().slice(0, 7);

    const filter = { tenant: tenantId, month: currentMonth };
    if (!hasPayrollProcessAccess(req)) {
      filter.user = req.user._id;
    }

    const records = await Payroll.find(filter).lean();

    const totalRecords = records.length;
    let totalPayrollAmount = 0;
    let disbursedAmount = 0;
    let pendingAmount = 0;
    let disbursedCount = 0;
    let pendingCount = 0;

    const deptBreakdown = {};

    records.forEach((r) => {
      totalPayrollAmount += r.netSalary || 0;
      if (r.status === "Disbursed") {
        disbursedAmount += r.netSalary || 0;
        disbursedCount++;
      } else {
        pendingAmount += r.netSalary || 0;
        pendingCount++;
      }

      const deptName = r.dept || "General";
      deptBreakdown[deptName] = (deptBreakdown[deptName] || 0) + (r.netSalary || 0);
    });

    const averageSalary = totalRecords > 0 ? Math.round(totalPayrollAmount / totalRecords) : 0;

    res.status(200).json({
      success: true,
      data: {
        month: currentMonth,
        totalRecords,
        totalPayrollAmount,
        disbursedAmount,
        pendingAmount,
        disbursedCount,
        pendingCount,
        averageSalary,
        deptBreakdown,
      },
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 2. LIST & FILTER PAYROLLS
// ==========================================
exports.getPayrolls = async (req, res) => {
  try {
    const { month, status, dept, search } = req.query;
    const filter = { tenant: req.tenantId };

    // Authorized Access Control:
    // Non-privileged users can only inspect their own payroll records.
    if (!hasPayrollProcessAccess(req)) {
      filter.user = req.user._id;
    }

    if (month && month !== "All") filter.month = month;
    if (status && status !== "All") filter.status = status;
    if (dept && dept !== "All") filter.dept = dept;
    if (search) {
      filter.$or = [
        { employeeName: { $regex: search, $options: "i" } },
        { empCode: { $regex: search, $options: "i" } },
        { dept: { $regex: search, $options: "i" } },
      ];
    }

    const payrolls = await Payroll.find(filter)
      .populate("user", "name email role empCode department")
      .sort({ createdAt: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: payrolls,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Employee's own historical payrolls
exports.getMyPayrolls = async (req, res) => {
  try {
    const records = await Payroll.find({
      tenant: req.tenantId,
      user: req.user._id,
    })
      .sort({ month: -1 })
      .lean();

    res.status(200).json({
      success: true,
      data: records,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// Single record for payslip view
exports.getPayrollById = async (req, res) => {
  try {
    const payroll = await Payroll.findOne({
      _id: req.params.id,
      tenant: req.tenantId,
    })
      .populate("user", "name email role phone empCode department designation")
      .populate("disbursedBy", "name email role")
      .lean();

    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll record not found" });
    }

    if (!hasPayrollProcessAccess(req) && payroll.user?._id?.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: "Unauthorized to access this payslip" });
    }

    res.status(200).json({
      success: true,
      data: payroll,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 3. GENERATE MONTHLY PAYROLL (BULK)
// ==========================================
exports.generateMonthlyPayroll = async (req, res) => {
  try {
    if (!hasPayrollProcessAccess(req)) {
      return res.status(403).json({ success: false, message: "Unauthorized to generate payroll" });
    }

    const targetMonth = req.body.month || new Date().toISOString().slice(0, 7);
    const tenantId = req.tenantId;

    // Fetch all active employees in this tenant
    const employees = await User.find({
      tenant: tenantId,
      isActive: { $ne: false },
    }).lean();

    const createdRecords = [];

    for (const emp of employees) {
      // Calculate attendance statistics for targetMonth if available
      const attendances = await Attendance.find({
        tenant: tenantId,
        user: emp._id,
        date: { $regex: `^${targetMonth}` },
      }).lean();

      let presentDays = 0;
      let absentDays = 0;
      let leaveDays = 0;

      attendances.forEach((att) => {
        if (att.status === "Present" || att.status === "Late") {
          presentDays++;
        } else if (att.status === "Absent") {
          absentDays++;
        } else if (att.status === "Leave" || att.status === "Half-Day") {
          leaveDays++;
        }
      });

      // Default working days baseline is 22 days per month if no punch data exists
      if (attendances.length === 0) {
        presentDays = 22;
        absentDays = 0;
        leaveDays = 0;
      }

      const baseSalary = Number(emp.baseSalary) || 55000;

      // Allowances structure: House Rent (30%), Medical (10%), Conveyance (5%)
      const houseRent = Math.round(baseSalary * 0.3);
      const medical = Math.round(baseSalary * 0.1);
      const conveyance = Math.round(baseSalary * 0.05);

      // Deductions: Absent days deduction formula = (base / 22) * absentDays
      const perDayRate = Math.round(baseSalary / 22);
      const absenceDeduction = absentDays * perDayRate;
      const tax = baseSalary > 30000 ? Math.round(baseSalary * 0.05) : 0;
      const providentFund = Math.round(baseSalary * 0.05);

      const totalAllowances = houseRent + medical + conveyance;
      const totalDeductions = absenceDeduction + tax + providentFund;
      const netSalary = baseSalary + totalAllowances - totalDeductions;

      // Upsert payroll record
      const record = await Payroll.findOneAndUpdate(
        { tenant: tenantId, user: emp._id, month: targetMonth },
        {
          $set: {
            employeeName: emp.name,
            empCode: emp.empCode || `EMP-${emp._id.toString().slice(-4).toUpperCase()}`,
            dept: emp.department || emp.dept || "Engineering",
            role: emp.role || "Member",
            baseSalary,
            allowances: { houseRent, medical, conveyance },
            presentDays,
            absentDays,
            leaveDays,
            bonus: 0,
            deductions: absenceDeduction,
            tax,
            providentFund,
            overtimeHours: 0,
            overtimeAmount: 0,
            netSalary,
            paymentMethod: "Bank Transfer",
            status: "Calculated",
          },
        },
        { upsert: true, new: true, setDefaultsOnInsert: true }
      );

      createdRecords.push(record);
    }

    res.status(200).json({
      success: true,
      message: `Monthly payroll calculated for ${createdRecords.length} employees for ${targetMonth}`,
      data: createdRecords,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

// ==========================================
// 4. CREATE / UPDATE / DISBURSE / DELETE
// ==========================================
exports.createPayroll = async (req, res) => {
  try {
    if (!hasPayrollProcessAccess(req)) {
      return res.status(403).json({ success: false, message: "Unauthorized to create payroll" });
    }

    const {
      userId,
      month,
      baseSalary,
      allowances,
      bonus,
      deductions,
      tax,
      providentFund,
      overtimeHours,
      overtimeAmount,
      paymentMethod,
      remarks,
    } = req.body;

    const user = await User.findOne({ _id: userId, tenant: req.tenantId });
    if (!user) {
      return res.status(404).json({ success: false, message: "User not found" });
    }

    const bSalary = Number(baseSalary) || user.baseSalary || 50000;
    const hRent = Number(allowances?.houseRent) || 0;
    const med = Number(allowances?.medical) || 0;
    const conv = Number(allowances?.conveyance) || 0;
    const bon = Number(bonus) || 0;
    const ded = Number(deductions) || 0;
    const tx = Number(tax) || 0;
    const pf = Number(providentFund) || 0;
    const ot = Number(overtimeAmount) || 0;

    const netSalary = bSalary + hRent + med + conv + bon + ot - (ded + tx + pf);

    const payroll = await Payroll.create({
      tenant: req.tenantId,
      user: user._id,
      employeeName: user.name,
      empCode: user.empCode || `EMP-${user._id.toString().slice(-4).toUpperCase()}`,
      dept: user.department || "General",
      role: user.role || "Member",
      month: month || new Date().toISOString().slice(0, 7),
      baseSalary: bSalary,
      allowances: { houseRent: hRent, medical: med, conveyance: conv },
      bonus: bon,
      deductions: ded,
      tax: tx,
      providentFund: pf,
      overtimeHours: Number(overtimeHours) || 0,
      overtimeAmount: ot,
      netSalary,
      paymentMethod: paymentMethod || "Bank Transfer",
      remarks,
      status: "Calculated",
    });

    res.status(201).json({
      success: true,
      data: payroll,
      message: "Payroll entry created successfully",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.updatePayroll = async (req, res) => {
  try {
    if (!hasPayrollProcessAccess(req)) {
      return res.status(403).json({ success: false, message: "Unauthorized to update payroll" });
    }

    const payroll = await Payroll.findOne({ _id: req.params.id, tenant: req.tenantId });
    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll record not found" });
    }

    const update = { ...req.body };
    delete update._id;
    delete update.tenant;
    delete update.user;

    // Recalculate netSalary if component fields change
    const bSalary = update.baseSalary !== undefined ? Number(update.baseSalary) : payroll.baseSalary;
    const hRent =
      update.allowances?.houseRent !== undefined
        ? Number(update.allowances.houseRent)
        : payroll.allowances?.houseRent || 0;
    const med =
      update.allowances?.medical !== undefined
        ? Number(update.allowances.medical)
        : payroll.allowances?.medical || 0;
    const conv =
      update.allowances?.conveyance !== undefined
        ? Number(update.allowances.conveyance)
        : payroll.allowances?.conveyance || 0;
    const bon = update.bonus !== undefined ? Number(update.bonus) : payroll.bonus || 0;
    const ded = update.deductions !== undefined ? Number(update.deductions) : payroll.deductions || 0;
    const tx = update.tax !== undefined ? Number(update.tax) : payroll.tax || 0;
    const pf =
      update.providentFund !== undefined ? Number(update.providentFund) : payroll.providentFund || 0;
    const ot =
      update.overtimeAmount !== undefined ? Number(update.overtimeAmount) : payroll.overtimeAmount || 0;

    update.netSalary = bSalary + hRent + med + conv + bon + ot - (ded + tx + pf);

    const updated = await Payroll.findOneAndUpdate(
      { _id: req.params.id, tenant: req.tenantId },
      { $set: update },
      { new: true, runValidators: true }
    );

    res.status(200).json({
      success: true,
      data: updated,
      message: "Payroll record updated successfully",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.disbursePayroll = async (req, res) => {
  try {
    if (!hasPayrollProcessAccess(req)) {
      return res.status(403).json({ success: false, message: "Unauthorized to disburse payroll" });
    }

    const { paymentMethod, transactionRef, remarks } = req.body;

    const payroll = await Payroll.findOne({ _id: req.params.id, tenant: req.tenantId });
    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll record not found" });
    }

    payroll.status = "Disbursed";
    payroll.disbursedAt = new Date();
    payroll.disbursedBy = req.user?._id;
    payroll.disbursedByName = req.user?.name || "Finance Admin";
    payroll.paymentMethod = paymentMethod || payroll.paymentMethod || "Bank Transfer";
    payroll.transactionRef =
      transactionRef || `TRX-${Date.now().toString().slice(-6)}-${Math.floor(100 + Math.random() * 900)}`;
    if (remarks) payroll.remarks = remarks;

    await payroll.save();

    // Trigger Notification for the employee
    await notifyEmployee(
      req.tenantId,
      payroll.user,
      `Salary Disbursed for ${payroll.month}`,
      `Your net salary of BDT ${payroll.netSalary.toLocaleString()} for ${payroll.month} has been disbursed via ${payroll.paymentMethod}. Transaction Ref: ${payroll.transactionRef}.`,
      "payroll"
    );

    res.status(200).json({
      success: true,
      data: payroll,
      message: `Salary disbursed for ${payroll.employeeName}`,
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};

exports.deletePayroll = async (req, res) => {
  try {
    if (!hasPayrollProcessAccess(req)) {
      return res.status(403).json({ success: false, message: "Unauthorized to delete payroll" });
    }

    const payroll = await Payroll.findOneAndDelete({
      _id: req.params.id,
      tenant: req.tenantId,
    });

    if (!payroll) {
      return res.status(404).json({ success: false, message: "Payroll record not found" });
    }

    res.status(200).json({
      success: true,
      message: "Payroll record deleted successfully",
    });
  } catch (err) {
    res.status(500).json({ success: false, message: err.message });
  }
};
