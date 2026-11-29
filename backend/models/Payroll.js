const mongoose = require("mongoose");

const payrollSchema = new mongoose.Schema(
  {
    tenant: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", required: true, index: true },
    user: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true, index: true },
    employeeName: { type: String, required: true },
    empCode: { type: String, required: true },
    dept: { type: String },
    role: { type: String },
    month: { type: String, required: true }, // Format: "YYYY-MM"
    baseSalary: { type: Number, required: true },
    allowances: {
      houseRent: { type: Number, default: 0 },
      medical: { type: Number, default: 0 },
      conveyance: { type: Number, default: 0 },
    },
    presentDays: { type: Number, default: 0 },
    absentDays: { type: Number, default: 0 },
    leaveDays: { type: Number, default: 0 },
    bonus: { type: Number, default: 0 },
    deductions: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    providentFund: { type: Number, default: 0 },
    overtimeHours: { type: Number, default: 0 },
    overtimeAmount: { type: Number, default: 0 },
    netSalary: { type: Number, required: true },
    paymentMethod: {
      type: String,
      enum: ["Bank Transfer", "bKash / MFS", "Cash", "Cheque", "Direct Deposit", "Check"],
      default: "Bank Transfer",
    },
    disbursedAt: { type: Date },
    disbursedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User" },
    disbursedByName: { type: String },
    transactionRef: { type: String },
    remarks: { type: String },
    status: {
      type: String,
      enum: ["Draft", "Calculated", "Approved", "Disbursed"],
      default: "Draft",
      index: true,
    },
  },
  { timestamps: true }
);

payrollSchema.index({ tenant: 1, user: 1, month: 1 }, { unique: true });
payrollSchema.index({ tenant: 1, month: 1 });
payrollSchema.index({ tenant: 1, status: 1 });

payrollSchema.set("toJSON", {
  virtuals: true,
  transform: (_doc, ret) => {
    ret.id = ret._id.toString();
    delete ret._id;
    delete ret.__v;
  },
});

module.exports = mongoose.model("Payroll", payrollSchema);
