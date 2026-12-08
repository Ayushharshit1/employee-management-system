export const PROJECT_NAME = 'Enterprise EMS';

const ROUTE_TITLES: Record<string, string> = {
  '/': 'Overview',
  '/login': 'Sign In',
  '/employees': 'Employees',
  '/departments': 'Departments',
  '/leaves': 'Leave Management',
  '/reports': 'Reports',
  '/audit-logs': 'Audit Logs',
  '/users': 'User Management',
  '/settings': 'Settings',
  '/profile': 'Profile',
};

/** Resolve a concise human-readable section name for the given route pathname. */
export function getRouteTitle(pathname: string): string {
  const normalized = pathname.length > 1 && pathname.endsWith('/') ? pathname.slice(0, -1) : pathname;
  if (ROUTE_TITLES[normalized]) {
    return ROUTE_TITLES[normalized];
  }
  if (normalized.startsWith('/employees/')) {
    return 'Employee Profile';
  }
  if (normalized.startsWith('/departments/')) {
    return 'Department Details';
  }
  return 'Workspace';
}

/** Build the browser tab title with the project name followed by the active page section. */
export function formatBrowserTabTitle(pathname: string): string {
  return `${PROJECT_NAME} · ${getRouteTitle(pathname)}`;
}
