import { apiClient, clearAuthTokens, setAuthTokens, unwrapData } from './client';
import type { ApiResponse, AuthResponse, UserSummary } from '../types/api';

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ChangePasswordPayload {
  currentPassword: string;
  newPassword: string;
}

export const authApi = {
  async login(payload: LoginPayload): Promise<AuthResponse> {
    const res = await apiClient.post<ApiResponse<AuthResponse>>('/auth/login', payload);
    const data = unwrapData(res.data);
    setAuthTokens(data.accessToken, data.refreshToken);
    return data;
  },

  async changePassword(payload: ChangePasswordPayload): Promise<AuthResponse> {
    const res = await apiClient.post<ApiResponse<AuthResponse>>('/auth/change-password', payload);
    const data = unwrapData(res.data);
    setAuthTokens(data.accessToken, data.refreshToken);
    return data;
  },

  async me(): Promise<UserSummary> {
    const res = await apiClient.get<ApiResponse<UserSummary>>('/auth/me');
    return unwrapData(res.data);
  },

  async logout(): Promise<void> {
    try {
      await apiClient.post<ApiResponse<void>>('/auth/logout');
    } finally {
      clearAuthTokens();
    }
  },
};
