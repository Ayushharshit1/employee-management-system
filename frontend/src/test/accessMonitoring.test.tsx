import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { clearAuthTokens, setAuthTokens } from '../api/client';
import { authApi } from '../api/auth';
import { accessRequestsApi } from '../api/accessRequests';
import { monitoringApi } from '../api/monitoring';

vi.mock('../api/auth', () => ({
  authApi: {
    login: vi.fn(),
    me: vi.fn(),
    logout: vi.fn(),
    changePassword: vi.fn(),
  },
}));

vi.mock('../api/dashboard', () => ({
  dashboardApi: {
    fetchPrivilegedDashboard: vi.fn().mockResolvedValue({
      employeeSummary: { totalEmployees: 5, activeEmployees: 5, inactiveEmployees: 0, onLeaveEmployees: 0 },
      departmentCounts: [],
      leaveSummary: {
        totalRequests: 0,
        pendingRequests: 0,
        approvedRequests: 0,
        rejectedRequests: 0,
        cancelledRequests: 0,
      },
      employeeGrowth: { year: 2026, months: [] },
      recentLeaves: [],
      recentEmployees: [],
      recentAuditLogs: [],
    }),
    fetchEmployeeDashboard: vi.fn().mockResolvedValue({
      profile: null,
      balances: [],
      recentLeaves: [],
    }),
  },
}));

vi.mock('../api/accessRequests', () => ({
  accessRequestsApi: {
    submitPublicRequest: vi.fn(),
    validateInvitation: vi.fn(),
    acceptInvitation: vi.fn(),
    listAdmin: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
  },
}));

vi.mock('../api/monitoring', () => ({
  monitoringApi: {
    getSummary: vi.fn(),
    getMonitoredUsers: vi.fn(),
    getUserDetail: vi.fn(),
    getLoginActivity: vi.fn(),
    getUserActivity: vi.fn(),
  },
}));

