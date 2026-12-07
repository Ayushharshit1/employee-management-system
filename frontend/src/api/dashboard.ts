import { auditLogsApi } from './auditLogs';
import { employeesApi } from './employees';
import { leavesApi } from './leaves';
import { reportsApi } from './reports';
import type {
  AuditLogResponse,
  DepartmentEmployeeCount,
  EmployeeResponse,
  EmployeeSummaryReport,
  LeaveBalanceResponse,
  LeaveRequestResponse,
  LeaveSummaryReport,
  MonthlyEmployeeGrowthReport,
} from '../types/api';

export interface PrivilegedDashboardData {
  employeeSummary: EmployeeSummaryReport;
  departmentCounts: DepartmentEmployeeCount[];
  leaveSummary: LeaveSummaryReport;
  employeeGrowth: MonthlyEmployeeGrowthReport;
  recentLeaves: LeaveRequestResponse[];
  recentEmployees: EmployeeResponse[];
  recentAuditLogs: AuditLogResponse[];
}

export interface EmployeeDashboardData {
  profile: EmployeeResponse | null;
  balances: LeaveBalanceResponse[];
  recentLeaves: LeaveRequestResponse[];
}

export const dashboardApi = {
  async fetchPrivilegedDashboard(isAdmin: boolean, year: number): Promise<PrivilegedDashboardData> {
    const [
      employeeSummary,
      departmentCounts,
      leaveSummary,
      employeeGrowth,
      leavesPage,
      employeesPage,
      auditLogsPage,
    ] = await Promise.all([
      reportsApi.getEmployeeSummary(),
      reportsApi.getEmployeesByDepartment(),
      reportsApi.getLeaveSummary(),
      reportsApi.getMonthlyEmployeeGrowth(year),
      leavesApi.listAll({ page: 0, size: 6 }),
      employeesApi.list({ page: 0, size: 6, sort: 'updatedAt,desc' }),
      isAdmin ? auditLogsApi.list({ page: 0, size: 6 }) : Promise.resolve(null),
    ]);

    return {
      employeeSummary,
      departmentCounts,
      leaveSummary,
      employeeGrowth,
      recentLeaves: leavesPage.content,
      recentEmployees: employeesPage.content,
      recentAuditLogs: auditLogsPage?.content ?? [],
    };
  },

  async fetchEmployeeDashboard(year: number): Promise<EmployeeDashboardData> {
    const status = await employeesApi.getMyLinkStatus();
    if (!status.linked) {
      return {
        profile: null,
        balances: [],
        recentLeaves: [],
      };
    }

    const [profile, balances, leavesPage] = await Promise.all([
      employeesApi.getMe(),
      leavesApi.getMyBalances(year),
      leavesApi.listMy(0, 6),
    ]);
    return {
      profile,
      balances,
      recentLeaves: leavesPage.content,
    };
  },
};
