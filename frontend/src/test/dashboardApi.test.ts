import { describe, it, expect, vi, beforeEach } from 'vitest';
import { dashboardApi } from '../api/dashboard';
import { employeesApi } from '../api/employees';
import { leavesApi } from '../api/leaves';

vi.mock('../api/employees', () => ({
  employeesApi: {
    getMyLinkStatus: vi.fn(),
    getMe: vi.fn(),
  },
}));

vi.mock('../api/leaves', () => ({
  leavesApi: {
    getMyBalances: vi.fn(),
    listMy: vi.fn(),
  },
}));

describe('dashboardApi.fetchEmployeeDashboard', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns unlinked empty state without calling getMe when user has no employee link', async () => {
    vi.mocked(employeesApi.getMyLinkStatus).mockResolvedValueOnce({
      linked: false,
      employeeId: null,
    });

    const result = await dashboardApi.fetchEmployeeDashboard(2026);

    expect(result).toEqual({ profile: null, balances: [], recentLeaves: [] });
    expect(employeesApi.getMe).not.toHaveBeenCalled();
  });

  it('propagates backend API failures instead of silently returning empty fallback data', async () => {
    vi.mocked(employeesApi.getMyLinkStatus).mockRejectedValueOnce(new Error('Internal Server Error'));

    await expect(dashboardApi.fetchEmployeeDashboard(2026)).rejects.toThrow('Internal Server Error');
  });

  it('fetches profile, balances, and recent leaves when linked', async () => {
    vi.mocked(employeesApi.getMyLinkStatus).mockResolvedValueOnce({
      linked: true,
      employeeId: 2,
    });
    vi.mocked(employeesApi.getMe).mockResolvedValueOnce({
      employeeId: 2,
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
      address: null,
      userId: 3,
      createdAt: '2026-12-07T08:00:00Z',
      updatedAt: '2026-12-07T08:00:00Z',
    });
    vi.mocked(leavesApi.getMyBalances).mockResolvedValueOnce([]);
    vi.mocked(leavesApi.listMy).mockResolvedValueOnce({
      content: [],
      page: 0,
      size: 6,
      totalElements: 0,
      totalPages: 0,
      last: true,
    });

    const result = await dashboardApi.fetchEmployeeDashboard(2026);
    expect(result.profile?.employeeCode).toBe('DEV-102');
    expect(leavesApi.getMyBalances).toHaveBeenCalledWith(2026);
    expect(leavesApi.listMy).toHaveBeenCalledWith(0, 6);
  });
});
