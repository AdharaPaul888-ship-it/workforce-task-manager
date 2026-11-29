import React, { useState, useEffect, useCallback } from "react";
import { useAuth } from "../context/AppContext";
import { apiClient } from "../services/apiClient";
import {
  BarChart3, TrendingUp, Users, CheckSquare, Clock, DollarSign,
  Calendar, Award, Download, Filter, RefreshCw, AlertCircle,
  ArrowUpRight, ArrowDownRight, Minus, FileText, PieChart,
  Activity
} from "lucide-react";

// ─── Types ───────────────────────────────────────────────────────────────────
interface OverviewData {
  workforce: { totalEmployees: number };
  tasks: { total: number; completed: number; pending: number; overdue: number };
  leave: { total: number; approved: number; pending: number };
  payroll: { total: number; totalPaid: number; pending: number };
  performance: { totalReviews: number; avgScore: number };
}

// ─── Mini Bar Chart (SVG, no deps) ──────────────────────────────────────────
function BarChart({ data, color = "#6366f1", height = 120 }: {
  data: { label: string; value: number }[];
  color?: string;
  height?: number;
}) {
  if (!data.length) return <p className="text-gray-400 text-sm text-center py-6">No data</p>;
  const max = Math.max(...data.map((d) => d.value), 1);
  const barW = Math.max(20, Math.min(60, Math.floor(500 / data.length) - 8));
  const svgW = data.length * (barW + 8) + 20;

  return (
    <div className="overflow-x-auto">
      <svg width={svgW} height={height + 32} className="min-w-full">
        {data.map((d, i) => {
          const bh = Math.max(4, Math.round((d.value / max) * height));
          const x = 10 + i * (barW + 8);
          const y = height - bh;
          return (
            <g key={i}>
              <rect x={x} y={y} width={barW} height={bh} fill={color} rx={3} opacity={0.85} />
              <text x={x + barW / 2} y={height + 14} textAnchor="middle" fontSize={10} fill="#6b7280">
                {d.label.length > 7 ? d.label.slice(0, 7) + "…" : d.label}
              </text>
              <text x={x + barW / 2} y={y - 4} textAnchor="middle" fontSize={10} fill="#374151" fontWeight="600">
                {d.value}
              </text>
            </g>
          );
        })}
      </svg>
    </div>
  );
}

