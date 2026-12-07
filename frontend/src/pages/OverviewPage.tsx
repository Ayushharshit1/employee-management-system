import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Users,
  UserCheck,
  Building2,
  CalendarClock,
  Plus,
  ArrowRight,
  Bell,
  Activity,
  FileCheck2,
  AlertCircle,
  RefreshCw,
  CheckCircle2,
} from 'lucide-react';
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
} from 'recharts';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import {
  dashboardApi,
  type EmployeeDashboardData,
  type PrivilegedDashboardData,
} from '../api/dashboard';
import { extractApiError } from '../api/client';
import { StatCard } from '../components/StatCard';
import { DashboardSkeleton } from '../components/Skeleton';
import { StatusBadge } from '../components/Badge';
import { EmptyState } from '../components/EmptyState';
import { MONTH_SHORT_NAMES, formatDate, formatDateTime } from '../utils/format';

export function OverviewPage() {
  const { isAdmin, isPrivileged } = useAuth();
  const { theme } = useTheme();
  const isDark = theme === 'dark';
  const currentYear = new Date().getFullYear();
  const [selectedYear, setSelectedYear] = useState(currentYear);

  const [privilegedData, setPrivilegedData] = useState<PrivilegedDashboardData | null>(null);
  const [employeeData, setEmployeeData] = useState<EmployeeDashboardData | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      if (isPrivileged) {
        const data = await dashboardApi.fetchPrivilegedDashboard(isAdmin, selectedYear);
        setPrivilegedData(data);
      } else {
        const data = await dashboardApi.fetchEmployeeDashboard(selectedYear);
        setEmployeeData(data);
      }
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [isAdmin, isPrivileged, selectedYear]);

  useEffect(() => {
    void loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <DashboardSkeleton />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
        <div className="flex items-center gap-3">
          <AlertCircle className="h-5 w-5 shrink-0" />
          <div>
            <h2 className="text-sm font-semibold">Unable to load dashboard</h2>
            <p className="mt-1 text-sm opacity-90">{error}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={loadDashboard}
          className="mt-4 rounded-xl bg-rose-600 px-4 py-2 text-xs font-semibold text-white hover:bg-rose-700"
        >
          Retry
        </button>
      </div>
    );
  }

  if (!isPrivileged) {
    const profile = employeeData?.profile;
    const balances = employeeData?.balances ?? [];
    const recentLeaves = employeeData?.recentLeaves ?? [];
    const leaveNotifications = recentLeaves.slice(0, 4);

    return (
      <div className="space-y-6">
        <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
          <div>
            <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
              {profile ? `Welcome, ${profile.firstName} ${profile.lastName}` : 'Employee Overview'}
            </h2>
            <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
              {profile
                ? `${profile.designation} · ${profile.department.departmentName} (${profile.employeeCode})`
                : 'Your personal workspace, leave balances, and leave history.'}
            </p>
          </div>
          <div className="flex flex-wrap gap-2.5">
            <Link
              to="/leaves"
              className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              Apply for Leave
            </Link>
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              View Profile
            </Link>
          </div>
        </div>

        {balances.length > 0 ? (
          <div className="grid gap-4 sm:grid-cols-3">
            {balances.map((b) => (
              <StatCard
                key={b.leaveType}
                title={`${b.leaveType} Leave (${b.leaveYear})`}
                value={`${b.remainingDays} d`}
                subtitle={`Used ${b.usedDays} of ${b.allocatedDays} allocated days`}
                icon={<CalendarClock className="h-5 w-5" />}
              />
            ))}
          </div>
        ) : (
          <EmptyState
            title="No employee profile linked"
            description="Your user account is active, but no employee profile is linked yet. Contact HR to link your employee record."
          />
        )}

        <div className="grid gap-6 lg:grid-cols-3">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 lg:col-span-2">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Recent Leave Requests</h3>
              <Link
                to="/leaves"
                className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 hover:text-indigo-700 dark:text-indigo-400"
              >
                View all <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {recentLeaves.length === 0 ? (
              <EmptyState
                title="No leave requests yet"
                description="You have not submitted any leave requests."
              />
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {recentLeaves.map((lr) => (
                  <div key={lr.leaveRequestId} className="flex items-center justify-between gap-4 py-3">
                    <div>
                      <p className="text-sm font-semibold text-slate-900 dark:text-white">
                        {lr.leaveType} · {lr.numberOfDays} day(s)
                      </p>
                      <p className="text-xs text-slate-500 dark:text-slate-400">
                        {formatDate(lr.startDate)} → {formatDate(lr.endDate)}
                      </p>
                    </div>
                    <StatusBadge status={lr.status} />
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center gap-2">
              <Bell className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-semibold">Recent Notifications</h3>
            </div>
            {leaveNotifications.length === 0 ? (
              <p className="text-sm text-slate-500 dark:text-slate-400">No recent updates.</p>
            ) : (
              <div className="space-y-3">
                {leaveNotifications.map((lr) => (
                  <div
                    key={lr.leaveRequestId}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-3 dark:border-slate-800 dark:bg-slate-950/60"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold">{lr.leaveType} Leave</span>
                      <StatusBadge status={lr.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      {lr.reviewerComment || lr.reason}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    );
  }

  const empSummary = privilegedData!.employeeSummary;
  const deptCounts = privilegedData!.departmentCounts;
  const leaveSummary = privilegedData!.leaveSummary;
  const totalHiresInYear = privilegedData!.employeeGrowth.months.reduce(
    (sum, item) => sum + item.newHires,
    0
  );
  const growthChartData = privilegedData!.employeeGrowth.months.map((m) => ({
    name: MONTH_SHORT_NAMES[m.month - 1] ?? `M${m.month}`,
    cumulative: m.cumulativeEmployees,
    newHires: m.newHires,
  }));
  const deptChartData = deptCounts.map((d) => ({
    name: d.departmentCode,
    fullName: d.departmentName,
    total: d.totalEmployees,
    active: d.activeEmployees,
  }));

  const activeRatePct =
    empSummary.totalEmployees > 0
      ? Math.round((empSummary.activeEmployees / empSummary.totalEmployees) * 100)
      : 0;
  const activeDeptCount = deptCounts.filter((d) => d.active).length;
  const activeDeptPct =
    deptCounts.length > 0 ? Math.round((activeDeptCount / deptCounts.length) * 100) : 0;

  const tooltipStyle = {
    backgroundColor: isDark ? '#0f172a' : '#ffffff',
    borderColor: isDark ? '#1e293b' : '#e2e8f0',
    color: isDark ? '#f8fafc' : '#0f172a',
    borderRadius: '0.75rem',
    fontSize: '12px',
    boxShadow: '0 10px 15px -3px rgba(0, 0, 0, 0.15)',
  };

  const pendingNotifications = privilegedData!.recentLeaves
    .filter((l) => l.status === 'PENDING')
    .slice(0, 4);

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            Executive Workforce Overview
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Real-time headcount, department breakdown, and leave activity from MySQL.
          </p>
        </div>

        {/* 9. Quick Actions */}
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedYear}
            onChange={(e) => setSelectedYear(Number(e.target.value))}
            aria-label="Dashboard year filter"
            className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
          >
            {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
              <option key={y} value={y}>
                FY {y}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={loadDashboard}
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            title="Refresh metrics"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span className="hidden sm:inline">Refresh</span>
          </button>
          <Link
            to="/employees?action=new"
            className="inline-flex items-center gap-1.5 rounded-xl bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm shadow-indigo-600/20 hover:bg-indigo-700"
          >
            <Plus className="h-3.5 w-3.5" />
            Add Employee
          </Link>
          <Link
            to="/leaves?tab=pending"
            className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            <FileCheck2 className="h-3.5 w-3.5" />
            Review Leaves ({leaveSummary.pendingRequests})
          </Link>
          {isAdmin && (
            <Link
              to="/departments?action=new"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800"
            >
              <Building2 className="h-3.5 w-3.5" />
              New Department
            </Link>
          )}
        </div>
      </div>

      {/* 1-4. Core Metric Cards */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          title="Total Employees"
          value={empSummary.totalEmployees}
          subtitle={`${empSummary.inactiveEmployees} inactive / exited`}
          badgeText={empSummary.totalEmployees > 0 ? `+${totalHiresInYear} in ${selectedYear}` : undefined}
          badgeClass="bg-indigo-50 text-indigo-700 dark:bg-indigo-950/70 dark:text-indigo-300"
          progressPercent={empSummary.totalEmployees > 0 ? 100 : 0}
          icon={<Users className="h-5 w-5" />}
          accentClass="bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400"
        />
        <StatCard
          title="Active Employees"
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
          title="Departments"
          value={deptCounts.length}
          subtitle={`${activeDeptCount} active organizational units`}
          badgeText={`${activeDeptPct}% operational`}
          badgeClass="bg-sky-50 text-sky-700 dark:bg-sky-950/70 dark:text-sky-300"
          progressPercent={activeDeptPct}
          progressBarClass="bg-sky-500"
          icon={<Building2 className="h-5 w-5" />}
          accentClass="bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400"
        />
        <StatCard
          title="Pending Leave Requests"
          value={leaveSummary.pendingRequests}
          subtitle={`${leaveSummary.approvedRequests} approved · ${leaveSummary.rejectedRequests} rejected`}
          badgeText={`${leaveSummary.totalRequests} total`}
          badgeClass="bg-amber-50 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300"
          progressPercent={
            leaveSummary.totalRequests > 0
              ? Math.round((leaveSummary.pendingRequests / leaveSummary.totalRequests) * 100)
              : 0
          }
          progressBarClass="bg-amber-500"
          icon={<CalendarClock className="h-5 w-5" />}
          accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
        />
      </div>

      {/* 5-6. Charts Row */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mb-4 flex items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Employee Growth ({selectedYear})
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Cumulative headcount based on employee joining dates
              </p>
            </div>
            <span className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600 dark:border-slate-800 dark:bg-slate-950/60 dark:text-slate-300">
              {totalHiresInYear} new hires
            </span>
          </div>
          <div className="h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={growthChartData} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                <defs>
                  <linearGradient id="growthFill" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#6366f1" stopOpacity={0.35} />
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
                  name="Total Headcount"
                  stroke="#6366f1"
                  strokeWidth={2.5}
                  dot={{ r: 2.5, fill: '#6366f1', strokeWidth: 0 }}
                  activeDot={{ r: 5, fill: '#818cf8' }}
                  fill="url(#growthFill)"
                  isAnimationActive={false}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="min-w-0 overflow-hidden rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-white">
                Department Distribution
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Total vs active employees per department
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
          {deptChartData.length === 0 ? (
            <EmptyState
              title="No departments found"
              description="Create a department to visualize workforce distribution."
            />
          ) : (
            <div className="h-72 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={deptChartData} barGap={6} margin={{ top: 8, right: 12, left: -12, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} vertical={false} />
                  <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                  <Tooltip
                    contentStyle={tooltipStyle}
                    cursor={{ fill: isDark ? 'rgba(148, 163, 184, 0.08)' : 'rgba(99, 102, 241, 0.06)' }}
                  />
                  <Bar dataKey="total" name="Total Employees" fill="#6366f1" maxBarSize={42} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                  <Bar dataKey="active" name="Active Employees" fill="#10b981" maxBarSize={42} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </div>
      </div>

      {/* 7, 8, 10. Recent Activities, Recent Leave Requests, Recent Notifications */}
      <div className="grid gap-6 lg:grid-cols-12">
        {/* 7. Recent Employee Activities */}
        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-5">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-indigo-600 dark:text-indigo-400" />
              <h3 className="text-base font-semibold">Recent Employee Activities</h3>
            </div>
            <Link
              to={isAdmin ? '/audit-logs' : '/employees'}
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              View all
            </Link>
          </div>
          {isAdmin && privilegedData!.recentAuditLogs.length > 0 ? (
            <div className="max-h-72 space-y-2.5 overflow-y-auto pr-1">
              {privilegedData!.recentAuditLogs.map((log) => (
                <div
                  key={log.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800/80 dark:bg-slate-950/50"
                >
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-indigo-500" />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                        {log.action.replace(/_/g, ' ')}
                      </span>
                      <span className="shrink-0 text-[11px] text-slate-400">
                        {formatDateTime(log.createdAt)}
                      </span>
                    </div>
                    <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                      {log.details || `${log.targetType} #${log.targetId}`}
                    </p>
                    <p className="text-[11px] text-slate-400">by {log.actorEmail}</p>
                  </div>
                </div>
              ))}
            </div>
          ) : privilegedData!.recentEmployees.length > 0 ? (
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto pr-1 dark:divide-slate-800">
              {privilegedData!.recentEmployees.map((emp) => (
                <div key={emp.employeeId} className="flex items-center justify-between py-2.5">
                  <div>
                    <Link
                      to={`/employees/${emp.employeeId}`}
                      className="text-sm font-medium hover:text-indigo-600 dark:hover:text-indigo-400"
                    >
                      {emp.firstName} {emp.lastName}
                    </Link>
                    <p className="text-xs text-slate-500 dark:text-slate-400">
                      {emp.designation} · {emp.department.departmentCode}
                    </p>
                  </div>
                  <StatusBadge status={emp.employmentStatus} />
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-slate-500 dark:text-slate-400">No recent activities yet.</p>
          )}
        </div>

        {/* 8. Recent Leave Requests */}
        <div className="min-w-0 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-4">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-base font-semibold">Recent Leave Requests</h3>
            <Link
              to="/leaves"
              className="text-xs font-semibold text-indigo-600 hover:underline dark:text-indigo-400"
            >
              Manage
            </Link>
          </div>
          {privilegedData!.recentLeaves.length === 0 ? (
            <p className="text-sm text-slate-500 dark:text-slate-400">No leave requests recorded.</p>
          ) : (
            <div className="max-h-72 divide-y divide-slate-100 overflow-y-auto pr-1 dark:divide-slate-800">
              {privilegedData!.recentLeaves.map((lr) => (
                <div key={lr.leaveRequestId} className="flex items-center justify-between gap-3 py-2.5">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-slate-100 text-xs font-bold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {lr.employeeName.charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-slate-900 dark:text-white">
                        {lr.employeeName}
                      </p>
                      <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                        {lr.leaveType} · {lr.numberOfDays}d ({formatDate(lr.startDate)})
                      </p>
                    </div>
                  </div>
                  <StatusBadge status={lr.status} />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* 10. Recent Notifications & Leave Breakdown */}
        <div className="flex min-w-0 flex-col justify-between rounded-2xl border border-slate-200/90 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900/90 lg:col-span-3">
          <div>
            <div className="mb-4 flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-amber-500" />
                <h3 className="text-base font-semibold">Recent Notifications</h3>
              </div>
              <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-semibold text-amber-700 dark:bg-amber-950/60 dark:text-amber-300">
                {leaveSummary.pendingRequests} pending
              </span>
            </div>
            {pendingNotifications.length === 0 ? (
              <div className="rounded-xl border border-emerald-200/70 bg-emerald-50/50 p-3.5 dark:border-emerald-900/50 dark:bg-emerald-950/20">
                <div className="flex items-center gap-2 text-xs font-semibold text-emerald-700 dark:text-emerald-300">
                  <CheckCircle2 className="h-4 w-4 shrink-0" />
                  <span>All leave requests reviewed</span>
                </div>
                <p className="mt-1 text-xs text-slate-600 dark:text-slate-400">
                  No pending approvals right now.
                </p>
              </div>
            ) : (
              <div className="max-h-52 space-y-2.5 overflow-y-auto pr-1">
                {pendingNotifications.map((item) => (
                  <Link
                    key={item.leaveRequestId}
                    to="/leaves?tab=pending"
                    className="block rounded-xl border border-amber-200/80 bg-amber-50/50 p-3 transition-colors hover:bg-amber-50 dark:border-amber-900/50 dark:bg-amber-950/20 dark:hover:bg-amber-950/40"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-900 dark:text-white">
                        {item.employeeName}
                      </span>
                      <StatusBadge status={item.status} />
                    </div>
                    <p className="mt-1 text-xs text-slate-600 dark:text-slate-300">
                      Requested {item.numberOfDays}d {item.leaveType} ({formatDate(item.startDate)})
                    </p>
                  </Link>
                ))}
              </div>
            )}
          </div>

          <div className="mt-4 border-t border-slate-100 pt-4 dark:border-slate-800">
            <p className="mb-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-400">
              Leave Summary Breakdown
            </p>
            <div className="grid grid-cols-3 gap-2 text-center">
              <div className="rounded-xl bg-slate-50 px-2 py-2 dark:bg-slate-950/60">
                <p className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
                  {leaveSummary.approvedRequests}
                </p>
                <p className="text-[10px] font-medium text-slate-500">Approved</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-2 dark:bg-slate-950/60">
                <p className="text-sm font-bold tabular-nums text-rose-600 dark:text-rose-400">
                  {leaveSummary.rejectedRequests}
                </p>
                <p className="text-[10px] font-medium text-slate-500">Rejected</p>
              </div>
              <div className="rounded-xl bg-slate-50 px-2 py-2 dark:bg-slate-950/60">
                <p className="text-sm font-bold tabular-nums text-slate-600 dark:text-slate-300">
                  {leaveSummary.cancelledRequests}
                </p>
                <p className="text-[10px] font-medium text-slate-500">Cancelled</p>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
