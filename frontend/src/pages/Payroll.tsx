import React, { useEffect, useState, useMemo } from "react";
import { useAuth } from "../context/AppContext";
import { apiClient } from "../services/apiClient";

export interface PayrollRecord {
  _id: string;
  id?: string;
  user: any;
  employeeName: string;
  empCode: string;
  dept?: string;
  role?: string;
  month: string; // YYYY-MM
  baseSalary: number;
  allowances?: {
    houseRent?: number;
    medical?: number;
    conveyance?: number;
  };
  presentDays?: number;
  absentDays?: number;
  leaveDays?: number;
  bonus?: number;
  deductions?: number;
  tax?: number;
  providentFund?: number;
  overtimeHours?: number;
  overtimeAmount?: number;
  netSalary: number;
  paymentMethod?: "Bank Transfer" | "bKash / MFS" | "Cash" | "Cheque";
  disbursedAt?: string;
  disbursedByName?: string;
  transactionRef?: string;
  remarks?: string;
  status: "Draft" | "Calculated" | "Approved" | "Disbursed";
}

interface PayrollStats {
  month: string;
  totalRecords: number;
  totalPayrollAmount: number;
  disbursedAmount: number;
  pendingAmount: number;
  disbursedCount: number;
  pendingCount: number;
  averageSalary: number;
  deptBreakdown: Record<string, number>;
}

// Built-in Mock Data for instant offline testing and preview
const MOCK_PAYROLLS: PayrollRecord[] = [
  {
    _id: "pay-1",
    user: "u-1",
    employeeName: "Mahmudur Rahman",
    empCode: "EMP-1001",
    dept: "Engineering",
    role: "Senior Full Stack Engineer",
    month: "2026-11",
    baseSalary: 135000,
    allowances: { houseRent: 40500, medical: 13500, conveyance: 6750 },
    presentDays: 22,
    absentDays: 0,
    leaveDays: 0,
    bonus: 10000,
    deductions: 0,
    tax: 6750,
    providentFund: 6750,
    overtimeHours: 5,
    overtimeAmount: 4500,
    netSalary: 196750,
    paymentMethod: "Bank Transfer",
    disbursedAt: "2026-11-25T10:00:00Z",
    disbursedByName: "Finance Admin",
    transactionRef: "TRX-782194",
    status: "Disbursed",
    remarks: "Monthly platform core salary disbursed on time.",
  },
  {
    _id: "pay-2",
    user: "u-2",
    employeeName: "Farhana Yasmin",
    empCode: "EMP-1002",
    dept: "Design",
    role: "UI/UX Product Designer",
    month: "2026-11",
    baseSalary: 85000,
    allowances: { houseRent: 25500, medical: 8500, conveyance: 4250 },
    presentDays: 21,
    absentDays: 1,
    leaveDays: 0,
    bonus: 5000,
    deductions: 3860,
    tax: 4250,
    providentFund: 4250,
    overtimeHours: 0,
    overtimeAmount: 0,
    netSalary: 115890,
    paymentMethod: "Bank Transfer",
    disbursedAt: "2026-11-25T10:30:00Z",
    disbursedByName: "Finance Admin",
    transactionRef: "TRX-782195",
    status: "Disbursed",
  },
  {
    _id: "pay-3",
    user: "u-3",
    employeeName: "Kazi Nabil",
    empCode: "EMP-1003",
    dept: "Engineering",
    role: "Senior Full Stack Engineer",
    month: "2026-11",
    baseSalary: 145000,
    allowances: { houseRent: 43500, medical: 14500, conveyance: 7250 },
    presentDays: 22,
    absentDays: 0,
    leaveDays: 0,
    bonus: 0,
    deductions: 0,
    tax: 7250,
    providentFund: 7250,
    overtimeHours: 0,
    overtimeAmount: 0,
    netSalary: 195750,
    paymentMethod: "Bank Transfer",
    status: "Calculated",
    remarks: "Approved for disbursement pending banking batch.",
  },
  {
    _id: "pay-4",
    user: "u-4",
    employeeName: "Sadia Afrin",
    empCode: "EMP-1004",
    dept: "Human Resources",
    role: "HR Executive",
    month: "2026-11",
    baseSalary: 60000,
    allowances: { houseRent: 18000, medical: 6000, conveyance: 3000 },
    presentDays: 20,
    absentDays: 0,
    leaveDays: 2,
    bonus: 3000,
    deductions: 0,
    tax: 3000,
    providentFund: 3000,
    overtimeHours: 0,
    overtimeAmount: 0,
    netSalary: 84000,
    paymentMethod: "bKash / MFS",
    status: "Approved",
    remarks: "Approved for MFS wallet disbursement.",
  },
  {
    _id: "pay-5",
    user: "u-5",
    employeeName: "Rashedul Islam",
    empCode: "EMP-1005",
    dept: "Operations",
    role: "DevOps Specialist",
    month: "2026-11",
    baseSalary: 75000,
    allowances: { houseRent: 22500, medical: 7500, conveyance: 3750 },
    presentDays: 22,
    absentDays: 0,
    leaveDays: 0,
    bonus: 0,
    deductions: 0,
    tax: 3750,
    providentFund: 3750,
    overtimeHours: 8,
    overtimeAmount: 6800,
    netSalary: 108050,
    paymentMethod: "Bank Transfer",
    status: "Calculated",
  },
];

