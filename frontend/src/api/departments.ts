import { apiClient, unwrapData } from './client';
import type {
  ApiResponse,
  DepartmentResponse,
  EmployeeResponse,
  PageResponse,
} from '../types/api';

export interface CreateDepartmentPayload {
  departmentName: string;
  departmentCode: string;
  description?: string;
}

export interface UpdateDepartmentPayload extends CreateDepartmentPayload {
  active: boolean;
}

export const departmentsApi = {
  async list(params: { activeOnly?: boolean; page?: number; size?: number } = {}): Promise<PageResponse<DepartmentResponse>> {
    const res = await apiClient.get<ApiResponse<PageResponse<DepartmentResponse>>>('/departments', {
      params: {
        activeOnly: params.activeOnly ?? false,
        page: params.page ?? 0,
        size: params.size ?? 20,
      },
    });
    return unwrapData(res.data);
  },

  async getById(id: number): Promise<DepartmentResponse> {
    const res = await apiClient.get<ApiResponse<DepartmentResponse>>(`/departments/${id}`);
    return unwrapData(res.data);
  },

  async create(payload: CreateDepartmentPayload): Promise<DepartmentResponse> {
    const res = await apiClient.post<ApiResponse<DepartmentResponse>>('/departments', payload);
    return unwrapData(res.data);
  },

  async update(id: number, payload: UpdateDepartmentPayload): Promise<DepartmentResponse> {
    const res = await apiClient.put<ApiResponse<DepartmentResponse>>(`/departments/${id}`, payload);
    return unwrapData(res.data);
  },

  async deactivate(id: number): Promise<DepartmentResponse> {
    const res = await apiClient.patch<ApiResponse<DepartmentResponse>>(`/departments/${id}/deactivate`);
    return unwrapData(res.data);
  },

  async getEmployees(id: number, page = 0, size = 10): Promise<PageResponse<EmployeeResponse>> {
    const res = await apiClient.get<ApiResponse<PageResponse<EmployeeResponse>>>(`/departments/${id}/employees`, {
      params: { page, size },
    });
    return unwrapData(res.data);
  },

  async assignEmployee(departmentId: number, employeeId: number): Promise<EmployeeResponse> {
    const res = await apiClient.patch<ApiResponse<EmployeeResponse>>(
      `/departments/${departmentId}/employees/${employeeId}`
    );
    return unwrapData(res.data);
  },
};
