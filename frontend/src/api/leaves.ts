import { apiClient, unwrapData } from './client';
import type {
  ApiResponse,
  LeaveBalanceResponse,
  LeaveRequestResponse,
  LeaveStatus,
  LeaveType,
  PageResponse,
} from '../types/api';

export interface ApplyLeavePayload {
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  reason: string;
}

export interface AllocateLeaveBalancePayload {
  employeeId: number;
  leaveType: LeaveType;
  leaveYear: number;
  allocatedDays: number;
}

export const leavesApi = {
  async apply(payload: ApplyLeavePayload): Promise<LeaveRequestResponse> {
    const res = await apiClient.post<ApiResponse<LeaveRequestResponse>>('/leaves', payload);
    return unwrapData(res.data);
  },

  async listAll(params: { status?: LeaveStatus | ''; page?: number; size?: number } = {}): Promise<PageResponse<LeaveRequestResponse>> {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 15,
    };
    if (params.status) query.status = params.status;
    const res = await apiClient.get<ApiResponse<PageResponse<LeaveRequestResponse>>>('/leaves', {
      params: query,
    });
    return unwrapData(res.data);
  },

  async listPending(page = 0, size = 15): Promise<PageResponse<LeaveRequestResponse>> {
    const res = await apiClient.get<ApiResponse<PageResponse<LeaveRequestResponse>>>('/leaves/pending', {
      params: { page, size },
    });
    return unwrapData(res.data);
  },

  async listMy(page = 0, size = 15): Promise<PageResponse<LeaveRequestResponse>> {
    const res = await apiClient.get<ApiResponse<PageResponse<LeaveRequestResponse>>>('/leaves/my', {
      params: { page, size },
    });
    return unwrapData(res.data);
  },

  async getMyBalances(year?: number): Promise<LeaveBalanceResponse[]> {
    const res = await apiClient.get<ApiResponse<LeaveBalanceResponse[]>>('/leaves/my/balances', {
      params: year ? { year } : undefined,
    });
    return unwrapData(res.data);
  },

  async getEmployeeBalances(employeeId: number, year?: number): Promise<LeaveBalanceResponse[]> {
    const res = await apiClient.get<ApiResponse<LeaveBalanceResponse[]>>('/leaves/balances', {
      params: year ? { employeeId, year } : { employeeId },
    });
    return unwrapData(res.data);
  },

  async approve(id: number, comment?: string): Promise<LeaveRequestResponse> {
    const res = await apiClient.patch<ApiResponse<LeaveRequestResponse>>(
      `/leaves/${id}/approve`,
      comment?.trim() ? { comment: comment.trim() } : {}
    );
    return unwrapData(res.data);
  },

  async reject(id: number, comment?: string): Promise<LeaveRequestResponse> {
    const res = await apiClient.patch<ApiResponse<LeaveRequestResponse>>(
      `/leaves/${id}/reject`,
      comment?.trim() ? { comment: comment.trim() } : {}
    );
    return unwrapData(res.data);
  },

  async cancel(id: number): Promise<LeaveRequestResponse> {
    const res = await apiClient.patch<ApiResponse<LeaveRequestResponse>>(`/leaves/${id}/cancel`);
    return unwrapData(res.data);
  },

  async allocateBalance(payload: AllocateLeaveBalancePayload): Promise<LeaveBalanceResponse> {
    const res = await apiClient.put<ApiResponse<LeaveBalanceResponse>>('/leaves/balances', payload);
    return unwrapData(res.data);
  },
};
