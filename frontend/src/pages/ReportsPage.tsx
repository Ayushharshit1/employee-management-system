import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  AreaChart,
  Area,
  Line,
  PieChart,
  Pie,
  Cell,
} from 'recharts';
import {
  Users,
  UserCheck,
  UserMinus,
  CalendarCheck,
  AlertCircle,
  RefreshCw,
  Download,
  Printer,
  Building2,
} from 'lucide-react';
import { reportsApi } from '../api/reports';
import { leavesApi } from '../api/leaves';
import { extractApiError } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatCard } from '../components/StatCard';
import type {
  DepartmentEmployeeCount,
  EmployeeSummaryReport,
  LeaveRequestResponse,
  LeaveSummaryReport,
  LeaveType,
  MonthlyEmployeeGrowthReport,
  MonthlyLeaveReport,
} from '../types/api';
import { MONTH_SHORT_NAMES } from '../utils/format';

const LEAVE_TYPE_COLORS: Record<LeaveType, { label: string; bar: string; badge: string }> = {
  CASUAL: {
    label: 'Casual Leave',
    bar: 'bg-sky-500',
    badge: 'text-sky-600 dark:text-sky-400',
  },
  EARNED: {
    label: 'Earned Leave',
    bar: 'bg-emerald-500',
    badge: 'text-emerald-600 dark:text-emerald-400',
  },
  SICK: {
    label: 'Sick Leave',
    bar: 'bg-rose-500',
    badge: 'text-rose-600 dark:text-rose-400',
  },
  UNPAID: {
    label: 'Unpaid Leave',
    bar: 'bg-slate-500',
    badge: 'text-slate-600 dark:text-slate-300',
  },
};

function escapeCsv(value: string | number): string {
  return `"${String(value).replace(/"/g, '""')}"`;
}

