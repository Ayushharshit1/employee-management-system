import { useCallback, useEffect, useState } from 'react';
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  LineChart,
  Line,
} from 'recharts';
import { Users, UserCheck, UserMinus, CalendarCheck, AlertCircle } from 'lucide-react';
import { reportsApi } from '../api/reports';
import { extractApiError } from '../api/client';
import { useTheme } from '../context/ThemeContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatCard } from '../components/StatCard';
import type {
  DepartmentEmployeeCount,
  EmployeeSummaryReport,
  LeaveSummaryReport,
  MonthlyEmployeeGrowthReport,
  MonthlyLeaveReport,
} from '../types/api';
import { MONTH_SHORT_NAMES } from '../utils/format';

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
  };
  const [year, setYear] = useState(currentYear);
  const [empSummary, setEmpSummary] = useState<EmployeeSummaryReport | null>(null);
  const [deptCounts, setDeptCounts] = useState<DepartmentEmployeeCount[]>([]);
  const [leaveSummary, setLeaveSummary] = useState<LeaveSummaryReport | null>(null);
  const [monthlyLeaves, setMonthlyLeaves] = useState<MonthlyLeaveReport | null>(null);
  const [monthlyGrowth, setMonthlyGrowth] = useState<MonthlyEmployeeGrowthReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const loadReports = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [eSum, dCounts, lSum, mLeaves, mGrowth] = await Promise.all([
        reportsApi.getEmployeeSummary(),
        reportsApi.getEmployeesByDepartment(),
        reportsApi.getLeaveSummary(),
        reportsApi.getMonthlyLeaves(year),
        reportsApi.getMonthlyEmployeeGrowth(year),
      ]);
      setEmpSummary(eSum);
      setDeptCounts(dCounts);
      setLeaveSummary(lSum);
      setMonthlyLeaves(mLeaves);
      setMonthlyGrowth(mGrowth);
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

  return (
    <div className="space-y-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h2 className="text-2xl font-bold tracking-tight text-slate-900 dark:text-white">
            HR & Leave Reports
          </h2>
          <p className="mt-1 text-sm text-slate-500 dark:text-slate-400">
            Database-aggregated workforce and leave statistics.
          </p>
        </div>

        <select
          value={year}
          onChange={(e) => setYear(Number(e.target.value))}
          aria-label="Select report year"
          className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm font-medium dark:border-slate-700 dark:bg-slate-900"
        >
          {[currentYear - 1, currentYear, currentYear + 1].map((y) => (
            <option key={y} value={y}>
              Year {y}
            </option>
          ))}
        </select>
      </div>

      {empSummary && leaveSummary && (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
          <StatCard
            title="Total Employees"
            value={empSummary.totalEmployees}
            icon={<Users className="h-5 w-5" />}
          />
          <StatCard
            title="Active Employees"
            value={empSummary.activeEmployees}
            subtitle={`${empSummary.onLeaveEmployees} on leave`}
            icon={<UserCheck className="h-5 w-5" />}
            accentClass="bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400"
          />
          <StatCard
            title="Inactive Employees"
            value={empSummary.inactiveEmployees}
            icon={<UserMinus className="h-5 w-5" />}
            accentClass="bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300"
          />
          <StatCard
            title="Leave Requests"
            value={leaveSummary.totalRequests}
            subtitle={`${leaveSummary.pendingRequests} pending · ${leaveSummary.approvedRequests} approved · ${leaveSummary.rejectedRequests} rejected`}
            icon={<CalendarCheck className="h-5 w-5" />}
            accentClass="bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400"
          />
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-semibold">Monthly Leave Requests ({year})</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={monthlyLeaveData} barGap={4}>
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

        <div className="min-w-0 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-semibold">Headcount Growth ({year})</h3>
          <div className="h-64">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={growthData}>
                <CartesianGrid strokeDasharray="3 3" stroke={isDark ? '#1e293b' : '#e2e8f0'} />
                <XAxis dataKey="name" tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#94a3b8' }} axisLine={false} tickLine={false} />
                <Tooltip contentStyle={tooltipStyle} />
                <Line
                  type="monotone"
                  dataKey="cumulative"
                  name="Cumulative Employees"
                  stroke="#4f46e5"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                />
                <Line
                  type="monotone"
                  dataKey="newHires"
                  name="Monthly Hires"
                  stroke="#10b981"
                  strokeWidth={2}
                  isAnimationActive={false}
                />
              </LineChart>
            </ResponsiveContainer>
          </div>
        </div>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <h3 className="text-base font-semibold">Department Headcount Breakdown</h3>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-slate-200 bg-slate-50/80 text-xs uppercase text-slate-500 dark:border-slate-800 dark:bg-slate-950/60">
              <tr>
                <th className="px-5 py-3">Department</th>
                <th className="px-5 py-3">Code</th>
                <th className="px-5 py-3">Total Employees</th>
                <th className="px-5 py-3">Active Employees</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {deptCounts.map((d) => (
                <tr key={d.departmentId}>
                  <td className="px-5 py-3 font-medium">{d.departmentName}</td>
                  <td className="px-5 py-3 font-mono text-xs">{d.departmentCode}</td>
                  <td className="px-5 py-3 font-semibold">{d.totalEmployees}</td>
                  <td className="px-5 py-3">{d.activeEmployees}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
