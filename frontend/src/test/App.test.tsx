import { describe, it, expect, vi, beforeEach } from 'vitest';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router-dom';
import App, { AppRoutes } from '../App';
import { AuthProvider } from '../context/AuthContext';
import { ThemeProvider } from '../context/ThemeContext';
import { ToastProvider } from '../context/ToastContext';
import { setAuthTokens, clearAuthTokens } from '../api/client';
import { authApi } from '../api/auth';
import { dashboardApi } from '../api/dashboard';
import { employeesApi } from '../api/employees';
import { departmentsApi } from '../api/departments';
import { leavesApi } from '../api/leaves';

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
    fetchPrivilegedDashboard: vi.fn(),
    fetchEmployeeDashboard: vi.fn(),
  },
}));

vi.mock('../api/employees', () => ({
  employeesApi: {
    list: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
    getById: vi.fn(),
    getMe: vi.fn(),
    getMyLinkStatus: vi.fn().mockResolvedValue({ linked: false, employeeId: null }),
    updateOwnProfile: vi.fn(),
  },
}));

vi.mock('../api/departments', () => ({
  departmentsApi: {
    list: vi.fn(),
    getById: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    deactivate: vi.fn(),
    getEmployees: vi.fn(),
    assignEmployee: vi.fn(),
  },
}));

vi.mock('../api/leaves', () => ({
  leavesApi: {
    apply: vi.fn(),
    listAll: vi.fn(),
    listPending: vi.fn(),
    listMy: vi.fn(),
    getMyBalances: vi.fn(),
    getEmployeeBalances: vi.fn(),
    approve: vi.fn(),
    reject: vi.fn(),
    cancel: vi.fn(),
    allocateBalance: vi.fn(),
  },
}));

vi.mock('../api/users', () => ({
  usersApi: {
    list: vi.fn().mockResolvedValue({
      content: [],
      page: 0,
      size: 100,
      totalElements: 0,
      totalPages: 0,
      last: true,
    }),
    create: vi.fn(),
    update: vi.fn(),
    updateStatus: vi.fn(),
  },
}));

