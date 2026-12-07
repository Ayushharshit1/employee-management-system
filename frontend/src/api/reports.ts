import { apiClient, unwrapData } from './client';
import type {
  ApiResponse,
  DepartmentEmployeeCount,
  EmployeeSummaryReport,
  LeaveRequestResponse,
  LeaveSummaryReport,
  MonthlyEmployeeGrowthReport,
  MonthlyLeaveReport,
  PageResponse,
} from '../types/api';

export const reportsApi = {
  async getEmployeeSummary(): Promise<EmployeeSummaryReport> {
    const res = await apiClient.get<ApiResponse<EmployeeSummaryReport>>('/reports/employees/summary');
    return unwrapData(res.data);
  },

  async getEmployeesByDepartment(): Promise<DepartmentEmployeeCount[]> {
    const res = await apiClient.get<ApiResponse<DepartmentEmployeeCount[]>>('/reports/employees/by-department');
    return unwrapData(res.data);
  },

  async getLeaveSummary(): Promise<LeaveSummaryReport> {
    const res = await apiClient.get<ApiResponse<LeaveSummaryReport>>('/reports/leaves/summary');
    return unwrapData(res.data);
  },

  async getMonthlyLeaves(year?: number): Promise<MonthlyLeaveReport> {
    const res = await apiClient.get<ApiResponse<MonthlyLeaveReport>>('/reports/leaves/monthly', {
      params: year ? { year } : undefined,
    });
    return unwrapData(res.data);
  },

  async getMonthlyEmployeeGrowth(year?: number): Promise<MonthlyEmployeeGrowthReport> {
    const res = await apiClient.get<ApiResponse<MonthlyEmployeeGrowthReport>>('/reports/employees/monthly-growth', {
      params: year ? { year } : undefined,
    });
    return unwrapData(res.data);
  },

  async getEmployeeLeaveHistory(employeeId: number, page = 0, size = 10): Promise<PageResponse<LeaveRequestResponse>> {
    const res = await apiClient.get<ApiResponse<PageResponse<LeaveRequestResponse>>>(
      `/reports/employees/${employeeId}/leaves`,
      { params: { page, size } }
    );
    return unwrapData(res.data);
  },
};
