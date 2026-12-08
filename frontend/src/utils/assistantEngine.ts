import { API_BASE_URL, extractApiError } from '../api/client';
import { auditLogsApi } from '../api/auditLogs';
import { departmentsApi } from '../api/departments';
import { employeesApi } from '../api/employees';
import { leavesApi } from '../api/leaves';
import { reportsApi } from '../api/reports';
import { usersApi } from '../api/users';
import type { UserSummary } from '../types/api';
import { formatDate, formatRoleLabel } from './format';

export interface AssistantActionLink {
  label: string;
  to: string;
}

export interface AssistantDetailItem {
  title: string;
  subtitle: string;
  badge?: string;
  to?: string;
}

export interface AssistantReply {
  text: string;
  items?: AssistantDetailItem[];
  links?: AssistantActionLink[];
}

export interface AssistantContext {
  user: UserSummary | null;
  isAdmin: boolean;
  isPrivileged: boolean;
}

function extractSearchTerm(input: string): string {
  const codeMatch = input.match(/\b([A-Z]{2,5}-\d{2,6})\b/i);
  if (codeMatch) return codeMatch[1];

  const cleaned = input
    .replace(
      /^(find|search|lookup|look up|who is|show employee|show me|employee|staff)\b/i,
      ''
    )
    .replace(/\b(employee|record|profile|details|info|please)\b/gi, '')
    .trim();
  return cleaned;
}

async function handleHealthQuery(): Promise<AssistantReply> {
  const healthUrl = `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/actuator/health`;
  const started = performance.now();
  try {
    const res = await fetch(healthUrl, { cache: 'no-store' });
    const latency = Math.max(1, Math.round(performance.now() - started));
    if (!res.ok) {
      return {
        text: `Backend health probe returned HTTP ${res.status} (${latency} ms).`,
        links: [{ label: 'Open System Diagnostics', to: '/settings' }],
      };
    }
    const json = (await res.json()) as { status?: string };
    return {
      text: `Spring Boot backend is ${json.status ?? 'UP'} and reachable in ${latency} ms via ${API_BASE_URL}.`,
      links: [{ label: 'View Diagnostics', to: '/settings' }],
    };
  } catch {
    return {
      text: 'Could not reach /actuator/health right now. Verify the backend container is running.',
      links: [{ label: 'Open Settings', to: '/settings' }],
    };
  }
}

async function handleWorkforceSummary(ctx: AssistantContext): Promise<AssistantReply> {
  if (!ctx.isPrivileged) {
    return {
      text: 'Organization-wide workforce counts are restricted to HR and Administrator roles.',
      links: [{ label: 'Open My Profile', to: '/profile' }],
    };
  }
  const [summary, depts] = await Promise.all([
    reportsApi.getEmployeeSummary(),
    departmentsApi.list({ activeOnly: true, size: 100 }),
  ]);
  return {
    text: `Live MySQL Workforce Summary: ${summary.totalEmployees} total employees (${summary.activeEmployees} active, ${summary.onLeaveEmployees} on leave, ${summary.inactiveEmployees} inactive) across ${depts.totalElements} active departments.`,
    items: [
      { title: 'Active Employees', subtitle: 'Currently active in directory', badge: String(summary.activeEmployees), to: '/employees' },
      { title: 'Active Departments', subtitle: 'Operational organizational units', badge: String(depts.totalElements), to: '/departments' },
    ],
    links: [
      { label: 'Employees Directory', to: '/employees' },
      { label: 'HR Reports', to: '/reports' },
    ],
  };
}

