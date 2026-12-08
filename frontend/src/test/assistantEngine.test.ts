import { describe, it, expect, vi, beforeEach } from 'vitest';
import { processAssistantQuery, type AssistantContext } from '../utils/assistantEngine';
import { reportsApi } from '../api/reports';
import { departmentsApi } from '../api/departments';
import { employeesApi } from '../api/employees';
import { auditLogsApi } from '../api/auditLogs';

vi.mock('../api/reports', () => ({
  reportsApi: {
    getEmployeeSummary: vi.fn(),
    getLeaveSummary: vi.fn(),
  },
}));

vi.mock('../api/departments', () => ({
  departmentsApi: {
    list: vi.fn(),
  },
}));

vi.mock('../api/employees', () => ({
  employeesApi: {
    list: vi.fn(),
    getMyLinkStatus: vi.fn(),
  },
}));

vi.mock('../api/auditLogs', () => ({
  auditLogsApi: {
    list: vi.fn(),
  },
}));

const adminCtx: AssistantContext = {
  user: { id: 1, email: 'admin@ems.local', active: true, roles: ['ROLE_ADMIN'] },
  isAdmin: true,
  isPrivileged: true,
};

const employeeCtx: AssistantContext = {
  user: { id: 3, email: 'emp@ems.local', active: true, roles: ['ROLE_EMPLOYEE'] },
  isAdmin: false,
  isPrivileged: false,
};

describe('EMS Assistant Engine', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('returns live MySQL workforce summary for privileged roles', async () => {
    vi.mocked(reportsApi.getEmployeeSummary).mockResolvedValueOnce({
      totalEmployees: 37,
      activeEmployees: 20,
      inactiveEmployees: 17,
      onLeaveEmployees: 0,
    });
    vi.mocked(departmentsApi.list).mockResolvedValueOnce({
      content: [],
      page: 0,
      size: 100,
      totalElements: 9,
      totalPages: 1,
      last: true,
    });

    const reply = await processAssistantQuery('workforce summary', adminCtx);
    expect(reply.text).toContain('37 total employees');
    expect(reply.text).toContain('20 active');
    expect(reply.text).toContain('9 active departments');
  });

  it('enforces RBAC by blocking employee accounts from admin audit logs and directory searches', async () => {
    const auditReply = await processAssistantQuery('show audit logs', employeeCtx);
    expect(auditReply.text).toMatch(/restricted to Administrator/i);
    expect(auditLogsApi.list).not.toHaveBeenCalled();

    const searchReply = await processAssistantQuery('find Aarav', employeeCtx);
    expect(searchReply.text).toMatch(/restricted to HR and Administrator/i);
    expect(employeesApi.list).not.toHaveBeenCalled();
  });

  it('searches matching employees live when asked by Admin/HR', async () => {
    vi.mocked(employeesApi.list).mockResolvedValueOnce({
      content: [
        {
          employeeId: 10,
          employeeCode: 'EMP-101',
          firstName: 'Aarav',
          lastName: 'Sharma',
          email: 'aarav.sharma@ems.local',
          phone: '+1-555-0101',
          dateOfBirth: '1994-03-14',
          dateOfJoining: '2026-01-12',
          designation: 'Staff Backend Engineer',
          department: { departmentId: 1, departmentName: 'Engineering', departmentCode: 'ENG' },
          employmentStatus: 'ACTIVE',
          address: null,
          userId: 5,
          createdAt: '2026-12-08T00:00:00Z',
          updatedAt: '2026-12-08T00:00:00Z',
        },
      ],
      page: 0,
      size: 5,
      totalElements: 1,
      totalPages: 1,
      last: true,
    });

    const reply = await processAssistantQuery('find Aarav', adminCtx);
    expect(employeesApi.list).toHaveBeenCalledWith({ search: 'Aarav', size: 5 });
    expect(reply.items?.[0].title).toContain('Aarav Sharma (EMP-101)');
    expect(reply.items?.[0].to).toBe('/employees/10');
  });
});
