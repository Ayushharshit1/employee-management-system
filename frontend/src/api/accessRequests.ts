import { apiClient, unwrapData } from './client';
import type {
  AccessRequestResponse,
  AccessRequestStatus,
  ApiResponse,
  ApproveAccessRequestResponse,
  InvitationValidationResponse,
  PageResponse,
  PublicAccessRequestAck,
  RoleName,
} from '../types/api';

export const accessRequestsApi = {
  async submitPublicRequest(payload: {
    fullName: string;
    email: string;
    organization?: string;
    reason: string;
  }): Promise<PublicAccessRequestAck> {
    const res = await apiClient.post<ApiResponse<PublicAccessRequestAck>>('/public/access-requests', payload);
    return unwrapData(res.data);
  },

  async validateInvitation(token: string): Promise<InvitationValidationResponse> {
    const res = await apiClient.get<ApiResponse<InvitationValidationResponse>>('/public/invitations/validate', {
      params: { token },
    });
    return unwrapData(res.data);
  },

  async acceptInvitation(payload: { token: string; password: string }): Promise<string> {
    const res = await apiClient.post<ApiResponse<null>>('/public/invitations/accept', payload);
    return res.data.message;
  },

  async listAdmin(params: {
    status?: AccessRequestStatus | '';
    page?: number;
    size?: number;
  } = {}): Promise<PageResponse<AccessRequestResponse>> {
    const query: Record<string, string | number> = {
      page: params.page ?? 0,
      size: params.size ?? 20,
    };
    if (params.status) query.status = params.status;
    const res = await apiClient.get<ApiResponse<PageResponse<AccessRequestResponse>>>('/admin/access-requests', {
      params: query,
    });
    return unwrapData(res.data);
  },

  async approve(
    id: number,
    payload: { role: RoleName; reviewerNotes?: string }
  ): Promise<ApproveAccessRequestResponse> {
    const res = await apiClient.post<ApiResponse<ApproveAccessRequestResponse>>(
      `/admin/access-requests/${id}/approve`,
      payload
    );
    return unwrapData(res.data);
  },

  async reject(id: number, payload: { reviewerNotes?: string } = {}): Promise<AccessRequestResponse> {
    const res = await apiClient.post<ApiResponse<AccessRequestResponse>>(
      `/admin/access-requests/${id}/reject`,
      payload
    );
    return unwrapData(res.data);
  },
};