async function handleEmployeeSearch(query: string, ctx: AssistantContext): Promise<AssistantReply> {
  if (!ctx.isPrivileged) {
    return {
      text: 'Directory search is restricted to HR and Administrator accounts.',
      links: [{ label: 'View My Profile', to: '/profile' }],
    };
  }
  const term = extractSearchTerm(query);
  if (!term) {
    return {
      text: 'Include a name, email, or employee code to search — for example: "find Aarav" or "search EMP-101".',
      links: [{ label: 'Open Employees Directory', to: '/employees' }],
    };
  }
  const res = await employeesApi.list({ search: term, size: 5 });
  if (res.content.length === 0) {
    return {
      text: `No employees matched "${term}" in MySQL.`,
      links: [{ label: 'Browse All Employees', to: '/employees' }],
    };
  }
  return {
    text: `Found ${res.totalElements} employee match(es) for "${term}" (showing top ${res.content.length}):`,
    items: res.content.map((e) => ({
      title: `${e.firstName} ${e.lastName} (${e.employeeCode})`,
      subtitle: `${e.designation} · ${e.department.departmentName}`,
      badge: e.employmentStatus,
      to: `/employees/${e.employeeId}`,
    })),
    links: [{ label: 'Open Employees Directory', to: '/employees' }],
  };
}

async function handleLeaveQuery(lower: string, ctx: AssistantContext): Promise<AssistantReply> {
  const year = new Date().getFullYear();
  if (!ctx.isPrivileged || lower.includes('my ')) {
    const link = await employeesApi.getMyLinkStatus();
    if (!link.linked) {
      return {
        text: 'Your account is not linked to an employee record, so personal leave balances do not apply.',
        links: [{ label: 'Open Leave Management', to: '/leaves' }],
      };
    }
    const [balances, myLeaves] = await Promise.all([
      leavesApi.getMyBalances(year),
      leavesApi.listMy(0, 5),
    ]);
    const balSummary = balances
      .map((b) => `${b.leaveType}: ${b.remainingDays}/${b.allocatedDays}d`)
      .join(' · ');
    return {
      text: balances.length > 0
        ? `Your ${year} leave balances: ${balSummary}. You have ${myLeaves.totalElements} leave application(s) on file.`
        : `You have ${myLeaves.totalElements} leave application(s) on file.`,
      items: myLeaves.content.slice(0, 4).map((lr) => ({
        title: `${lr.leaveType} (${lr.numberOfDays}d)`,
        subtitle: `${formatDate(lr.startDate)} → ${formatDate(lr.endDate)}`,
        badge: lr.status,
        to: '/leaves',
      })),
      links: [{ label: 'Open My Leaves', to: '/leaves' }],
    };
  }

  const [summary, pending] = await Promise.all([
    reportsApi.getLeaveSummary(),
    leavesApi.listPending(0, 5),
  ]);
  return {
    text: `Leave Summary: ${summary.pendingRequests} pending, ${summary.approvedRequests} approved, ${summary.rejectedRequests} rejected (${summary.totalRequests} total).`,
    items: pending.content.map((lr) => ({
      title: `${lr.employeeName} (${lr.leaveType} · ${lr.numberOfDays}d)`,
      subtitle: `${formatDate(lr.startDate)} → ${formatDate(lr.endDate)} · ${lr.reason}`,
      badge: lr.status,
      to: '/leaves?tab=pending',
    })),
    links: [{ label: 'Review Pending Leaves', to: '/leaves?tab=pending' }],
  };
}

async function handleDepartmentsQuery(): Promise<AssistantReply> {
  const res = await departmentsApi.list({ activeOnly: true, size: 12 });
  if (res.content.length === 0) {
    return {
      text: 'No active departments are currently configured.',
      links: [{ label: 'Open Departments', to: '/departments' }],
    };
  }
  return {
    text: `There are ${res.totalElements} active organizational department(s):`,
    items: res.content.slice(0, 6).map((d) => ({
      title: `${d.departmentName} (${d.departmentCode})`,
      subtitle: d.description || 'Active organizational unit',
      badge: d.active ? 'ACTIVE' : 'INACTIVE',
      to: `/departments/${d.departmentId}`,
    })),
    links: [{ label: 'View All Departments', to: '/departments' }],
  };
}

async function handleAuditQuery(ctx: AssistantContext): Promise<AssistantReply> {
  if (!ctx.isAdmin) {
    return {
      text: 'Security audit logs are restricted to Administrator accounts.',
    };
  }
  const res = await auditLogsApi.list({ page: 0, size: 5 });
  return {
    text: `Immutable Audit Trail contains ${res.totalElements} recorded event(s). Latest ${res.content.length}:`,
    items: res.content.map((log) => ({
      title: log.action,
      subtitle: `${log.actorEmail} · ${log.details || `${log.targetType} #${log.targetId}`}`,
      to: '/audit-logs',
    })),
    links: [{ label: 'Open Audit Logs', to: '/audit-logs' }],
  };
}

