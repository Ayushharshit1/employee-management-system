import { apiClient, unwrapData } from './client';
import type { ApiResponse, PageResponse, RoleName, UserResponse } from '../types/api';

export interface CreateUserPayload {
  email: string;
  password: string;
  roles: RoleName[];
  active: boolean;
}

export interface UpdateUserPayload {
  roles: RoleName[];
  active: boolean;
}

export const usersApi = {
  async list(page = 0, size = 20): Promise<PageResponse<UserResponse>> {
    const res = await apiClient.get<ApiResponse<PageResponse<UserResponse>>>('/users', {
      params: { page, size },
    });
    return unwrapData(res.data);
  },

  async create(payload: CreateUserPayload): Promise<UserResponse> {
    const res = await apiClient.post<ApiResponse<UserResponse>>('/users', payload);
    return unwrapData(res.data);
  },

  async update(id: number, payload: UpdateUserPayload): Promise<UserResponse> {
    const res = await apiClient.put<ApiResponse<UserResponse>>(`/users/${id}`, payload);
    return unwrapData(res.data);
  },

  async updateStatus(id: number, active: boolean): Promise<UserResponse> {
    const res = await apiClient.patch<ApiResponse<UserResponse>>(`/users/${id}/status`, { active });
    return unwrapData(res.data);
  },
};
