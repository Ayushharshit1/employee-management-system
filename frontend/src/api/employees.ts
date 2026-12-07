import { apiClient, unwrapData } from './client';
import type {
  ApiResponse,
  EmployeeResponse,
  EmploymentStatus,
  PageResponse,
} from '../types/api';

export interface EmployeeQueryParams {
  search?: string;
  departmentId?: number;
  designation?: string;
  status?: EmploymentStatus | '';
  page?: number;
  size?: number;
  sort?: string;
}

export interface CreateEmployeePayload {
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  dateOfJoining: string;
  designation: string;
  departmentId: number;
  employmentStatus?: EmploymentStatus;
  address?: string;
  userId?: number | null;
}

export interface UpdateEmployeePayload extends CreateEmployeePayload {
  employmentStatus: EmploymentStatus;
}

export interface UpdateOwnProfilePayload {
  phone: string;
  address?: string;
}

export const employeesApi = {
  async list(params: EmployeeQueryParams = {}): Promise<PageResponse<EmployeeResponse>> {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 10,
      sort: params.sort ?? 'id,asc',
    };
    if (params.search?.trim()) query.search = params.search.trim();
    if (params.departmentId) query.departmentId = params.departmentId;
    if (params.designation?.trim()) query.designation = params.designation.trim();
    if (params.status) query.status = params.status;

    const res = await apiClient.get<ApiResponse<PageResponse<EmployeeResponse>>>('/employees', {
      params: query,
    });
    return unwrapData(res.data);
  },

  async getById(id: number): Promise<EmployeeResponse> {
    const res = await apiClient.get<ApiResponse<EmployeeResponse>>(`/employees/${id}`);
    return unwrapData(res.data);
  },

  async getMe(): Promise<EmployeeResponse> {
    const res = await apiClient.get<ApiResponse<EmployeeResponse>>('/employees/me');
    return unwrapData(res.data);
  },

  async getMyLinkStatus(): Promise<{ linked: boolean; employeeId: number | null }> {
    const res = await apiClient.get<ApiResponse<{ linked: boolean; employeeId: number | null }>>(
      '/employees/me/status'
    );
    return unwrapData(res.data);
  },

  async create(payload: CreateEmployeePayload): Promise<EmployeeResponse> {
    const res = await apiClient.post<ApiResponse<EmployeeResponse>>('/employees', payload);
    return unwrapData(res.data);
  },

  async update(id: number, payload: UpdateEmployeePayload): Promise<EmployeeResponse> {
    const res = await apiClient.put<ApiResponse<EmployeeResponse>>(`/employees/${id}`, payload);
    return unwrapData(res.data);
  },

  async updateOwnProfile(payload: UpdateOwnProfilePayload): Promise<EmployeeResponse> {
    const res = await apiClient.patch<ApiResponse<EmployeeResponse>>('/employees/me', payload);
    return unwrapData(res.data);
  },

  async deactivate(id: number): Promise<EmployeeResponse> {
    const res = await apiClient.patch<ApiResponse<EmployeeResponse>>(`/employees/${id}/deactivate`);
    return unwrapData(res.data);
  },
};