// ─── Donut Chart ─────────────────────────────────────────────────────────────
function DonutChart({ slices, size = 120 }: {
  slices: { label: string; value: number; color: string }[];
  size?: number;
}) {
  const total = slices.reduce((s, d) => s + d.value, 0);
  if (!total) return <p className="text-gray-400 text-sm text-center py-6">No data</p>;
  const r = size / 2 - 12;
  const cx = size / 2;
  const cy = size / 2;
  let cumAngle = -Math.PI / 2;

  const paths = slices.map((s) => {
    const angle = (s.value / total) * 2 * Math.PI;
    const x1 = cx + r * Math.cos(cumAngle);
    const y1 = cy + r * Math.sin(cumAngle);
    cumAngle += angle;
    const x2 = cx + r * Math.cos(cumAngle);
    const y2 = cy + r * Math.sin(cumAngle);
    const large = angle > Math.PI ? 1 : 0;
    const path = `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`;
    return { path, color: s.color, label: s.label, value: s.value };
  });

  return (
    <div className="flex items-center gap-4 flex-wrap">
      <svg width={size} height={size}>
        {paths.map((p, i) => (
          <path key={i} d={p.path} fill={p.color} opacity={0.85} stroke="white" strokeWidth={2} />
        ))}
        <circle cx={cx} cy={cy} r={r * 0.55} fill="white" />
        <text x={cx} y={cy + 4} textAnchor="middle" fontSize={13} fontWeight="bold" fill="#1f2937">{total}</text>
      </svg>
      <div className="flex flex-col gap-1">
        {slices.map((s, i) => (
          <div key={i} className="flex items-center gap-2 text-sm">
            <span className="w-3 h-3 rounded-full flex-shrink-0" style={{ background: s.color }} />
            <span className="text-gray-600">{s.label}</span>
            <span className="font-semibold text-gray-800 ml-auto pl-2">{s.value}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ─── Stat Card ───────────────────────────────────────────────────────────────
function StatCard({ label, value, sub, icon: Icon, color, trend }: {
  label: string; value: string | number; sub?: string;
  icon: any; color: string; trend?: "up" | "down" | "flat";
}) {
  return (
    <div className={`bg-white rounded-xl p-5 border-l-4 shadow-sm ${color}`}>
      <div className="flex justify-between items-start">
        <div>
          <p className="text-xs text-gray-500 uppercase tracking-wide font-medium">{label}</p>
          <p className="text-2xl font-bold text-gray-800 mt-1">{value}</p>
          {sub && <p className="text-xs text-gray-500 mt-1">{sub}</p>}
        </div>
        <div className={`p-2 rounded-lg bg-opacity-10 ${color.replace("border-", "bg-")}`}>
          <Icon size={22} className="text-gray-600" />
        </div>
      </div>
      {trend && (
        <div className="mt-2 flex items-center gap-1 text-xs">
          {trend === "up" ? <ArrowUpRight size={14} className="text-green-500" /> :
           trend === "down" ? <ArrowDownRight size={14} className="text-red-500" /> :
           <Minus size={14} className="text-gray-400" />}
          <span className={trend === "up" ? "text-green-600" : trend === "down" ? "text-red-500" : "text-gray-500"}>
            {trend === "up" ? "On track" : trend === "down" ? "Needs attention" : "Stable"}
          </span>
        </div>
      )}
    </div>
  );
}

// ─── Export CSV ──────────────────────────────────────────────────────────────
function exportCSV(data: any[], filename: string) {
  if (!data.length) return;
  const keys = Object.keys(data[0]);
  const rows = [keys.join(","), ...data.map((r) => keys.map((k) => JSON.stringify(r[k] ?? "")).join(","))];
  const blob = new Blob([rows.join("\n")], { type: "text/csv" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

// ─── TABS ────────────────────────────────────────────────────────────────────
const TABS = [
  { id: "overview", label: "Overview", icon: PieChart },
  { id: "attendance", label: "Attendance", icon: Users },
  { id: "tasks", label: "Tasks", icon: CheckSquare },
  { id: "time", label: "Time Tracking", icon: Clock },
  { id: "payroll", label: "Payroll", icon: DollarSign },
  { id: "leave", label: "Leave", icon: Calendar },
  { id: "performance", label: "Performance", icon: Award },
] as const;
type TabId = typeof TABS[number]["id"];

// ─── MAIN COMPONENT ──────────────────────────────────────────────────────────
export default function Reports() {
  const { user, can } = useAuth();
  const [activeTab, setActiveTab] = useState<TabId>("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Shared filters
  const [from, setFrom] = useState(() => {
    const d = new Date(); d.setMonth(d.getMonth() - 2); return d.toISOString().slice(0, 10);
  });
  const [to, setTo] = useState(() => new Date().toISOString().slice(0, 10));

  // Report data
  const [overview, setOverview] = useState<OverviewData | null>(null);
  const [attendanceData, setAttendanceData] = useState<any>(null);
  const [taskData, setTaskData] = useState<any>(null);
  const [timeData, setTimeData] = useState<any>(null);
  const [payrollData, setPayrollData] = useState<any>(null);
  const [leaveData, setLeaveData] = useState<any>(null);
  const [perfData, setPerfData] = useState<any>(null);

  // ─── Permission check ───────────────────────────────────────────────────
  const isAdmin = ["Super Admin", "Admin", "HR", "Manager"].includes(user?.role || "");

  // ─── Fetch helpers ──────────────────────────────────────────────────────
  const fetch_ = useCallback(async (endpoint: string, params: Record<string, string> = {}) => {
    const q = new URLSearchParams({ from, to, ...params }).toString();
    const res = await apiClient.get(`/analytics/${endpoint}?${q}`);
    return res.data.data;
  }, [from, to]);

  const loadTab = useCallback(async (tab: TabId) => {
    setLoading(true); setError("");
    try {
      switch (tab) {
        case "overview":  setOverview(await fetch_("overview")); break;
        case "attendance": setAttendanceData(await fetch_("attendance")); break;
        case "tasks": setTaskData(await fetch_("tasks")); break;
        case "time": setTimeData(await fetch_("time")); break;
        case "payroll": setPayrollData(await fetch_("payroll")); break;
        case "leave": setLeaveData(await fetch_("leave")); break;
        case "performance": setPerfData(await fetch_("performance")); break;
      }
    } catch (e: any) {
      setError(e?.response?.data?.message || "Failed to load report");
    } finally {
      setLoading(false);
    }
  }, [fetch_]);

  useEffect(() => { loadTab(activeTab); }, [activeTab, loadTab]);

  // ─── Render helpers ─────────────────────────────────────────────────────
  const Spinner = () => (
    <div className="flex items-center justify-center py-20">
      <RefreshCw size={28} className="animate-spin text-indigo-500" />
      <span className="ml-3 text-gray-500">Loading report…</span>
    </div>
  );

  const tableClass = "w-full text-sm text-left";
  const thClass = "px-3 py-2 bg-gray-50 font-semibold text-gray-600 border-b text-xs uppercase";
  const tdClass = "px-3 py-2 border-b text-gray-700";

  // ─── Overview Tab ───────────────────────────────────────────────────────
  const renderOverview = () => {
    if (!overview) return <Spinner />;
    const { workforce, tasks, leave, payroll, performance } = overview;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-5 gap-4">
          <StatCard label="Total Employees" value={workforce.totalEmployees} icon={Users} color="border-blue-500" trend="flat" />
          <StatCard label="Tasks Completed" value={tasks.completed} sub={`of ${tasks.total} total`} icon={CheckSquare} color="border-green-500" trend="up" />
          <StatCard label="Overdue Tasks" value={tasks.overdue} icon={AlertCircle} color="border-red-500" trend={tasks.overdue > 0 ? "down" : "flat"} />
          <StatCard label="Leave Pending" value={leave.pending} icon={Calendar} color="border-yellow-500" trend="flat" />
          <StatCard label="Avg Perf Score" value={`${performance.avgScore}/5`} icon={Award} color="border-purple-500" trend={performance.avgScore >= 3.5 ? "up" : "down"} />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {/* Task Status */}
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2"><CheckSquare size={16} /> Task Distribution</h3>
            <DonutChart slices={[
              { label: "Completed", value: tasks.completed, color: "#22c55e" },
              { label: "Pending", value: tasks.pending, color: "#f59e0b" },
              { label: "Overdue", value: tasks.overdue, color: "#ef4444" },
            ]} />
          </div>

          {/* Leave Status */}
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4 flex items-center gap-2"><Calendar size={16} /> Leave Status</h3>
            <DonutChart slices={[
              { label: "Approved", value: leave.approved, color: "#6366f1" },
              { label: "Pending", value: leave.pending, color: "#f59e0b" },
              { label: "Others", value: leave.total - leave.approved - leave.pending, color: "#d1d5db" },
            ]} />
          </div>
        </div>

        {/* Payroll summary */}
        {isAdmin && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-3 flex items-center gap-2"><DollarSign size={16} /> Payroll Overview</h3>
            <div className="grid grid-cols-3 gap-4 text-center">
              <div className="bg-green-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide">Total Paid</p>
                <p className="text-xl font-bold text-green-700 mt-1">৳{payroll.totalPaid.toLocaleString()}</p>
              </div>
              <div className="bg-yellow-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide">Pending</p>
                <p className="text-xl font-bold text-yellow-700 mt-1">{payroll.pending} records</p>
              </div>
              <div className="bg-indigo-50 rounded-lg p-4">
                <p className="text-xs text-gray-500 uppercase tracking-wide">Total Records</p>
                <p className="text-xl font-bold text-indigo-700 mt-1">{payroll.total}</p>
              </div>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ─── Attendance Tab ─────────────────────────────────────────────────────
  const renderAttendance = () => {
    if (!attendanceData) return <Spinner />;
    const { summary, monthlyBreakdown, records } = attendanceData;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
          <StatCard label="Total Records" value={summary.total} icon={Activity} color="border-blue-500" />
          <StatCard label="Present" value={summary.present} icon={Users} color="border-green-500" />
          <StatCard label="Absent" value={summary.absent} icon={AlertCircle} color="border-red-500" />
          <StatCard label="Late" value={summary.late} icon={Clock} color="border-yellow-500" />
          <StatCard label="Attendance Rate" value={`${summary.attendanceRate}%`} icon={TrendingUp} color="border-indigo-500" trend={summary.attendanceRate >= 85 ? "up" : "down"} />
        </div>

        {monthlyBreakdown?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">Monthly Breakdown</h3>
            <BarChart
              data={monthlyBreakdown.map((m: any) => ({ label: m.month, value: m.present }))}
              color="#22c55e"
            />
            <div className="flex gap-4 mt-2 text-xs text-gray-500">
              <span className="flex items-center gap-1"><span className="w-3 h-3 rounded bg-green-500 inline-block" /> Present</span>
            </div>
          </div>
        )}

        {records?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-800">Records ({records.length})</h3>
              <button onClick={() => exportCSV(records.map((r: any) => ({ Name: r.user?.name, Date: r.date?.slice(0,10), Status: r.status, CheckIn: r.checkIn, CheckOut: r.checkOut })), "attendance_report.csv")}
                className="flex items-center gap-1 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
                <Download size={13} /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className={tableClass}>
                <thead><tr>
                  <th className={thClass}>Employee</th>
                  <th className={thClass}>Date</th>
                  <th className={thClass}>Status</th>
                  <th className={thClass}>Check In</th>
                  <th className={thClass}>Check Out</th>
                </tr></thead>
                <tbody>
                  {records.slice(0, 50).map((r: any, i: number) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className={tdClass}>{r.user?.name || "—"}</td>
                      <td className={tdClass}>{r.date?.slice(0,10) || "—"}</td>
                      <td className={tdClass}>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          r.status === "Present" ? "bg-green-100 text-green-700" :
                          r.status === "Absent" ? "bg-red-100 text-red-700" :
                          r.status === "Late" ? "bg-yellow-100 text-yellow-700" : "bg-gray-100 text-gray-600"
                        }`}>{r.status}</span>
                      </td>
                      <td className={tdClass}>{r.checkIn || "—"}</td>
                      <td className={tdClass}>{r.checkOut || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ─── Tasks Tab ───────────────────────────────────────────────────────────
  const renderTasks = () => {
    if (!taskData) return <Spinner />;
    const { summary, byPriority, byUser, tasks } = taskData;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Total Tasks" value={summary.total} icon={CheckSquare} color="border-blue-500" />
          <StatCard label="Approved" value={summary.approved} icon={TrendingUp} color="border-green-500" trend="up" />
          <StatCard label="Submitted" value={summary.submitted} icon={FileText} color="border-yellow-500" />
          <StatCard label="Overdue" value={summary.overdue} icon={AlertCircle} color="border-red-500" trend={summary.overdue > 0 ? "down" : "flat"} />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">By Status</h3>
            <DonutChart slices={[
              { label: "Approved", value: summary.approved, color: "#22c55e" },
              { label: "Submitted", value: summary.submitted, color: "#f59e0b" },
              { label: "Draft", value: summary.draft, color: "#6b7280" },
              { label: "Rejected", value: summary.rejected, color: "#ef4444" },
              { label: "In Progress", value: summary.inProgress, color: "#6366f1" },
            ].filter(s => s.value > 0)} />
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">By Priority</h3>
            <BarChart data={[
              { label: "Critical", value: byPriority?.Critical || 0 },
              { label: "High", value: byPriority?.High || 0 },
              { label: "Medium", value: byPriority?.Medium || 0 },
              { label: "Low", value: byPriority?.Low || 0 },
            ]} color="#6366f1" />
          </div>
        </div>

        {byUser?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-800">Per Employee</h3>
              <button onClick={() => exportCSV(byUser, "task_report.csv")}
                className="flex items-center gap-1 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
                <Download size={13} /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto">
              <table className={tableClass}>
                <thead><tr>
                  <th className={thClass}>Employee</th>
                  <th className={thClass}>Total</th>
                  <th className={thClass}>Approved</th>
                  <th className={thClass}>Submitted</th>
                  <th className={thClass}>Overdue</th>
                </tr></thead>
                <tbody>
                  {byUser.map((u: any, i: number) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className={tdClass}>{u.name}</td>
                      <td className={tdClass}>{u.total}</td>
                      <td className={tdClass}><span className="text-green-700 font-medium">{u.approved}</span></td>
                      <td className={tdClass}><span className="text-yellow-700 font-medium">{u.submitted}</span></td>
                      <td className={tdClass}><span className={u.overdue > 0 ? "text-red-600 font-medium" : "text-gray-500"}>{u.overdue}</span></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ─── Time Tab ────────────────────────────────────────────────────────────
  const renderTime = () => {
    if (!timeData) return <Spinner />;
    const { summary, byUser, dailyBreakdown } = timeData;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-3 gap-4">
          <StatCard label="Total Hours" value={`${summary.totalHours}h`} icon={Clock} color="border-blue-500" />
          <StatCard label="Total Entries" value={summary.totalEntries} icon={FileText} color="border-indigo-500" />
          <StatCard label="Avg Hours/Day" value={`${summary.avgHoursPerDay}h`} icon={TrendingUp} color="border-green-500" />
        </div>

        {dailyBreakdown?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">Daily Hours Logged</h3>
            <BarChart
              data={dailyBreakdown.slice(-20).map((d: any) => ({ label: d.date.slice(5), value: d.hours }))}
              color="#6366f1"
            />
          </div>
        )}

        {byUser?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-800">By Employee</h3>
              <button onClick={() => exportCSV(byUser, "time_report.csv")}
                className="flex items-center gap-1 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
                <Download size={13} /> Export CSV
              </button>
            </div>
            <table className={tableClass}>
              <thead><tr>
                <th className={thClass}>Employee</th>
                <th className={thClass}>Entries</th>
                <th className={thClass}>Total Hours</th>
              </tr></thead>
              <tbody>
                {byUser.map((u: any, i: number) => (
                  <tr key={i} className="hover:bg-gray-50">
                    <td className={tdClass}>{u.name}</td>
                    <td className={tdClass}>{u.entries}</td>
                    <td className={tdClass}><span className="font-medium text-indigo-700">{u.totalHours}h</span></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    );
  };

  // ─── Payroll Tab ─────────────────────────────────────────────────────────
  const renderPayroll = () => {
    if (!isAdmin) return (
      <div className="bg-yellow-50 border border-yellow-200 rounded-xl p-8 text-center">
        <DollarSign size={40} className="mx-auto text-yellow-500 mb-3" />
        <p className="text-yellow-800 font-medium">Payroll reports are restricted to Admin and HR roles.</p>
      </div>
    );
    if (!payrollData) return <Spinner />;
    const { summary, monthlyTotals, records } = payrollData;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Total Records" value={summary.totalRecords} icon={FileText} color="border-blue-500" />
          <StatCard label="Total Gross" value={`৳${(summary.totalGross||0).toLocaleString()}`} icon={DollarSign} color="border-green-500" />
          <StatCard label="Total Net" value={`৳${(summary.totalNet||0).toLocaleString()}`} icon={TrendingUp} color="border-indigo-500" />
          <StatCard label="Deductions" value={`৳${(summary.totalDeductions||0).toLocaleString()}`} icon={AlertCircle} color="border-red-400" />
        </div>

        {monthlyTotals?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">Monthly Payroll</h3>
            <BarChart
              data={monthlyTotals.map((m: any) => ({ label: m.period, value: Math.round(m.net/1000) }))}
              color="#6366f1"
            />
            <p className="text-xs text-gray-400 mt-1">Values in thousands (৳K)</p>
          </div>
        )}

        {records?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-800">Payroll Records ({records.length})</h3>
              <button onClick={() => exportCSV(records.map((r: any) => ({ Employee: r.employee?.name, Period: `${r.year}-${r.month}`, Gross: r.grossSalary||r.baseSalary, Net: r.netSalary, Status: r.status })), "payroll_report.csv")}
                className="flex items-center gap-1 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
                <Download size={13} /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto max-h-72 overflow-y-auto">
              <table className={tableClass}>
                <thead><tr>
                  <th className={thClass}>Employee</th>
                  <th className={thClass}>Period</th>
                  <th className={thClass}>Gross (৳)</th>
                  <th className={thClass}>Net (৳)</th>
                  <th className={thClass}>Status</th>
                </tr></thead>
                <tbody>
                  {records.slice(0,50).map((r: any, i: number) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className={tdClass}>{r.employee?.name || "—"}</td>
                      <td className={tdClass}>{r.year}-{String(r.month).padStart(2,"0")}</td>
                      <td className={tdClass}>{(r.grossSalary||r.baseSalary||0).toLocaleString()}</td>
                      <td className={tdClass}>{(r.netSalary||0).toLocaleString()}</td>
                      <td className={tdClass}>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          r.status==="Paid" ? "bg-green-100 text-green-700" :
                          r.status==="Pending" ? "bg-yellow-100 text-yellow-700" : "bg-blue-100 text-blue-700"
                        }`}>{r.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ─── Leave Tab ───────────────────────────────────────────────────────────
  const renderLeave = () => {
    if (!leaveData) return <Spinner />;
    const { summary, byType, byUser, records } = leaveData;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Total Requests" value={summary.total} icon={Calendar} color="border-blue-500" />
          <StatCard label="Approved" value={summary.approved} icon={CheckSquare} color="border-green-500" trend="up" />
          <StatCard label="Pending" value={summary.pending} icon={Clock} color="border-yellow-500" />
          <StatCard label="Total Days Taken" value={summary.totalDays} icon={Activity} color="border-indigo-500" />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          {byType?.length > 0 && (
            <div className="bg-white rounded-xl p-5 shadow-sm">
              <h3 className="font-semibold text-gray-800 mb-4">By Leave Type</h3>
              <BarChart
                data={byType.map((t: any) => ({ label: t.type, value: t.total }))}
                color="#8b5cf6"
              />
            </div>
          )}

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">Status Distribution</h3>
            <DonutChart slices={[
              { label: "Approved", value: summary.approved, color: "#22c55e" },
              { label: "Pending", value: summary.pending, color: "#f59e0b" },
              { label: "Rejected", value: summary.rejected, color: "#ef4444" },
            ].filter(s => s.value > 0)} />
          </div>
        </div>

        {records?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-800">Leave Requests ({records.length})</h3>
              <button onClick={() => exportCSV(records.map((r: any) => ({ Employee: r.user?.name, Type: r.leaveType, Start: r.startDate?.slice(0,10), End: r.endDate?.slice(0,10), Days: r.days||r.totalDays||1, Status: r.status })), "leave_report.csv")}
                className="flex items-center gap-1 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
                <Download size={13} /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className={tableClass}>
                <thead><tr>
                  <th className={thClass}>Employee</th>
                  <th className={thClass}>Type</th>
                  <th className={thClass}>From</th>
                  <th className={thClass}>To</th>
                  <th className={thClass}>Days</th>
                  <th className={thClass}>Status</th>
                </tr></thead>
                <tbody>
                  {records.slice(0,50).map((r: any, i: number) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className={tdClass}>{r.user?.name || "—"}</td>
                      <td className={tdClass}>{r.leaveType || "—"}</td>
                      <td className={tdClass}>{r.startDate?.slice(0,10) || "—"}</td>
                      <td className={tdClass}>{r.endDate?.slice(0,10) || "—"}</td>
                      <td className={tdClass}>{r.days || r.totalDays || 1}</td>
                      <td className={tdClass}>
                        <span className={`px-2 py-0.5 rounded-full text-xs font-medium ${
                          r.status==="Approved" ? "bg-green-100 text-green-700" :
                          r.status==="Pending" ? "bg-yellow-100 text-yellow-700" : "bg-red-100 text-red-700"
                        }`}>{r.status}</span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  // ─── Performance Tab ────────────────────────────────────────────────────
  const renderPerformance = () => {
    if (!perfData) return <Spinner />;
    const { summary, scoreDistribution, reviews, goals, kpis } = perfData;
    return (
      <div className="space-y-6">
        <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
          <StatCard label="Avg Score" value={`${summary.avgScore}/5`} icon={Award} color="border-indigo-500" trend={summary.avgScore >= 3.5 ? "up" : "down"} />
          <StatCard label="Reviews" value={summary.totalReviews} icon={FileText} color="border-blue-500" />
          <StatCard label="Goals Completed" value={`${summary.goalsCompleted}/${summary.totalGoals}`} icon={CheckSquare} color="border-green-500" />
          <StatCard label="KPIs Exceeded" value={summary.kpisExceeded} icon={TrendingUp} color="border-purple-500" />
        </div>

        <div className="grid md:grid-cols-2 gap-6">
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">Score Distribution</h3>
            <BarChart
              data={Object.entries(scoreDistribution).map(([k, v]) => ({ label: k, value: v as number }))}
              color="#8b5cf6"
              height={100}
            />
          </div>

          <div className="bg-white rounded-xl p-5 shadow-sm">
            <h3 className="font-semibold text-gray-800 mb-4">Goal Status</h3>
            <DonutChart slices={[
              { label: "Completed", value: summary.goalsCompleted, color: "#22c55e" },
              { label: "Active", value: summary.totalGoals - summary.goalsCompleted, color: "#6366f1" },
            ].filter(s => s.value > 0)} />
          </div>
        </div>

        {reviews?.length > 0 && (
          <div className="bg-white rounded-xl p-5 shadow-sm">
            <div className="flex justify-between items-center mb-3">
              <h3 className="font-semibold text-gray-800">Performance Reviews ({reviews.length})</h3>
              <button onClick={() => exportCSV(reviews.map((r: any) => ({ Employee: r.employee?.name, Reviewer: r.reviewer?.name, Cycle: r.reviewCycle, Score: r.overallScore||r.finalScore, Date: r.reviewDate?.slice(0,10) })), "performance_report.csv")}
                className="flex items-center gap-1 text-xs bg-indigo-600 text-white px-3 py-1.5 rounded-lg hover:bg-indigo-700">
                <Download size={13} /> Export CSV
              </button>
            </div>
            <div className="overflow-x-auto max-h-64 overflow-y-auto">
              <table className={tableClass}>
                <thead><tr>
                  <th className={thClass}>Employee</th>
                  <th className={thClass}>Reviewer</th>
                  <th className={thClass}>Cycle</th>
                  <th className={thClass}>Score</th>
                  <th className={thClass}>Date</th>
                </tr></thead>
                <tbody>
                  {reviews.slice(0,30).map((r: any, i: number) => (
                    <tr key={i} className="hover:bg-gray-50">
                      <td className={tdClass}>{r.employee?.name || "—"}</td>
                      <td className={tdClass}>{r.reviewer?.name || "—"}</td>
                      <td className={tdClass}>{r.reviewCycle || "—"}</td>
                      <td className={tdClass}>
                        <span className={`font-bold text-sm ${
                          (r.overallScore||r.finalScore||0) >= 4 ? "text-green-600" :
                          (r.overallScore||r.finalScore||0) >= 3 ? "text-yellow-600" : "text-red-500"
                        }`}>{r.overallScore || r.finalScore || "—"}/5</span>
                      </td>
                      <td className={tdClass}>{r.reviewDate?.slice(0,10) || "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </div>
    );
  };

  const renderContent = () => {
    if (loading) return <Spinner />;
    if (error) return (
      <div className="bg-red-50 border border-red-200 rounded-xl p-6 flex items-center gap-3">
        <AlertCircle size={22} className="text-red-500 flex-shrink-0" />
        <div>
          <p className="font-medium text-red-700">Failed to load report</p>
          <p className="text-sm text-red-500 mt-1">{error}</p>
        </div>
      </div>
    );
    switch (activeTab) {
      case "overview": return renderOverview();
      case "attendance": return renderAttendance();
      case "tasks": return renderTasks();
      case "time": return renderTime();
      case "payroll": return renderPayroll();
      case "leave": return renderLeave();
      case "performance": return renderPerformance();
    }
  };

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-gray-900 flex items-center gap-2">
            <BarChart3 size={26} className="text-indigo-500" /> Reports & Analytics
          </h1>
          <p className="text-sm text-gray-500 mt-0.5">Workforce insights, charts, summaries, and exports</p>
        </div>

        {/* Date filters */}
        <div className="flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 bg-white border rounded-lg px-3 py-2 text-sm">
            <Filter size={14} className="text-gray-400" />
            <label className="text-gray-500 text-xs">From</label>
            <input type="date" value={from} onChange={(e) => setFrom(e.target.value)}
              className="border-0 outline-none text-gray-700 text-sm bg-transparent" />
            <label className="text-gray-500 text-xs">To</label>
            <input type="date" value={to} onChange={(e) => setTo(e.target.value)}
              className="border-0 outline-none text-gray-700 text-sm bg-transparent" />
          </div>
          <button onClick={() => loadTab(activeTab)}
            className="flex items-center gap-1 bg-indigo-600 text-white px-4 py-2 rounded-lg text-sm hover:bg-indigo-700 font-medium">
            <RefreshCw size={14} /> Apply
          </button>
        </div>
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-xl overflow-x-auto">
        {TABS.map((tab) => {
          const Icon = tab.icon;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`flex items-center gap-1.5 px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition-all ${
                activeTab === tab.id
                  ? "bg-white text-indigo-700 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              <Icon size={14} />
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Content */}
      <div>{renderContent()}</div>
    </div>
  );
}
