import { apiClient, unwrapData } from './client';
import type {
  AdminUserActivityDetailResponse,
  ApiResponse,
  AuditLogResponse,
  MonitoringSummaryResponse,
  PageResponse,
  RoleName,
  UserResponse,
} from '../types/api';

export const monitoringApi = {
  async getSummary(): Promise<MonitoringSummaryResponse> {
    const res = await apiClient.get<ApiResponse<MonitoringSummaryResponse>>('/admin/monitoring/summary');
    return unwrapData(res.data);
  },

  async getMonitoredUsers(params: {
    email?: string;
    role?: RoleName | '';
    active?: boolean | '';
    from?: string;
    to?: string;
    page?: number;
    size?: number;
  } = {}): Promise<PageResponse<UserResponse>> {
    const query: Record<string, string | number | boolean> = {
      page: params.page ?? 0,
      size: params.size ?? 20,
    };
    if (params.email) query.email = params.email;
    if (params.role) query.role = params.role;
    if (typeof params.active === 'boolean') query.active = params.active;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;

    const res = await apiClient.get<ApiResponse<PageResponse<UserResponse>>>('/admin/monitoring/users', {
      params: query,
    });
    return unwrapData(res.data);
  },

  async getUserDetail(userId: number): Promise<AdminUserActivityDetailResponse> {
    const res = await apiClient.get<ApiResponse<AdminUserActivityDetailResponse>>(
      `/admin/monitoring/users/${userId}`
    );
    return unwrapData(res.data);
  },

  async getLoginActivity(params: {
    email?: string;
    role?: RoleName | '';
    outcome?: 'ALL' | 'SUCCESS' | 'FAILURE' | 'LOGOUT';
    from?: string;
    to?: string;
    page?: number;
    size?: number;
  } = {}): Promise<PageResponse<AuditLogResponse>> {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 25,
    };
    if (params.email) query.email = params.email;
    if (params.role) query.role = params.role;
    if (params.outcome && params.outcome !== 'ALL') query.outcome = params.outcome;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;

    const res = await apiClient.get<ApiResponse<PageResponse<AuditLogResponse>>>('/admin/monitoring/login-activity', {
      params: query,
    });
    return unwrapData(res.data);
  },

  async getUserActivity(params: {
    email?: string;
    role?: RoleName | '';
    action?: string;
    from?: string;
    to?: string;
    page?: number;
    size?: number;
  } = {}): Promise<PageResponse<AuditLogResponse>> {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 25,
    };
    if (params.email) query.email = params.email;
    if (params.role) query.role = params.role;
    if (params.action) query.action = params.action;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;

    const res = await apiClient.get<ApiResponse<PageResponse<AuditLogResponse>>>('/admin/monitoring/user-activity', {
      params: query,
    });
    return unwrapData(res.data);
  },
};