export function ReportsPage() {
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const currentYear = new Date().getFullYear();

  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#1e293b' : '#e2e8f0',
    color: isDark ? '#f8fafc' : '#0f172a',
    borderRadius: '0.75rem',
    fontSize: '12px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.15)',
  };

  const [year, setYear] = useState(currentYear);
  const [empSummary, setEmpSummary] = useState<EmployeeSummaryReport | null>(null);
  const [deptCounts, setDeptCounts] = useState<DepartmentEmployeeCount[]>([]);
  const [leaveSummary, setLeaveSummary] = useState<LeaveSummaryReport | null>(null);
  const [monthlyLeaves, setMonthlyLeaves] = useState<MonthlyLeaveReport | null>(null);
  const [monthlyGrowth, setMonthlyGrowth] = useState<MonthlyEmployeeGrowthReport | null>(null);
  const [leaveItems, setLeaveItems] = useState<LeaveRequestResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [eSum, dCounts, lSum, mLeaves, mGrowth, allLeaves] = await Promise.all([
        reportsApi.getEmployeeSummary(),
        reportsApi.getEmployeesByDepartment(),
        reportsApi.getLeaveSummary(),
        reportsApi.getMonthlyLeaves(year),
        reportsApi.getMonthlyEmployeeGrowth(year),
        leavesApi.listAll({ page: 0, size: 200 }).catch(() => null),
      ]);
      setEmpSummary(eSum);
      setDeptCounts(dCounts);
      setLeaveSummary(lSum);
      setMonthlyLeaves(mLeaves);
      setMonthlyGrowth(mGrowth);
      setLeaveItems(allLeaves?.content ?? []);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [year]);

  useEffect(() => {
    void loadReports();
  }, [loadReports]);

  if (loading) return <LoadingSpinner label="Generating HR analytics..." />;
  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
        <div className="flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold">Unable to load reports</h2>
            <p className="mt-1 text-sm opacity-90">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadReports}
          className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  const monthlyLeaveData = Array.from({ length: 12 }, (_, idx) => {
    const m = idx + 1;
    const found = monthlyLeaves?.months.find((item) => item.month === m);
    return {
      name: MONTH_SHORT_NAMES[idx],
      approved: found?.approvedRequests ?? 0,
      pending: found?.pendingRequests ?? 0,
      rejected: found?.rejectedRequests ?? 0,
      approvedDays: found?.approvedDays ?? 0,
    };
  });

  const growthData =
    monthlyGrowth?.months.map((m) => ({
      name: MONTH_SHORT_NAMES[m.month - 1],
      cumulative: m.cumulativeEmployees,
      newHires: m.newHires,
    })) ?? [];

  const deptChartData = deptCounts.map((d) => ({
    name: d.departmentCode,
    total: d.totalEmployees,
    active: d.activeEmployees,
  }));

  const totalHiresInYear = growthData.reduce((sum, item) => sum + item.newHires, 0);
  const totalApprovedDaysInYear = monthlyLeaveData.reduce((sum, item) => sum + item.approvedDays, 0);

  const activeRatePct =
    empSummary && empSummary.totalEmployees > 0
      ? Math.round((empSummary.activeEmployees / empSummary.totalEmployees) * 100)
      : 0;
  const inactiveRatePct =
    empSummary && empSummary.totalEmployees > 0
      ? Math.round((empSummary.inactiveEmployees / empSummary.totalEmployees) * 100)
      : 0;
  const approvalRatePct =
    leaveSummary && leaveSummary.totalRequests > 0
      ? Math.round((leaveSummary.approvedRequests / leaveSummary.totalRequests) * 100)
      : 0;

  const outcomeData = leaveSummary
    ? [
        { name: 'Approved', value: leaveSummary.approvedRequests, color: '#10b981' },
        { name: 'Pending', value: leaveSummary.pendingRequests, color: '#f59e0b' },
        { name: 'Rejected', value: leaveSummary.rejectedRequests, color: '#ef4444' },
        { name: 'Cancelled', value: leaveSummary.cancelledRequests, color: '#64748b' },
      ].filter((item) => item.value > 0)
    : [];

  const leaveCategoryBreakdown = (['CASUAL', 'EARNED', 'SICK', 'UNPAID'] as LeaveType[]).map((type) => {
    const count = leaveItems.filter((item) => item.leaveType === type).length;
    const days = leaveItems
      .filter((item) => item.leaveType === type)
      .reduce((sum, item) => sum + item.numberOfDays, 0);
    const pct = leaveItems.length > 0 ? Math.round((count / leaveItems.length) * 100) : 0;
    return { type, count, days, pct };
  });

  const handleExportReportCsv = () => {
    const lines = [
      ['Report Section', 'Label', 'Code / Metric', 'Total / Value', 'Active / Extra'].map(escapeCsv).join(','),
      ...deptCounts.map((d) =>
        ['Department Breakdown', d.departmentName, d.departmentCode, d.totalEmployees, d.activeEmployees]
          .map(escapeCsv)
          .join(',')
      ),
      ...monthlyLeaveData.map((m) =>
        ['Monthly Leaves ' + year, m.name, `Approved:${m.approved} Pending:${m.pending} Rejected:${m.rejected}`, m.approvedDays, 'days']
          .map(escapeCsv)
          .join(',')
      ),
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `ems-hr-report-${year}.csv`;
    anchor.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            HR &amp; Leave Reports
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Database-aggregated workforce, headcount growth, department coverage, and leave analytics.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={year}
            onChange={(e) => setYear(Number(e.target.value))}
            aria-label="Select report year"
            className="rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                Year {y}
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => void loadReports()}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Refresh reports"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>

          <button
            type="button"
            onClick={handleExportReportCsv}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Download CSV report"
          >
            <Download className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Export CSV</span>
          </button>

          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700 print:hidden"
            title="Print or save PDF"
          >
            <Printer className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Print / PDF</span>
          </button>
        </div>
      </div>

      {/* Top KPI Summary Cards */}
      {empSummary && leaveSummary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Workforce"
            value={empSummary.totalEmployees}
            subtitle={`${deptCounts.length} organizational units tracked`}
            badgeText={`+${totalHiresInYear} in ${year}`}
            badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
            progressPercent={empSummary.totalEmployees > 0 ? 100 : 0}
            icon={<Users className="h-5 w-5" />}
          />
          <StatCard
            title="Active Workforce"
            value={empSummary.activeEmployees}
            subtitle={`${empSummary.onLeaveEmployees} currently on leave`}
            badgeText={`${activeRatePct}% active`}
            badgeClass="bg-emerald-50 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300"
            progressPercent={activeRatePct}
            progressBarClass="bg-emerald-500"
            icon={<UserCheck className="h-5 w-5" />}
            accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          />
          <StatCard
            title="Inactive / Exited"
            value={empSummary.inactiveEmployees}
            subtitle="Deactivated & archived profiles"
            badgeText={`${inactiveRatePct}% of total`}
            badgeClass="bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300"
            progressPercent={inactiveRatePct}
            progressBarClass="bg-slate-500"
            icon={<UserMinus className="h-5 w-5" />}
            accentClass="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          />
          <StatCard
            title="Leave Requests"
            value={leaveSummary.totalRequests}
            subtitle={`${leaveSummary.pendingRequests} pending · ${leaveSummary.approvedRequests} approved · ${leaveSummary.rejectedRequests} rejected`}
            badgeText={`${approvalRatePct}% approved`}
            badgeClass="bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
            progressPercent={approvalRatePct}
            progressBarClass="bg-amber-500"
            icon={<CalendarCheck className="h-5 w-5" />}
            accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
          />
        </div>
      )}

      {/* Charts Row 1: Monthly Leaves & Headcount Growth */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Monthly Leave Requests ({year})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {totalApprovedDaysInYear} approved leave days scheduled in {year}
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Approved
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-amber-500" />
                Pending
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-rose-500" />
                Rejected
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyLeaveData} barGap={4} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="approved" name="Approved" fill="#10b981" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="pending" name="Pending" fill="#f59e0b" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="rejected" name="Rejected" fill="#ef4444" maxBarSize={24} radius={[4, 4, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Headcount Growth ({year})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cumulative employee growth vs monthly onboarding velocity
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-indigo-500" />
                Cumulative
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" />
                Hires
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="reportsGrowthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#6366f1" stopOpacity={0.02} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Area
                  type="monotone"
                  dataKey="cumulative"
                  name="Cumulative Employees"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: '#6366f1', strokeWidth: 0 }}
                  fill="url(#reportsGrowthFill)"
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="newHires"
                  name="Monthly Hires"
                  stroke="#10b981"
                  strokeWidth={2}
                  dot={{ r: 2, fill: '#10b981', strokeWidth: 0 }}
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      {/* Charts Row 2: Department Capacity Chart & Leave Category / Outcome Analytics */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-7">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Workforce Distribution by Unit
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comparing total directory footprint vs active headcount per department
              </p>
            </div>
            <div className="flex items-center gap-3 text-xs text-slate-500 dark:text-slate-400">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-indigo-500" />
                Total
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-emerald-500" />
                Active
              </span>
            </div>
          </div>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={deptChartData} barGap={6} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Bar dataKey="total" name="Total Employees" fill="#6366f1" maxBarSize={32} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                <Bar dataKey="active" name="Active Employees" fill="#10b981" maxBarSize={32} radius={[6, 6, 0, 0]} isAnimationActive={false} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Leave Outcomes &amp; Category Mix
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Request statuses and leave-type distribution
              </p>
            </div>
            <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300">
              {approvalRatePct}% approved
            </span>
          </div>

          <div className="grid items-center gap-4 sm:grid-cols-2">
            <div className="h-48">
              {outcomeData.length === 0 ? (
                <div className="flex h-full items-center justify-center rounded-xl border border-dashed border-slate-200 text-xs text-slate-400 dark:border-slate-800">
                  No leave outcomes yet
                </div>
              ) : (
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={outcomeData}
                      dataKey="value"
                      nameKey="name"
                      cx="50%"
                      cy="50%"
                      innerRadius={42}
                      outerRadius={68}
                      paddingAngle={3}
                      isAnimationActive={false}
                    >
                      {outcomeData.map((entry) => (
                        <Cell key={entry.name} fill={entry.color} stroke="none" />
                      ))}
                    </Pie>
                    <Tooltip contentStyle={tooltipStyle} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </div>

            <div className="space-y-3">
              {leaveCategoryBreakdown.map((cat) => {
                const style = LEAVE_TYPE_COLORS[cat.type];
                return (
                  <div key={cat.type}>
                    <div className="flex items-center justify-between text-xs">
                      <span className={`font-semibold ${style.badge}`}>{style.label}</span>
                      <span className="tabular-nums text-slate-500 dark:text-slate-400">
                        {cat.count} req · {cat.days}d
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className={`h-full rounded-full transition-all ${style.bar}`}
                        style={{ width: `${cat.pct}%` }}
                      />
                    </div>
                  </div>
                );
              })}

              {outcomeData.length > 0 && (
                <div className="flex flex-wrap gap-2.5 border-t border-slate-100 pt-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  {outcomeData.map((item) => (
                    <span key={item.name} className="inline-flex items-center gap-1">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: item.color }} />
                      {item.name}: {item.value}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Department Headcount Breakdown Table */}
      <div className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200/80 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <h3 className="text-base font-semibold text-slate-900 dark:text-white">
              Department Headcount Breakdown
            </h3>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-semibold tabular-nums text-slate-600 dark:bg-slate-800 dark:text-slate-300">
              {deptCounts.length} departments
            </span>
          </div>
          <span className="text-xs text-slate-500 dark:text-slate-400">
            Click a department to inspect team roster
          </span>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase tracking-wider text-slate-500 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-400">
              <tr>
                <th className="px-5 py-3 font-semibold">Department</th>
                <th className="px-5 py-3 font-semibold">Code</th>
                <th className="px-5 py-3 font-semibold">Total Employees</th>
                <th className="px-5 py-3 font-semibold">Active Employees</th>
                <th className="px-5 py-3 font-semibold">Inactive / Exited</th>
                <th className="px-5 py-3 font-semibold">Active Rate</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {deptCounts.map((d) => {
                const inactive = Math.max(0, d.totalEmployees - d.activeEmployees);
                const ratePct =
                  d.totalEmployees > 0
                    ? Math.round((d.activeEmployees / d.totalEmployees) * 100)
                    : 0;
                return (
                  <tr
                    key={d.departmentId}
                    className="transition-colors hover:bg-slate-50/80 dark:hover:bg-slate-800/40"
                  >
                    <td className="px-5 py-3.5">
                      <Link
                        to={`/departments/${d.departmentId}`}
                        className="inline-flex items-center gap-2 font-semibold text-slate-900 hover:text-indigo-600 dark:text-white dark:hover:text-indigo-400"
                      >
                        <Building2 className="h-4 w-4 text-indigo-500" />
                        <span>{d.departmentName}</span>
                      </Link>
                    </td>
                    <td className="px-5 py-3.5">
                      <span className="inline-flex rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-0.5 font-mono text-xs font-semibold text-slate-700 dark:border-slate-700/80 dark:bg-slate-800 dark:text-slate-200">
                        {d.departmentCode}
                      </span>
                    </td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums">{d.totalEmployees}</td>
                    <td className="px-5 py-3.5 font-semibold tabular-nums text-emerald-600 dark:text-emerald-400">
                      {d.activeEmployees}
                    </td>
                    <td className="px-5 py-3.5 tabular-nums text-slate-500 dark:text-slate-400">
                      {inactive}
                    </td>
                    <td className="w-48 px-5 py-3.5">
                      <div className="flex items-center gap-2.5">
                        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className="h-full rounded-full bg-emerald-500"
                            style={{ width: `${ratePct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right text-xs font-semibold tabular-nums text-slate-600 dark:text-slate-300">
                          {ratePct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