function renderWithRoute(initialRoute: string) {
  return render(
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <MemoryRouter initialEntries={[initialRoute]}>
            <AppRoutes />
          </MemoryRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}

describe('Enterprise EMS Frontend', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    clearAuthTokens();
    sessionStorage.clear();
    localStorage.clear();
  });

  it('renders application startup and redirects unauthenticated users to login', async () => {
    render(<App />);
    expect(await screen.findByText(/Sign in to access your workforce/i)).toBeInTheDocument();
  });

  it('validates login form inputs before submitting', async () => {
    const user = userEvent.setup();
    renderWithRoute('/login');

    await user.click(screen.getByRole('button', { name: /sign in/i }));

    expect(await screen.findByText(/Email is required/i)).toBeInTheDocument();
    expect(await screen.findByText(/Password is required/i)).toBeInTheDocument();
    expect(authApi.login).not.toHaveBeenCalled();
  });

  it('protects role-restricted routes like /users from employee users', async () => {
    setAuthTokens('emp-token', 'emp-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 3,
      email: 'alice.dev@ems.local',
      active: true,
      roles: ['ROLE_EMPLOYEE'],
    });
    vi.mocked(dashboardApi.fetchEmployeeDashboard).mockResolvedValue({
      profile: null,
      balances: [],
      recentLeaves: [],
    });

    renderWithRoute('/users');
    expect(await screen.findByText(/Employee Overview/i)).toBeInTheDocument();
  });

  it('renders privileged dashboard with real API metrics and handles API error states', async () => {
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(dashboardApi.fetchPrivilegedDashboard).mockResolvedValue({
      employeeSummary: {
        totalEmployees: 6,
        activeEmployees: 4,
        inactiveEmployees: 1,
        onLeaveEmployees: 1,
      },
      departmentCounts: [
        {
          departmentId: 1,
          departmentName: 'Engineering',
          departmentCode: 'ENG',
          active: true,
          totalEmployees: 3,
          activeEmployees: 2,
        },
      ],
      leaveSummary: {
        totalRequests: 5,
        pendingRequests: 2,
        approvedRequests: 1,
        rejectedRequests: 1,
        cancelledRequests: 1,
      },
      employeeGrowth: {
        year: 2026,
        months: Array.from({ length: 12 }, (_, i) => ({
          month: i + 1,
          newHires: i === 0 ? 2 : 0,
          cumulativeEmployees: 6,
        })),
      },
      recentLeaves: [
        {
          leaveRequestId: 10,
          employeeId: 2,
          employeeCode: 'DEV-102',
          employeeName: 'Alice Chen',
          leaveType: 'CASUAL',
          startDate: '2026-12-14',
          endDate: '2026-12-16',
          numberOfDays: 3,
          reason: 'Family trip',
          status: 'PENDING',
          reviewedByUserId: null,
          reviewedByEmail: null,
          reviewerComment: null,
          appliedAt: '2026-12-07T08:00:00Z',
          reviewedAt: null,
        },
      ],
      recentEmployees: [],
      recentAuditLogs: [],
    });

    renderWithRoute('/');

    expect(await screen.findByText(/Executive Workforce Overview/i)).toBeInTheDocument();
    expect(screen.getByText('6')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText(/Employee Growth/i)).toBeInTheDocument();
    expect(screen.getByText(/Department Distribution/i)).toBeInTheDocument();

    // Verify API error state rendering
    vi.mocked(dashboardApi.fetchPrivilegedDashboard).mockRejectedValueOnce(
      new Error('Backend unavailable')
    );
    renderWithRoute('/');
    expect(await screen.findByText(/Unable to load dashboard/i)).toBeInTheDocument();
  });

  it('lists employees and creates a new employee via modal form', async () => {
    const user = userEvent.setup();
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(departmentsApi.list).mockResolvedValue({
      content: [
        {
          departmentId: 1,
          departmentName: 'Engineering',
          departmentCode: 'ENG',
          description: 'Core tech',
          active: true,
          createdAt: '2026-12-07T08:00:00Z',
          updatedAt: '2026-12-07T08:00:00Z',
        },
      ],
      page: 0,
      size: 100,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });
    vi.mocked(employeesApi.list).mockResolvedValue({
      content: [
        {
          employeeId: 1,
          employeeCode: 'DEV-102',
          firstName: 'Alice',
          lastName: 'Chen',
          email: 'alice.dev@ems.local',
          phone: '+1-555-0102',
          dateOfBirth: '1994-08-22',
          dateOfJoining: '2026-02-10',
          designation: 'Senior Backend Engineer',
          department: { departmentId: 1, departmentName: 'Engineering', departmentCode: 'ENG' },
          employmentStatus: 'ACTIVE',
          address: '245 Howard St',
          userId: 2,
          createdAt: '2026-12-07T08:00:00Z',
          updatedAt: '2026-12-07T08:00:00Z',
        },
      ],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });
    vi.mocked(employeesApi.create).mockResolvedValue({
      employeeId: 2,
      employeeCode: 'EMP-900',
      firstName: 'John',
      lastName: 'Doe',
      email: 'john.doe@ems.local',
      phone: '+1-555-0900',
      dateOfBirth: '1995-01-15',
      dateOfJoining: '2026-12-07',
      designation: 'QA Engineer',
      department: { departmentId: 1, departmentName: 'Engineering', departmentCode: 'ENG' },
      employmentStatus: 'ACTIVE',
      address: null,
      userId: null,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T08:00:00Z',
    });

    renderWithRoute('/employees');

    expect(await screen.findByText(/Alice Chen/i)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Add Employee/i }));
    await user.type(screen.getByPlaceholderText('EMP-201'), 'EMP-900');

    const dialog = screen.getByRole('dialog');
    const textboxes = dialog.querySelectorAll('input');
    // First Name (index 1), Last Name (index 2), Email (index 3), Phone (index 4), Designation (index 7)
    await user.type(textboxes[1], 'John');
    await user.type(textboxes[2], 'Doe');
    await user.type(textboxes[3], 'john.doe@ems.local');
    await user.type(textboxes[4], '+1-555-0900');
    await user.type(textboxes[7], 'QA Engineer');

    await user.click(screen.getByRole('button', { name: /Create Employee/i }));

    await waitFor(() => {
      expect(employeesApi.create).toHaveBeenCalledTimes(1);
    });
  });

  it('lists departments and leave requests', async () => {
    setAuthTokens('hr-token', 'hr-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 2,
      email: 'hr.dev@ems.local',
      active: true,
      roles: ['ROLE_HR'],
    });
    vi.mocked(departmentsApi.list).mockResolvedValue({
      content: [
        {
          departmentId: 1,
          departmentName: 'Human Resources',
          departmentCode: 'HR',
          description: 'People Ops',
          active: true,
          createdAt: '2026-12-07T08:00:00Z',
          updatedAt: '2026-12-07T08:00:00Z',
        },
      ],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });

    renderWithRoute('/departments');
    expect(await screen.findByText(/Human Resources/i)).toBeInTheDocument();

    vi.mocked(leavesApi.getMyBalances).mockResolvedValue([]);
    vi.mocked(leavesApi.listPending).mockResolvedValue({
      content: [
        {
          leaveRequestId: 5,
          employeeId: 3,
          employeeCode: 'DEV-103',
          employeeName: 'Bob Martinez',
          leaveType: 'SICK',
          startDate: '2026-12-10',
          endDate: '2026-12-11',
          numberOfDays: 2,
          reason: 'Recovery',
          status: 'PENDING',
          reviewedByUserId: null,
          reviewedByEmail: null,
          reviewerComment: null,
          appliedAt: '2026-12-07T08:00:00Z',
          reviewedAt: null,
        },
      ],
      page: 0,
      size: 10,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });

    renderWithRoute('/leaves');
    expect(await screen.findByText(/Bob Martinez/i)).toBeInTheDocument();
  });

  it('displays server error banner on failed login', async () => {
    const user = userEvent.setup();
    vi.mocked(authApi.login).mockRejectedValueOnce(new Error('Invalid email or password'));

    renderWithRoute('/login');
    await user.type(screen.getByLabelText(/Work Email/i), 'admin@ems.local');
    await user.type(screen.getByLabelText(/Password/i), 'WrongPass123!');
    await user.click(screen.getByRole('button', { name: /Sign In/i }));

    expect(await screen.findByRole('alert')).toHaveTextContent('Invalid email or password');
  });

  it('hides admin navigation links for employees and toggles mobile navigation drawer', async () => {
    const user = userEvent.setup();
    setAuthTokens('emp-token', 'emp-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 3,
      email: 'alice.dev@ems.local',
      active: true,
      roles: ['ROLE_EMPLOYEE'],
    });
    vi.mocked(dashboardApi.fetchEmployeeDashboard).mockResolvedValue({
      profile: null,
      balances: [],
      recentLeaves: [],
    });

    renderWithRoute('/');
    expect(await screen.findByText(/Employee Overview/i)).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'User Management' })).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Audit Logs' })).not.toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Open navigation menu/i }));
    expect(screen.getByRole('button', { name: /Close navigation menu/i })).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Close navigation menu/i }));
    expect(screen.queryByRole('button', { name: /Close navigation menu/i })).not.toBeInTheDocument();
  });

  it('renders empty dashboard datasets and surfaces employee dashboard API errors', async () => {
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(dashboardApi.fetchPrivilegedDashboard).mockResolvedValueOnce({
      employeeSummary: {
        totalEmployees: 0,
        activeEmployees: 0,
        inactiveEmployees: 0,
        onLeaveEmployees: 0,
      },
      departmentCounts: [],
      leaveSummary: {
        totalRequests: 0,
        pendingRequests: 0,
        approvedRequests: 0,
        rejectedRequests: 0,
        cancelledRequests: 0,
      },
      employeeGrowth: {
        year: 2026,
        months: Array.from({ length: 12 }, (_, i) => ({
          month: i + 1,
          newHires: 0,
          cumulativeEmployees: 0,
        })),
      },
      recentLeaves: [],
      recentEmployees: [],
      recentAuditLogs: [],
    });

    renderWithRoute('/');
    expect(await screen.findByText(/Executive Workforce Overview/i)).toBeInTheDocument();
    expect(screen.getByText(/No departments found/i)).toBeInTheDocument();
    expect(screen.getByText(/No recent activities yet/i)).toBeInTheDocument();
    expect(screen.getByText(/No leave requests recorded/i)).toBeInTheDocument();

    clearAuthTokens();
    setAuthTokens('emp-token', 'emp-refresh');
    vi.mocked(authApi.me).mockResolvedValueOnce({
      id: 3,
      email: 'alice.dev@ems.local',
      active: true,
      roles: ['ROLE_EMPLOYEE'],
    });
    vi.mocked(dashboardApi.fetchEmployeeDashboard).mockRejectedValueOnce(
      new Error('Service unavailable')
    );

    renderWithRoute('/');
    expect(await screen.findByText(/Unable to load dashboard/i)).toBeInTheDocument();
    expect(screen.getByText(/Service unavailable/i)).toBeInTheDocument();
  });

  it('updates browser tab title when navigating sidebar sections', async () => {
    const user = userEvent.setup();
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(dashboardApi.fetchPrivilegedDashboard).mockResolvedValue({
      employeeSummary: {
        totalEmployees: 0,
        activeEmployees: 0,
        inactiveEmployees: 0,
        onLeaveEmployees: 0,
      },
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
    });
    vi.mocked(departmentsApi.list).mockResolvedValue({
      content: [],
      page: 0,
      size: 10,
      totalElements: 0,
      totalPages: 0,
      last: true,
    });

    renderWithRoute('/');
    expect(await screen.findByText(/Executive Workforce Overview/i)).toBeInTheDocument();
    expect(document.title).toBe('Enterprise EMS · Overview');

    await user.click(screen.getByRole('link', { name: /^Departments$/i }));
    await waitFor(() => {
      expect(document.title).toBe('Enterprise EMS · Departments');
    });

    await user.click(screen.getByRole('link', { name: /^Settings$/i }));
    await waitFor(() => {
      expect(document.title).toBe('Enterprise EMS · Settings');
    });
  });

  it('toggles desktop sidebar collapsed and expanded states and persists preference', async () => {
    const user = userEvent.setup();
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(dashboardApi.fetchPrivilegedDashboard).mockResolvedValue({
      employeeSummary: {
        totalEmployees: 0,
        activeEmployees: 0,
        inactiveEmployees: 0,
        onLeaveEmployees: 0,
      },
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
    });

    const { container } = renderWithRoute('/');
    expect(await screen.findByText(/Executive Workforce Overview/i)).toBeInTheDocument();

    const sidebar = container.querySelector('aside[data-collapsed]');
    expect(sidebar).toHaveAttribute('data-collapsed', 'false');

    const headerCollapseBtn = screen.getByRole('button', { name: /Collapse navigation sidebar/i });
    expect(headerCollapseBtn).toHaveAttribute('aria-expanded', 'true');

    await user.click(headerCollapseBtn);
    expect(sidebar).toHaveAttribute('data-collapsed', 'true');
    expect(localStorage.getItem('ems_sidebar_collapsed')).toBe('true');

    const headerExpandBtn = screen.getByRole('button', { name: /Expand navigation sidebar/i });
    expect(headerExpandBtn).toHaveAttribute('aria-expanded', 'false');

    await user.click(headerExpandBtn);
    expect(sidebar).toHaveAttribute('data-collapsed', 'false');
    expect(localStorage.getItem('ems_sidebar_collapsed')).toBe('false');
  });

  it('validates and submits password rotation from ProfilePage', async () => {
    const user = userEvent.setup();
    setAuthTokens('admin-token', 'admin-refresh');
    vi.mocked(authApi.me).mockResolvedValue({
      id: 1,
      email: 'admin@ems.local',
      active: true,
      roles: ['ROLE_ADMIN'],
    });
    vi.mocked(authApi.changePassword).mockResolvedValue({
      accessToken: 'new-access',
      refreshToken: 'new-refresh',
      tokenType: 'Bearer',
      expiresInSeconds: 900,
      user: {
        id: 1,
        email: 'admin@ems.local',
        active: true,
        roles: ['ROLE_ADMIN'],
      },
    });

    renderWithRoute('/profile');
    expect(await screen.findByText(/Password & Session Rotation/i)).toBeInTheDocument();

    await user.type(screen.getByLabelText(/Current Password/i), 'OldPass123!');
    await user.type(screen.getByLabelText(/^New Password \*/i), 'NewStrongPass789!');
    await user.type(screen.getByLabelText(/Confirm New Password/i), 'Mismatch123!');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));

    expect(await screen.findByText(/New passwords do not match/i)).toBeInTheDocument();
    expect(authApi.changePassword).not.toHaveBeenCalled();

    const confirmInput = screen.getByLabelText(/Confirm New Password/i);
    await user.clear(confirmInput);
    await user.type(confirmInput, 'NewStrongPass789!');
    await user.click(screen.getByRole('button', { name: /Update Password/i }));

    await waitFor(() => {
      expect(authApi.changePassword).toHaveBeenCalledWith({
        currentPassword: 'OldPass123!',
        newPassword: 'NewStrongPass789!',
      });
    });
  });
});
