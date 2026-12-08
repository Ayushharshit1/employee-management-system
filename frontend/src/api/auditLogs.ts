import { apiClient, unwrapData } from './client';
import type { ApiResponse, AuditLogResponse, PageResponse } from '../types/api';

export const auditLogsApi = {
  async list(params: {
    action?: string;
    actorEmail?: string;
    from?: string;
    to?: string;
    page?: number;
    size?: number;
  } = {}): Promise<PageResponse<AuditLogResponse>> {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 25,
    };
    if (params.action) query.action = params.action;
    if (params.actorEmail) query.actorEmail = params.actorEmail;
    if (params.from) query.from = params.from;
    if (params.to) query.to = params.to;

    const res = await apiClient.get<ApiResponse<PageResponse<AuditLogResponse>>>('/audit-logs', {
      params: query,
    });
    return unwrapData(res.data);
  },
};