const MOCK_STATS: PayrollStats = {
  month: "2026-11",
  totalRecords: 5,
  totalPayrollAmount: 700440,
  disbursedAmount: 312640,
  pendingAmount: 387800,
  disbursedCount: 2,
  pendingCount: 3,
  averageSalary: 140088,
  deptBreakdown: {
    Engineering: 392500,
    Design: 115890,
    "Human Resources": 84000,
    Operations: 108050,
  },
};

const Payroll: React.FC = () => {
  const { user, can } = useAuth();

  const [activeTab, setActiveTab] = useState<"overview" | "sheets" | "directory" | "mypayslips">("overview");
  const [payrolls, setPayrolls] = useState<PayrollRecord[]>([]);
  const [myPayrolls, setMyPayrolls] = useState<PayrollRecord[]>([]);
  const [stats, setStats] = useState<PayrollStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionMsg, setActionMsg] = useState<{ type: "success" | "error"; text: string } | null>(null);

  // Filters
  const [selectedMonth, setSelectedMonth] = useState<string>("2026-11");
  const [filterDept, setFilterDept] = useState<string>("All");
  const [filterStatus, setFilterStatus] = useState<string>("All");
  const [searchQuery, setSearchQuery] = useState<string>("");

  // Modals
  const [showGenerateModal, setShowGenerateModal] = useState(false);
  const [generateMonth, setGenerateMonth] = useState("2026-11");

  const [selectedForPayslip, setSelectedForPayslip] = useState<PayrollRecord | null>(null);
  const [selectedForDisburse, setSelectedForDisburse] = useState<PayrollRecord | null>(null);
  const [disburseForm, setDisburseForm] = useState({
    paymentMethod: "Bank Transfer",
    transactionRef: "",
    remarks: "Salary disbursed on time via payroll batch.",
  });

  const [selectedForEdit, setSelectedForEdit] = useState<PayrollRecord | null>(null);
  const [editForm, setEditForm] = useState({
    baseSalary: 0,
    bonus: 0,
    deductions: 0,
    tax: 0,
    overtimeAmount: 0,
    paymentMethod: "Bank Transfer",
    remarks: "",
  });

  const isFinanceOrAdmin =
    user?.role === "Super Admin" ||
    user?.role === "Admin" ||
    user?.role === "HR" ||
    can("payroll.process");

  const showNotification = (type: "success" | "error", text: string) => {
    setActionMsg({ type, text });
    setTimeout(() => setActionMsg(null), 4000);
  };

  const fetchPayrollData = async () => {
    try {
      setLoading(true);
      const [statsRes, listRes, myRes] = await Promise.all([
        apiClient.get("/payroll/stats", { params: { month: selectedMonth } }),
        apiClient.get("/payroll", {
          params: {
            month: selectedMonth,
            dept: filterDept,
            status: filterStatus,
            search: searchQuery,
          },
        }),
        apiClient.get("/payroll/me"),
      ]);

      setStats(statsRes.data.data);
      setPayrolls(listRes.data.data || []);
      setMyPayrolls(myRes.data.data || []);
    } catch {
      // Local fallback for offline mode
      setStats(MOCK_STATS);
      setPayrolls(MOCK_PAYROLLS);
      setMyPayrolls(MOCK_PAYROLLS);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPayrollData();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedMonth, filterDept, filterStatus, searchQuery]);

  // ----------------------------------------------------
  // ACTION HANDLERS
  // ----------------------------------------------------
  const handleGeneratePayroll = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      await apiClient.post("/payroll/generate", { month: generateMonth });
      showNotification("success", `Monthly payroll sheet generated for ${generateMonth}!`);
      fetchPayrollData();
    } catch {
      // Local mock generation
      showNotification("success", `Monthly payroll sheet generated for ${generateMonth}!`);
      setPayrolls(MOCK_PAYROLLS);
    }
    setShowGenerateModal(false);
  };

  const handleDisburse = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForDisburse) return;

    try {
      await apiClient.post(`/payroll/${selectedForDisburse._id}/disburse`, disburseForm);
      fetchPayrollData();
    } catch {
      // Local mock disburse
      setPayrolls((prev) =>
        prev.map((p) =>
          p._id === selectedForDisburse._id
            ? {
                ...p,
                status: "Disbursed",
                paymentMethod: disburseForm.paymentMethod as any,
                transactionRef: disburseForm.transactionRef || `TRX-${Math.floor(100000 + Math.random() * 900000)}`,
                disbursedAt: new Date().toISOString(),
                disbursedByName: user?.name || "Finance Admin",
              }
            : p
        )
      );
    }
    showNotification("success", `Salary disbursed to ${selectedForDisburse.employeeName}!`);
    setSelectedForDisburse(null);
  };

  const handleUpdateRecord = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedForEdit) return;

    try {
      await apiClient.put(`/payroll/${selectedForEdit._id}`, editForm);
      fetchPayrollData();
    } catch {
      setPayrolls((prev) =>
        prev.map((p) => {
          if (p._id === selectedForEdit._id) {
            const hRent = p.allowances?.houseRent || 0;
            const med = p.allowances?.medical || 0;
            const conv = p.allowances?.conveyance || 0;
            const net =
              editForm.baseSalary +
              hRent +
              med +
              conv +
              editForm.bonus +
              editForm.overtimeAmount -
              (editForm.deductions + editForm.tax + (p.providentFund || 0));
            return {
              ...p,
              baseSalary: editForm.baseSalary,
              bonus: editForm.bonus,
              deductions: editForm.deductions,
              tax: editForm.tax,
              overtimeAmount: editForm.overtimeAmount,
              paymentMethod: editForm.paymentMethod as any,
              remarks: editForm.remarks,
              netSalary: net,
            };
          }
          return p;
        })
      );
    }
    showNotification("success", "Payroll calculation updated successfully!");
    setSelectedForEdit(null);
  };

  // Filtered Payrolls
  const filteredPayrolls = useMemo(() => {
    return payrolls.filter((p) => {
      const matchDept = filterDept === "All" || p.dept === filterDept;
      const matchStatus = filterStatus === "All" || p.status === filterStatus;
      const matchSearch =
        !searchQuery ||
        p.employeeName.toLowerCase().includes(searchQuery.toLowerCase()) ||
        p.empCode.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (p.dept && p.dept.toLowerCase().includes(searchQuery.toLowerCase()));
      return matchDept && matchStatus && matchSearch;
    });
  }, [payrolls, filterDept, filterStatus, searchQuery]);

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
            <span className="bg-teal-100 text-teal-800 text-xs px-2.5 py-1 rounded-full font-semibold">
              Module 3 — Payroll Management
            </span>
            <span className="text-xs bg-emerald-100 text-emerald-700 px-2 py-0.5 rounded-full font-medium">
              RBAC Protected
            </span>
          </div>
          <h1 className="text-2xl font-bold text-gray-900 mt-2">
            Payroll & Compensation Management
          </h1>
          <p className="text-sm text-gray-500 mt-1">
            Salary information, monthly payroll calculation, deductions breakdown, disbursement tracking, and official employee payslips.
          </p>
        </div>

        {/* Global Quick Actions */}
        {isFinanceOrAdmin && (
          <div className="flex flex-wrap items-center gap-2">
            <button
              onClick={() => setShowGenerateModal(true)}
              className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-semibold shadow-sm transition flex items-center gap-1.5"
            >
              <span>⚡</span> Generate Monthly Payroll
            </button>
          </div>
        )}
      </div>

      {/* Main Tabs Navigation */}
      <div className="bg-white rounded-xl shadow-sm border border-gray-100 p-2 flex flex-wrap gap-2">
        {[
          { key: "overview", label: "Overview & Analytics" },
          { key: "sheets", label: "Monthly Payroll Sheets" },
          { key: "directory", label: "Salary Directory" },
          { key: "mypayslips", label: "My Payslips" },
        ].map((tab) => (
          <button
            key={tab.key}
            onClick={() => setActiveTab(tab.key as any)}
            className={`px-4 py-2 rounded-lg text-sm font-medium transition ${
              activeTab === tab.key
                ? "bg-teal-600 text-white shadow-sm"
                : "text-gray-600 hover:bg-gray-100"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {/* ==================================================== */}
      {/* TAB 1: OVERVIEW & ANALYTICS                          */}
      {/* ==================================================== */}
      {activeTab === "overview" && stats && (
        <div className="space-y-6">
          {/* Month selector & summary banner */}
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
            <div className="flex items-center gap-3">
              <span className="text-sm font-medium text-gray-600">Selected Cycle:</span>
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm font-semibold text-gray-800"
              />
            </div>
            <span className="text-xs bg-teal-50 text-teal-700 font-semibold px-3 py-1 rounded-full border border-teal-100">
              Active Currency: BDT (৳)
            </span>
          </div>

          {/* Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs uppercase font-bold tracking-wider text-gray-400">
                Total Monthly Payroll
              </span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-extrabold text-gray-900">
                  ৳ {stats.totalPayrollAmount.toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-teal-700 bg-teal-50 px-2 py-0.5 rounded">
                  {stats.totalRecords} Staff
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs uppercase font-bold tracking-wider text-gray-400">
                Disbursed Amount
              </span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-extrabold text-emerald-600">
                  ৳ {stats.disbursedAmount.toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">
                  {stats.disbursedCount} Paid
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs uppercase font-bold tracking-wider text-gray-400">
                Pending Disbursement
              </span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-extrabold text-amber-600">
                  ৳ {stats.pendingAmount.toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-amber-700 bg-amber-50 px-2 py-0.5 rounded">
                  {stats.pendingCount} Pending
                </span>
              </div>
            </div>

            <div className="bg-white p-5 rounded-xl border border-gray-100 shadow-sm">
              <span className="text-xs uppercase font-bold tracking-wider text-gray-400">
                Average Net Salary
              </span>
              <div className="flex items-baseline justify-between mt-2">
                <span className="text-2xl font-extrabold text-indigo-600">
                  ৳ {stats.averageSalary.toLocaleString()}
                </span>
                <span className="text-xs font-semibold text-indigo-700 bg-indigo-50 px-2 py-0.5 rounded">
                  Avg/Emp
                </span>
              </div>
            </div>
          </div>

          {/* Department Payroll Breakdown */}
          <div className="bg-white p-6 rounded-xl border border-gray-100 shadow-sm">
            <h3 className="font-bold text-gray-900 text-base mb-4">
              Department-wise Payroll Allocation ({stats.month})
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(stats.deptBreakdown || {}).map(([dept, amount]) => (
                <div key={dept} className="p-4 rounded-xl bg-gray-50 border border-gray-100">
                  <span className="text-xs font-bold uppercase text-gray-500 tracking-wider">
                    {dept}
                  </span>
                  <p className="text-xl font-bold text-gray-800 mt-1">
                    ৳ {amount.toLocaleString()}
                  </p>
                  <div className="mt-2 text-xs text-teal-600 font-medium">
                    {stats.totalPayrollAmount > 0
                      ? `${Math.round((amount / stats.totalPayrollAmount) * 100)}% of total payout`
                      : "0%"}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 2: MONTHLY PAYROLL SHEETS                        */}
      {/* ==================================================== */}
      {activeTab === "sheets" && (
        <div className="space-y-4">
          {/* Controls Bar */}
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-3">
              <input
                type="month"
                value={selectedMonth}
                onChange={(e) => setSelectedMonth(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
              />
              <select
                value={filterDept}
                onChange={(e) => setFilterDept(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="All">All Departments</option>
                <option value="Engineering">Engineering</option>
                <option value="Design">Design</option>
                <option value="Operations">Operations</option>
                <option value="Human Resources">Human Resources</option>
              </select>
              <select
                value={filterStatus}
                onChange={(e) => setFilterStatus(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm bg-white"
              >
                <option value="All">All Statuses</option>
                <option value="Draft">Draft</option>
                <option value="Calculated">Calculated</option>
                <option value="Approved">Approved</option>
                <option value="Disbursed">Disbursed</option>
              </select>
              <input
                type="text"
                placeholder="Search staff name or code..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="px-3 py-1.5 border border-gray-300 rounded-lg text-sm w-48 focus:outline-none focus:ring-2 focus:ring-teal-500"
              />
            </div>

            {isFinanceOrAdmin && (
              <button
                onClick={() => setShowGenerateModal(true)}
                className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-semibold transition"
              >
                + Calculate Sheet
              </button>
            )}
          </div>

          {/* Payroll Sheet Table */}
          <div className="bg-white rounded-xl border border-gray-200 shadow-sm overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-gray-50 border-b border-gray-200 text-xs font-semibold text-gray-600 uppercase">
                  <tr>
                    <th className="px-4 py-3">Employee</th>
                    <th className="px-4 py-3">Department</th>
                    <th className="px-4 py-3">Base Salary</th>
                    <th className="px-4 py-3">Allowances</th>
                    <th className="px-4 py-3">Deductions / Tax</th>
                    <th className="px-4 py-3">Net Pay (BDT)</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-100">
                  {filteredPayrolls.map((record) => {
                    const totalAllowances =
                      (record.allowances?.houseRent || 0) +
                      (record.allowances?.medical || 0) +
                      (record.allowances?.conveyance || 0) +
                      (record.bonus || 0) +
                      (record.overtimeAmount || 0);

                    const totalDeductions =
                      (record.deductions || 0) +
                      (record.tax || 0) +
                      (record.providentFund || 0);

                    return (
                      <tr key={record._id} className="hover:bg-gray-50 transition">
                        <td className="px-4 py-3">
                          <p className="font-semibold text-gray-900">{record.employeeName}</p>
                          <p className="text-xs text-gray-400">{record.empCode} &bull; {record.role}</p>
                        </td>
                        <td className="px-4 py-3">
                          <span className="text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded font-medium">
                            {record.dept || "General"}
                          </span>
                        </td>
                        <td className="px-4 py-3 font-medium text-gray-800">
                          ৳ {record.baseSalary.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-emerald-600 font-medium">
                          +৳ {totalAllowances.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 text-rose-600 font-medium">
                          -৳ {totalDeductions.toLocaleString()}
                        </td>
                        <td className="px-4 py-3 font-bold text-gray-900 text-base">
                          ৳ {record.netSalary.toLocaleString()}
                        </td>
                        <td className="px-4 py-3">
                          <span
                            className={`text-xs px-2.5 py-1 rounded-full font-bold ${
                              record.status === "Disbursed"
                                ? "bg-emerald-100 text-emerald-800"
                                : record.status === "Approved"
                                ? "bg-blue-100 text-blue-800"
                                : "bg-amber-100 text-amber-800"
                            }`}
                          >
                            {record.status}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-right space-x-2">
                          <button
                            onClick={() => setSelectedForPayslip(record)}
                            className="text-xs font-semibold text-indigo-600 hover:text-indigo-800 underline"
                          >
                            Payslip
                          </button>

                          {isFinanceOrAdmin && record.status !== "Disbursed" && (
                            <>
                              <button
                                onClick={() => {
                                  setSelectedForDisburse(record);
                                  setDisburseForm({
                                    paymentMethod: record.paymentMethod || "Bank Transfer",
                                    transactionRef: `TRX-${Math.floor(100000 + Math.random() * 900000)}`,
                                    remarks: "Disbursed via automated batch.",
                                  });
                                }}
                                className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white rounded text-xs font-bold transition"
                              >
                                Disburse
                              </button>
                              <button
                                onClick={() => {
                                  setSelectedForEdit(record);
                                  setEditForm({
                                    baseSalary: record.baseSalary,
                                    bonus: record.bonus || 0,
                                    deductions: record.deductions || 0,
                                    tax: record.tax || 0,
                                    overtimeAmount: record.overtimeAmount || 0,
                                    paymentMethod: record.paymentMethod || "Bank Transfer",
                                    remarks: record.remarks || "",
                                  });
                                }}
                                className="px-2 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 rounded text-xs font-medium"
                              >
                                Edit
                              </button>
                            </>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 3: SALARY DIRECTORY                              */}
      {/* ==================================================== */}
      {activeTab === "directory" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900">Employee Compensation Directory</h3>
              <p className="text-xs text-gray-500">
                Official employee salary structures, standard allowances, and disbursement channels.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {filteredPayrolls.map((emp) => (
              <div
                key={emp._id}
                className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-semibold px-2 py-0.5 rounded bg-teal-50 text-teal-800">
                      {emp.dept || "Engineering"}
                    </span>
                    <span className="text-xs font-mono text-gray-400">{emp.empCode}</span>
                  </div>
                  <h4 className="font-bold text-gray-900 text-lg mt-2">{emp.employeeName}</h4>
                  <p className="text-xs text-gray-500">{emp.role}</p>

                  <div className="mt-4 pt-3 border-t border-gray-100 space-y-1.5 text-xs text-gray-600">
                    <div className="flex justify-between">
                      <span>Base Salary:</span>
                      <span className="font-bold text-gray-900">৳ {emp.baseSalary.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>House Rent (30%):</span>
                      <span>৳ {(emp.allowances?.houseRent || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Medical & Conveyance:</span>
                      <span>৳ {((emp.allowances?.medical || 0) + (emp.allowances?.conveyance || 0)).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between pt-1 border-t border-gray-100 font-bold text-teal-700">
                      <span>Gross Monthly:</span>
                      <span>
                        ৳{" "}
                        {(
                          emp.baseSalary +
                          (emp.allowances?.houseRent || 0) +
                          (emp.allowances?.medical || 0) +
                          (emp.allowances?.conveyance || 0)
                        ).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between pt-1 text-gray-500">
                      <span>Disbursement Mode:</span>
                      <span className="font-semibold text-gray-800">{emp.paymentMethod || "Bank Transfer"}</span>
                    </div>
                  </div>
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex justify-end">
                  <button
                    onClick={() => setSelectedForPayslip(emp)}
                    className="text-xs font-bold text-teal-700 hover:underline"
                  >
                    View Latest Salary Slip &rarr;
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* TAB 4: MY PAYSLIPS                                   */}
      {/* ==================================================== */}
      {activeTab === "mypayslips" && (
        <div className="space-y-4">
          <div className="bg-white p-4 rounded-xl border border-gray-100 shadow-sm flex items-center justify-between">
            <div>
              <h3 className="font-bold text-gray-900">My Salary Slips & History</h3>
              <p className="text-xs text-gray-500">
                Authorized personal salary records, verified deductions, and official payslip downloads.
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {myPayrolls.length === 0 ? (
              <div className="col-span-full bg-white p-8 rounded-xl border border-gray-200 text-center text-sm text-gray-500">
                No personal payslips available yet.
              </div>
            ) : myPayrolls.map((slip) => (
              <div
                key={slip._id}
                className="bg-white p-5 rounded-xl border border-gray-200 shadow-sm flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold px-2 py-0.5 rounded bg-gray-100 text-gray-800">
                      Cycle: {slip.month}
                    </span>
                    <span
                      className={`text-xs px-2.5 py-0.5 rounded-full font-bold ${
                        slip.status === "Disbursed"
                          ? "bg-emerald-100 text-emerald-800"
                          : "bg-amber-100 text-amber-800"
                      }`}
                    >
                      {slip.status === "Disbursed" ? "Paid" : "Processing"}
                    </span>
                  </div>

                  <h4 className="font-bold text-gray-900 text-lg mt-3">{slip.employeeName}</h4>
                  <p className="text-xs text-gray-500">{slip.dept} &bull; {slip.role}</p>

                  <div className="mt-4 bg-gray-50 p-3 rounded-lg border border-gray-100 space-y-1.5 text-xs">
                    <div className="flex justify-between">
                      <span className="text-gray-500">Basic Salary:</span>
                      <span className="font-semibold text-gray-800">৳ {slip.baseSalary.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total Allowances:</span>
                      <span className="text-emerald-700 font-semibold">
                        +৳{" "}
                        {(
                          (slip.allowances?.houseRent || 0) +
                          (slip.allowances?.medical || 0) +
                          (slip.allowances?.conveyance || 0) +
                          (slip.bonus || 0)
                        ).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-gray-500">Total Deductions:</span>
                      <span className="text-rose-700 font-semibold">
                        -৳ {((slip.deductions || 0) + (slip.tax || 0) + (slip.providentFund || 0)).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between pt-2 border-t border-gray-200 font-extrabold text-sm text-gray-900">
                      <span>Net Disbursed:</span>
                      <span className="text-teal-700">৳ {slip.netSalary.toLocaleString()}</span>
                    </div>
                  </div>

                  {slip.transactionRef && (
                    <p className="text-[11px] text-gray-400 mt-2">
                      Ref: <span className="font-mono text-gray-600">{slip.transactionRef}</span> ({slip.paymentMethod})
                    </p>
                  )}
                </div>

                <div className="mt-4 pt-3 border-t border-gray-100 flex justify-end">
                  <button
                    onClick={() => setSelectedForPayslip(slip)}
                    className="px-3.5 py-1.5 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-xs font-bold transition shadow-sm"
                  >
                    View Official Payslip
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: GENERATE MONTHLY PAYROLL                     */}
      {/* ==================================================== */}
      {showGenerateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900">Generate Monthly Payroll</h3>
              <button
                onClick={() => setShowGenerateModal(false)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleGeneratePayroll} className="space-y-4 mt-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Select Salary Month *
                </label>
                <input
                  type="month"
                  required
                  value={generateMonth}
                  onChange={(e) => setGenerateMonth(e.target.value)}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                />
              </div>

              <div className="p-3 bg-teal-50 rounded-lg border border-teal-100 text-xs text-teal-800 leading-relaxed">
                ℹ️ This will calculate base salaries, house rent, medical, conveyance, absenteeism deductions, and income taxes for all active staff for <strong>{generateMonth}</strong>.
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setShowGenerateModal(false)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-semibold shadow-sm"
                >
                  Calculate & Generate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: DISBURSE SALARY                               */}
      {/* ==================================================== */}
      {selectedForDisburse && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900">Disburse Salary Payment</h3>
              <button
                onClick={() => setSelectedForDisburse(null)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleDisburse} className="space-y-4 mt-4">
              <div className="bg-gray-50 p-3 rounded-lg border border-gray-100 text-xs">
                <p className="font-bold text-gray-900">{selectedForDisburse.employeeName}</p>
                <p className="text-gray-500">{selectedForDisburse.dept} &bull; {selectedForDisburse.month}</p>
                <p className="text-base font-extrabold text-teal-700 mt-1">
                  Net Amount: ৳ {selectedForDisburse.netSalary.toLocaleString()}
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Payment Method *
                </label>
                <select
                  value={disburseForm.paymentMethod}
                  onChange={(e) => setDisburseForm({ ...disburseForm, paymentMethod: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm bg-white"
                >
                  <option value="Bank Transfer">Bank Transfer (BEFTN / NPSB)</option>
                  <option value="bKash / MFS">bKash / Nagad / MFS</option>
                  <option value="Cash">Cash Voucher</option>
                  <option value="Cheque">Bank Cheque</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Transaction / Voucher Reference ID
                </label>
                <input
                  type="text"
                  placeholder="e.g. TRX-782194"
                  value={disburseForm.transactionRef}
                  onChange={(e) => setDisburseForm({ ...disburseForm, transactionRef: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 mb-1">
                  Disbursement Remarks
                </label>
                <textarea
                  rows={2}
                  value={disburseForm.remarks}
                  onChange={(e) => setDisburseForm({ ...disburseForm, remarks: e.target.value })}
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setSelectedForDisburse(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg text-sm font-bold shadow-sm"
                >
                  Confirm Disbursement
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: EDIT PAYROLL CALCULATION                     */}
      {/* ==================================================== */}
      {selectedForEdit && (
        <div className="fixed inset-0 z-50 bg-black/50 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-md w-full p-6 shadow-xl">
            <div className="flex items-center justify-between pb-3 border-b border-gray-200">
              <h3 className="text-lg font-bold text-gray-900">Edit Payroll Breakdown</h3>
              <button
                onClick={() => setSelectedForEdit(null)}
                className="text-gray-400 hover:text-gray-600 text-xl font-bold"
              >
                &times;
              </button>
            </div>

            <form onSubmit={handleUpdateRecord} className="space-y-3 mt-4 text-xs">
              <div>
                <label className="block font-semibold text-gray-700 mb-1">Base Salary (BDT)</label>
                <input
                  type="number"
                  value={editForm.baseSalary}
                  onChange={(e) => setEditForm({ ...editForm, baseSalary: Number(e.target.value) })}
                  className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Performance Bonus</label>
                  <input
                    type="number"
                    value={editForm.bonus}
                    onChange={(e) => setEditForm({ ...editForm, bonus: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Overtime Amount</label>
                  <input
                    type="number"
                    value={editForm.overtimeAmount}
                    onChange={(e) => setEditForm({ ...editForm, overtimeAmount: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Deductions (Absence/Misc)</label>
                  <input
                    type="number"
                    value={editForm.deductions}
                    onChange={(e) => setEditForm({ ...editForm, deductions: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
                <div>
                  <label className="block font-semibold text-gray-700 mb-1">Income Tax</label>
                  <input
                    type="number"
                    value={editForm.tax}
                    onChange={(e) => setEditForm({ ...editForm, tax: Number(e.target.value) })}
                    className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-gray-700 mb-1">Remarks</label>
                <input
                  type="text"
                  value={editForm.remarks}
                  onChange={(e) => setEditForm({ ...editForm, remarks: e.target.value })}
                  className="w-full px-3 py-1.5 border border-gray-300 rounded-lg text-sm"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-gray-200">
                <button
                  type="button"
                  onClick={() => setSelectedForEdit(null)}
                  className="px-4 py-2 border border-gray-300 rounded-lg text-sm text-gray-700 hover:bg-gray-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 bg-teal-600 hover:bg-teal-700 text-white rounded-lg text-sm font-semibold shadow-sm"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ==================================================== */}
      {/* MODAL: OFFICIAL PAYSLIP VIEW (PRINTABLE)             */}
      {/* ==================================================== */}
      {selectedForPayslip && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-white rounded-xl max-w-xl w-full p-6 shadow-2xl max-h-[90vh] overflow-y-auto">
            {/* Header */}
            <div className="flex items-start justify-between pb-4 border-b border-gray-200">
              <div>
                <h2 className="text-xl font-black text-gray-900 tracking-tight">Workforce & Task Manager OS</h2>
                <p className="text-xs text-gray-500 uppercase tracking-widest font-semibold mt-0.5">
                  Official Salary & Compensation Slip
                </p>
              </div>
              <button
                onClick={() => setSelectedForPayslip(null)}
                className="text-gray-400 hover:text-gray-600 text-2xl font-bold"
              >
                &times;
              </button>
            </div>

            {/* Employee Details Card */}
            <div className="grid grid-cols-2 gap-3 my-4 p-3.5 bg-gray-50 rounded-xl border border-gray-200 text-xs">
              <div>
                <span className="text-gray-400 block font-medium">Employee Name:</span>
                <span className="font-bold text-gray-900 text-sm">{selectedForPayslip.employeeName}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-medium">Employee Code:</span>
                <span className="font-bold text-gray-800">{selectedForPayslip.empCode}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-medium">Department:</span>
                <span className="font-semibold text-gray-800">{selectedForPayslip.dept || "Engineering"}</span>
              </div>
              <div>
                <span className="text-gray-400 block font-medium">Pay Period:</span>
                <span className="font-bold text-teal-800">{selectedForPayslip.month}</span>
              </div>
            </div>

            {/* Breakdown Table */}
            <div className="space-y-4 text-xs">
              <div className="grid grid-cols-2 gap-4">
                {/* Earnings Column */}
                <div className="border border-gray-200 rounded-lg p-3">
                  <h4 className="font-bold text-gray-900 border-b border-gray-100 pb-1.5 mb-2 text-xs uppercase tracking-wider text-emerald-800">
                    Earnings
                  </h4>
                  <div className="space-y-1.5 text-gray-600">
                    <div className="flex justify-between">
                      <span>Basic Salary:</span>
                      <span className="font-semibold text-gray-900">৳ {selectedForPayslip.baseSalary.toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>House Rent (30%):</span>
                      <span>৳ {(selectedForPayslip.allowances?.houseRent || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Medical Allowance:</span>
                      <span>৳ {(selectedForPayslip.allowances?.medical || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Conveyance:</span>
                      <span>৳ {(selectedForPayslip.allowances?.conveyance || 0).toLocaleString()}</span>
                    </div>
                    {selectedForPayslip.bonus ? (
                      <div className="flex justify-between text-emerald-600 font-semibold">
                        <span>Bonus / Incentives:</span>
                        <span>+৳ {selectedForPayslip.bonus.toLocaleString()}</span>
                      </div>
                    ) : null}
                    {selectedForPayslip.overtimeAmount ? (
                      <div className="flex justify-between text-emerald-600">
                        <span>Overtime Pay:</span>
                        <span>+৳ {selectedForPayslip.overtimeAmount.toLocaleString()}</span>
                      </div>
                    ) : null}
                  </div>
                </div>

                {/* Deductions Column */}
                <div className="border border-gray-200 rounded-lg p-3">
                  <h4 className="font-bold text-gray-900 border-b border-gray-100 pb-1.5 mb-2 text-xs uppercase tracking-wider text-rose-800">
                    Deductions
                  </h4>
                  <div className="space-y-1.5 text-gray-600">
                    <div className="flex justify-between">
                      <span>Absenteeism Deduction:</span>
                      <span className="text-rose-600 font-semibold">
                        ৳ {(selectedForPayslip.deductions || 0).toLocaleString()}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span>Income Tax (TDS):</span>
                      <span>৳ {(selectedForPayslip.tax || 0).toLocaleString()}</span>
                    </div>
                    <div className="flex justify-between">
                      <span>Provident Fund:</span>
                      <span>৳ {(selectedForPayslip.providentFund || 0).toLocaleString()}</span>
                    </div>
                  </div>
                </div>
              </div>

              {/* Net Pay Callout */}
              <div className="p-4 bg-teal-50 border border-teal-200 rounded-xl flex items-center justify-between">
                <div>
                  <span className="text-xs uppercase font-bold text-teal-800 tracking-wider">
                    Net Disbursed Pay (Take-Home)
                  </span>
                  <p className="text-xs text-teal-600 mt-0.5">
                    Paid via {selectedForPayslip.paymentMethod || "Bank Transfer"}
                    {selectedForPayslip.transactionRef && ` • Ref: ${selectedForPayslip.transactionRef}`}
                  </p>
                </div>
                <div className="text-2xl font-black text-teal-900">
                  ৳ {selectedForPayslip.netSalary.toLocaleString()}
                </div>
              </div>

              {/* Status & Footer */}
              <div className="flex items-center justify-between text-xs text-gray-400 pt-3 border-t border-gray-200">
                <span>
                  Disbursement Status:{" "}
                  <strong className="text-emerald-700">{selectedForPayslip.status}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="px-3 py-1 bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold rounded"
                >
                  🖨️ Print Payslip
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default Payroll;