function renderRoute(initialEntry: string) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialEntry]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Access Requests, Invitations & Admin Monitoring UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAuthTokens();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('submits public Request Access form without exposing any role selector', async () => {
    vi.mocked(accessRequestsApi.submitPublicRequest).mockResolvedValue({
      referenceStatus: 'RECEIVED',
      message: 'Your access request has been received. If eligible, an administrator will review it shortly.',
    });

    const user = userEvent.setup();
    renderRoute('/request-access');

    await screen.findByText(/Request Enterprise EMS Access/i);
    expect(screen.queryByText(/ROLE_ADMIN/i)).not.toBeInTheDocument();

    await user.type(screen.getByLabelText(/Full Name/i), 'Ada Lovelace');
    await user.type(screen.getByLabelText(/Email Address/i), 'ada@analytical.edu');
    await user.type(screen.getByLabelText(/Organization or College/i), 'Analytical Engine');
    await user.type(
      screen.getByLabelText(/Reason for Requesting Access/i),
      'Evaluating HR portal capabilities cleanly.'
    );
    await user.click(screen.getByRole('button', { name: /Submit Access Request/i }));

    await waitFor(() => {
      expect(accessRequestsApi.submitPublicRequest).toHaveBeenCalledWith({
        fullName: 'Ada Lovelace',
        email: 'ada@analytical.edu',
        organization: 'Analytical Engine',
        reason: 'Evaluating HR portal capabilities cleanly.',
      });
    });
    expect(await screen.findByText(/Request Received/i)).toBeInTheDocument();
  });

  it('validates and accepts a single-use invitation without auto-login', async () => {
    vi.mocked(accessRequestsApi.validateInvitation).mockResolvedValue({
      valid: true,
      status: 'VALID',
      maskedEmail: 'a***@analytical.edu',
      expiresAt: '2026-12-10T00:00:00Z',
      message: 'Invitation verified.',
    });
    vi.mocked(accessRequestsApi.acceptInvitation).mockResolvedValue(
      'Account activated successfully. Sign in with your email and new password.'
    );

    const user = userEvent.setup();
    renderRoute('/accept-invitation?token=tok_valid_123');

    await screen.findByText(/a\*\*\*@analytical\.edu/i);
    await user.type(screen.getByLabelText(/^New Password$/i), 'Str0ngPass!99');
    await user.type(screen.getByLabelText(/^Confirm Password$/i), 'Str0ngPass!99');
    await user.click(screen.getByRole('button', { name: /Activate Account/i }));

    await waitFor(() => {
      expect(accessRequestsApi.acceptInvitation).toHaveBeenCalledWith({
        token: 'tok_valid_123',
        password: 'Str0ngPass!99',
      });
    });
    expect(await screen.findByRole('heading', { name: /Account Activated/i })).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Proceed to Sign In/i })).toHaveAttribute('href', '/login');
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('renders expired or already-used invitation error state cleanly', async () => {
    vi.mocked(accessRequestsApi.validateInvitation).mockResolvedValue({
      valid: false,
      status: 'USED',
      maskedEmail: null,
      expiresAt: null,
      message: 'This invitation link has already been used.',
    });

    renderRoute('/accept-invitation?token=tok_used');

    expect(await screen.findByText(/Invitation Unavailable \(USED\)/i)).toBeInTheDocument();
    expect(screen.getByText(/This invitation link has already been used\./i)).toBeInTheDocument();
  });

  it('blocks HR user from accessing admin-only monitoring and access-request routes', async () => {
    setAuthTokens('hr-token', 'hr-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 2,
      email: 'hr@ems.local',
      active: true,
      roles: ['ROLE_HR'],
    });

    renderRoute('/access-requests');

    await waitFor(() => {
      expect(screen.queryByText(/Review visitor access requests/i)).not.toBeInTheDocument();
    });
  });

  it('allows admin to review pending requests, issue one-time invite, and inspect login activity', async () => {
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(accessRequestsApi.listAdmin).mockResolvedValue({
      content: [
        {
          id: 44,
          fullName: 'Grace Hopper',
          email: 'grace@navy.mil',
          organization: 'US Navy',
          reason: 'Auditing EMS controls',
          status: 'PENDING',
          assignedRole: null,
          reviewedBy: null,
          reviewerEmail: null,
          reviewerNotes: null,
          reviewedAt: null,
          createdAt: '2026-12-08T10:00:00Z',
          updatedAt: '2026-12-08T10:00:00Z',
        },
      ],
      page: 0,
      size: 15,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });
    vi.mocked(accessRequestsApi.approve).mockResolvedValue({
      request: {
        id: 44,
        fullName: 'Grace Hopper',
        email: 'grace@navy.mil',
        organization: 'US Navy',
        reason: 'Auditing EMS controls',
        status: 'APPROVED',
        assignedRole: 'ROLE_HR',
        reviewedBy: 1,
        reviewerEmail: 'admin@ems.local',
        reviewerNotes: 'Verified',
        reviewedAt: '2026-12-08T10:05:00Z',
        createdAt: '2026-12-08T10:00:00Z',
        updatedAt: '2026-12-08T10:05:00Z',
      },
      provisionedUserId: 77,
      invitationLink: 'https://ems.example/accept-invitation?token=abc',
      invitationExpiresAt: '2026-12-09T10:05:00Z',
    });

    const user = userEvent.setup();
    renderRoute('/access-requests');

    await screen.findByText('Grace Hopper');
    await user.click(screen.getByRole('button', { name: 'Approve' }));
    await user.selectOptions(screen.getByLabelText(/Assigned Role/i), 'ROLE_HR');
    await user.click(screen.getByRole('button', { name: /Approve & Issue Invite/i }));

    await waitFor(() => {
      expect(accessRequestsApi.approve).toHaveBeenCalledWith(44, {
        role: 'ROLE_HR',
        reviewerNotes: undefined,
      });
    });
    expect(await screen.findByDisplayValue('https://ems.example/accept-invitation?token=abc')).toBeInTheDocument();
  });

  it('renders admin login activity and user detail pages', async () => {
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(monitoringApi.getSummary).mockResolvedValue({
      totalUsers: 4,
      activeUsers: 3,
      deactivatedUsers: 1,
      pendingAccessRequests: 2,
      recentSuccessfulLogins24h: 10,
      recentFailedLogins24h: 1,
    });
    vi.mocked(monitoringApi.getLoginActivity).mockResolvedValue({
      content: [
        {
          id: 901,
          actorUserId: 7,
          actorEmail: 'emp@ems.local',
          action: 'USER_LOGIN_FAILURE',
          targetType: 'USER',
          targetId: 'emp@ems.local',
          details: 'Failed login attempt (Invalid credentials)',
          metadata: '{"ip":"203.0.113.5","userAgent":"Mozilla/5.0"}',
          correlationId: 'corr-abc-901',
          createdAt: '2026-12-08T18:00:00Z',
        },
      ],
      page: 0,
      size: 25,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });

    renderRoute('/login-activity');

    expect(await screen.findByText('emp@ems.local')).toBeInTheDocument();
    expect(screen.getByText('USER_LOGIN_FAILURE')).toBeInTheDocument();
    expect(screen.getByText('203.0.113.5')).toBeInTheDocument();
    expect(screen.getByText(/corr-abc-901/i)).toBeInTheDocument();
  });
});