async function handleUsersQuery(ctx: AssistantContext): Promise<AssistantReply> {
  if (!ctx.isAdmin) {
    return {
      text: 'User and RBAC management is restricted to Administrator accounts.',
    };
  }
  const res = await usersApi.list(0, 100);
  const active = res.content.filter((u) => u.active).length;
  return {
    text: `IAM Directory tracks ${res.totalElements} user account(s): ${active} active and ${res.content.length - active} inactive/revoked.`,
    links: [{ label: 'Open User Management', to: '/users' }],
  };
}

async function handleProfileQuery(ctx: AssistantContext): Promise<AssistantReply> {
  const link = await employeesApi.getMyLinkStatus();
  const roles = ctx.user?.roles.map(formatRoleLabel).join(', ') || 'None';
  return {
    text: `Signed in as ${ctx.user?.email ?? 'Unknown'} (User ID #${ctx.user?.id ?? '—'}) with role(s): ${roles}. HR profile status: ${
      link.linked ? `Linked (Employee #${link.employeeId})` : 'Unlinked system account'
    }.`,
    links: [
      { label: 'My Profile', to: '/profile' },
      { label: 'Workspace Settings', to: '/settings' },
    ],
  };
}

export async function processAssistantQuery(
  rawInput: string,
  ctx: AssistantContext
): Promise<AssistantReply> {
  const input = rawInput.trim();
  const lower = input.toLowerCase();

  try {
    if (!input || /\b(help|commands|what can you do|menu|hi|hello)\b/.test(lower)) {
      return {
        text: ctx.isPrivileged
          ? 'Hi! I am your live EMS Assistant. Ask me about workforce headcount, employee lookup (e.g. "find Aarav"), pending leaves, departments, system health, or audit logs.'
          : 'Hi! I am your live EMS Assistant. Ask me about your leave balances, leave requests, active departments, your profile, or system health.',
        links: [
          { label: 'Overview', to: '/' },
          { label: 'Leave Management', to: '/leaves' },
        ],
      };
    }

    if (/\b(health|ping|latency|actuator|mysql|live api|status)\b/.test(lower)) {
      return await handleHealthQuery();
    }

    if (/\b(audit|security log|recent log|trail)\b/.test(lower)) {
      return await handleAuditQuery(ctx);
    }

    if (/\b(user|users|rbac|role|account|accounts)\b/.test(lower) && !/\b(my role|my account)\b/.test(lower)) {
      return await handleUsersQuery(ctx);
    }

    if (/\b(who am i|my profile|my role|my account|permissions)\b/.test(lower)) {
      return await handleProfileQuery(ctx);
    }

    if (/\b(leave|leaves|pending|balance|balances|vacation|sick|casual|earned)\b/.test(lower)) {
      return await handleLeaveQuery(lower, ctx);
    }

    if (/\b(department|departments|unit|units|teams)\b/.test(lower)) {
      return await handleDepartmentsQuery();
    }

    if (
      /\b(summary|headcount|how many|total employees|active employees|workforce|stats|report)\b/.test(
        lower
      )
    ) {
      return await handleWorkforceSummary(ctx);
    }

    if (/\b(find|search|lookup|look up|who is)\b/.test(lower) || /\b[A-Z]{2,5}-\d{2,6}\b/i.test(input)) {
      return await handleEmployeeSearch(input, ctx);
    }

    // Fallback: attempt live employee search if privileged & reasonable query, otherwise show help.
    if (ctx.isPrivileged && input.length >= 2 && input.length <= 40 && !input.includes('?')) {
      return await handleEmployeeSearch(input, ctx);
    }

    return {
      text: 'I can look up live workforce metrics, employees (try "find Aarav" or "EMP-101"), departments, leave queues, audit logs, and backend health.',
      links: [
        { label: 'Overview', to: '/' },
        { label: 'Employees', to: '/employees' },
      ],
    };
  } catch (err) {
    return {
      text: `Unable to complete that live query: ${extractApiError(err).message}`,
    };
  }
}
