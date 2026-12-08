import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  LayoutDashboard,
  Users,
  Building2,
  CalendarClock,
  BarChart3,
  FileSearch,
  ShieldCheck,
  Settings,
  UserCircle,
  LogOut,
  Sun,
  Moon,
  Menu,
  X,
  BriefcaseBusiness,
  ChevronDown,
  Activity,
  KeyRound,
  UserPlus,
  RefreshCw,
  PanelLeftClose,
  PanelLeftOpen,
} from 'lucide-react';
import { API_BASE_URL } from '../api/client';
import { leavesApi } from '../api/leaves';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { useToast } from '../context/ToastContext';
import { AssistantChatbot } from './AssistantChatbot';
import { formatRoleLabel } from '../utils/format';
import { getRouteTitle } from '../utils/routeTitle';

interface NavItem {
  to: string;
  label: string;
  icon: React.ReactNode;
  visible: boolean;
  badge?: number;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const SIDEBAR_COLLAPSED_KEY = 'ems_sidebar_collapsed';

function readStoredSidebarCollapsed(): boolean {
  try {
    return localStorage.getItem(SIDEBAR_COLLAPSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function AppLayout() {
  const { user, isAdmin, isPrivileged, logout } = useAuth();
  const { theme, toggleTheme } = useTheme();
  const { showToast } = useToast();
  const navigate = useNavigate();
  const location = useLocation();
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState<boolean>(readStoredSidebarCollapsed);
  const [pendingLeaveCount, setPendingLeaveCount] = useState<number>(0);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [apiMenuOpen, setApiMenuOpen] = useState(false);
  const [apiState, setApiState] = useState<'UP' | 'CHECKING' | 'DOWN'>('UP');
  const [apiLatencyMs, setApiLatencyMs] = useState<number | null>(null);
  const [apiCheckedAt, setApiCheckedAt] = useState<string | null>(null);
  const userMenuRef = useRef<HTMLDivElement | null>(null);
  const apiMenuRef = useRef<HTMLDivElement | null>(null);

  const healthUrl = `${API_BASE_URL.replace(/\/api\/v1\/?$/, '')}/actuator/health`;

  const toggleSidebarCollapsed = useCallback(() => {
    setSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(SIDEBAR_COLLAPSED_KEY, String(next));
      } catch {
        // Ignore storage write errors in restricted browsing modes.
      }
      return next;
    });
  }, []);

  const refreshSidebarIndicators = useCallback(async () => {
    if (import.meta.env.MODE === 'test' || !isPrivileged) return;
    try {
      const pending = await leavesApi.listPending(0, 1);
      setPendingLeaveCount(pending.totalElements ?? 0);
    } catch {
      // Ignore background badge refresh errors to keep navigation unobtrusive.
    }
  }, [isPrivileged]);

  const checkApiHealth = useCallback(async () => {
    if (import.meta.env.MODE === 'test') return;
    setApiState('CHECKING');
    const started = performance.now();
    try {
      const res = await fetch(healthUrl, { cache: 'no-store' });
      const elapsed = Math.max(1, Math.round(performance.now() - started));
      setApiLatencyMs(elapsed);
      setApiCheckedAt(new Date().toLocaleTimeString());
      if (res.ok) {
        const json = (await res.json()) as { status?: string };
        setApiState(json.status === 'UP' ? 'UP' : 'DOWN');
      } else {
        setApiState('DOWN');
      }
    } catch {
      setApiLatencyMs(null);
      setApiCheckedAt(new Date().toLocaleTimeString());
      setApiState('DOWN');
    }
  }, [healthUrl]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem('ems_workspace_prefs');
      if (raw) {
        const parsed = JSON.parse(raw) as { compactTables?: boolean };
        document.documentElement.dataset.density = parsed.compactTables ? 'compact' : 'comfortable';
      }
    } catch {
      // Ignore invalid local preferences.
    }
    void checkApiHealth();
    void refreshSidebarIndicators();
    const interval = window.setInterval(() => {
      void checkApiHealth();
      void refreshSidebarIndicators();
    }, 30000);
    return () => window.clearInterval(interval);
  }, [checkApiHealth, refreshSidebarIndicators]);

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'b') {
        const target = event.target as HTMLElement | null;
        if (target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(target.tagName)) return;
        event.preventDefault();
        toggleSidebarCollapsed();
      }
    };
    document.addEventListener('keydown', handleShortcut);
    return () => document.removeEventListener('keydown', handleShortcut);
  }, [toggleSidebarCollapsed]);

  useEffect(() => {
    if (!userMenuOpen && !apiMenuOpen && !sidebarOpen) return;
    const handleClickOutside = (event: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(event.target as Node)) {
        setUserMenuOpen(false);
      }
      if (apiMenuRef.current && !apiMenuRef.current.contains(event.target as Node)) {
        setApiMenuOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setUserMenuOpen(false);
        setApiMenuOpen(false);
        setSidebarOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEscape);
    };
  }, [userMenuOpen, apiMenuOpen, sidebarOpen]);

  const currentRouteTitle = getRouteTitle(location.pathname);

  const navSections: NavSection[] = [
    {
      title: 'Workforce',
      items: [
        {
          to: '/',
          label: 'Overview',
          icon: <LayoutDashboard className="h-4 w-4 shrink-0" />,
          visible: true,
        },
        {
          to: '/employees',
          label: 'Employees',
          icon: <Users className="h-4 w-4 shrink-0" />,
          visible: isPrivileged,
        },
        {
          to: '/departments',
          label: 'Departments',
          icon: <Building2 className="h-4 w-4 shrink-0" />,
          visible: true,
        },
        {
          to: '/leaves',
          label: 'Leave Management',
          icon: <CalendarClock className="h-4 w-4 shrink-0" />,
          visible: true,
          badge: pendingLeaveCount > 0 ? pendingLeaveCount : undefined,
        },
      ],
    },
    {
      title: 'Analytics & Governance',
      items: [
        {
          to: '/reports',
          label: 'Reports',
          icon: <BarChart3 className="h-4 w-4 shrink-0" />,
          visible: isPrivileged,
        },
        {
          to: '/audit-logs',
          label: 'Audit Logs',
          icon: <FileSearch className="h-4 w-4 shrink-0" />,
          visible: isAdmin,
        },
        {
          to: '/users',
          label: 'User Management',
          icon: <ShieldCheck className="h-4 w-4 shrink-0" />,
          visible: isAdmin,
        },
        {
          to: '/access-requests',
          label: 'Access Requests',
          icon: <UserPlus className="h-4 w-4 shrink-0" />,
          visible: isAdmin,
        },
        {
          to: '/login-activity',
          label: 'Login Activity',
          icon: <KeyRound className="h-4 w-4 shrink-0" />,
          visible: isAdmin,
        },
        {
          to: '/user-activity',
          label: 'User Activity',
          icon: <Activity className="h-4 w-4 shrink-0" />,
          visible: isAdmin,
        },
      ],
    },
    {
      title: 'Account & System',
      items: [
        {
          to: '/settings',
          label: 'Settings',
          icon: <Settings className="h-4 w-4 shrink-0" />,
          visible: true,
        },
        {
          to: '/profile',
          label: 'Profile',
          icon: <UserCircle className="h-4 w-4 shrink-0" />,
          visible: true,
        },
      ],
    },
  ];

  const handleLogout = async () => {
    await logout();
    showToast('Signed out successfully', 'info');
    navigate('/login', { replace: true });
  };

  const renderNavLinks = (closeMobile = false, collapsed = false) => (
    <nav
      className={`flex-1 overflow-y-auto overflow-x-hidden py-4 ${collapsed ? 'space-y-3 px-2.5' : 'space-y-5 px-3'}`}
      aria-label="Sidebar Navigation"
    >
      {navSections.map((section, idx) => {
        const visibleItems = section.items.filter((item) => item.visible);
        if (visibleItems.length === 0) return null;
        return (
          <div key={section.title} className="space-y-1">
            {collapsed ? (
              idx > 0 && <div className="mx-2 my-2 border-t border-slate-200 dark:border-slate-800" />
            ) : (
              <p className="px-3 pb-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 dark:text-slate-500">
                {section.title}
              </p>
            )}
            {visibleItems.map((item) => {
              const titleText =
                item.badge && item.badge > 0 ? `${item.label} (${item.badge} pending)` : item.label;
              return (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.to === '/'}
                  aria-label={item.label}
                  title={collapsed ? titleText : undefined}
                  onClick={() => closeMobile && setSidebarOpen(false)}
                  className={({ isActive }) =>
                    `relative flex items-center rounded-xl text-sm font-medium transition-all ${
                      collapsed ? 'justify-center px-0 py-2.5' : 'justify-between gap-3 px-3.5 py-2.5'
                    } ${
                      isActive
                        ? 'bg-indigo-600 text-white shadow-sm shadow-indigo-600/25'
                        : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-white'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="flex min-w-0 items-center gap-3">
                        {item.icon}
                        {!collapsed && <span className="truncate">{item.label}</span>}
                      </span>
                      {!collapsed && item.badge !== undefined && item.badge > 0 && (
                        <span
                          aria-hidden="true"
                          className={`rounded-full px-1.5 py-0.5 text-[10px] font-bold leading-none ${
                            isActive
                              ? 'bg-white/20 text-white'
                              : 'bg-amber-100 text-amber-700 dark:bg-amber-950/70 dark:text-amber-300'
                          }`}
                        >
                          {item.badge}
                        </span>
                      )}
                      {collapsed && item.badge !== undefined && item.badge > 0 && (
                        <span
                          aria-hidden="true"
                          className="absolute right-2.5 top-2 h-2 w-2 rounded-full bg-amber-400 ring-2 ring-white dark:ring-slate-900"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              );
            })}
          </div>
        );
      })}
    </nav>
  );

  return (
    <div className="flex min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Desktop Sidebar */}
      <aside
        data-collapsed={sidebarCollapsed ? 'true' : 'false'}
        className={`hidden shrink-0 flex-col border-r border-slate-200 bg-white transition-[width] duration-200 ease-out dark:border-slate-800 dark:bg-slate-900/95 lg:sticky lg:top-0 lg:flex lg:h-screen ${
          sidebarCollapsed ? 'w-[76px]' : 'w-64'
        }`}
      >
        <div
          className={`flex h-16 items-center border-b border-slate-200 dark:border-slate-800 ${
            sidebarCollapsed ? 'justify-center px-2' : 'justify-between px-4'
          }`}
        >
          {sidebarCollapsed ? (
            <Link
              to="/"
              title="Enterprise EMS — Overview"
              className="flex items-center justify-center rounded-xl p-1 transition-opacity hover:opacity-90"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
                <BriefcaseBusiness className="h-5 w-5" />
              </div>
            </Link>
          ) : (
            <Link
              to="/"
              title="Enterprise EMS — Overview"
              className="flex min-w-0 items-center gap-2.5 rounded-xl transition-opacity hover:opacity-90"
            >
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-indigo-600 text-white shadow-sm shadow-indigo-600/20">
                <BriefcaseBusiness className="h-5 w-5" />
              </div>
              <div className="min-w-0">
                <p className="truncate text-sm font-bold leading-none text-slate-900 dark:text-white">
                  Enterprise EMS
                </p>
                <p className="mt-1 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
                  Workforce Suite
                </p>
              </div>
            </Link>
          )}
        </div>

        {renderNavLinks(false, sidebarCollapsed)}

        <div className="border-t border-slate-200 p-3 dark:border-slate-800">
          {!sidebarCollapsed && (
            <div className="mb-2 flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 text-[11px] dark:bg-slate-800/60">
              <span className="truncate font-semibold text-slate-600 dark:text-slate-300">
                {user?.roles?.map(formatRoleLabel).join(', ') || 'Member'}
              </span>
              <kbd className="rounded border border-slate-200 bg-white px-1.5 py-0.5 font-mono text-[10px] text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-500">
                ⌘B
              </kbd>
            </div>
          )}
          <button
            type="button"
            onClick={handleLogout}
            title={sidebarCollapsed ? 'Logout' : undefined}
            aria-label="Logout"
            className={`flex w-full items-center rounded-xl text-sm font-medium text-rose-600 transition-colors hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40 ${
              sidebarCollapsed ? 'justify-center px-0 py-2.5' : 'gap-3 px-3.5 py-2.5'
            }`}
          >
            <LogOut className="h-4 w-4 shrink-0" />
            {!sidebarCollapsed && <span>Logout</span>}
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {sidebarOpen && (
        <div className="fixed inset-0 z-[60] flex lg:hidden">
          <div
            className="fixed inset-0 bg-slate-950/60 backdrop-blur-xs"
            onClick={() => setSidebarOpen(false)}
          />
          <aside className="relative z-10 flex w-72 flex-col bg-white shadow-2xl dark:bg-slate-900">
            <div className="flex h-16 items-center justify-between border-b border-slate-200 px-5 dark:border-slate-800">
              <Link
                to="/"
                onClick={() => setSidebarOpen(false)}
                className="flex items-center gap-2.5"
              >
                <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-indigo-600 text-white">
                  <BriefcaseBusiness className="h-4 w-4" />
                </div>
                <span className="text-sm font-bold">Enterprise EMS</span>
              </Link>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                aria-label="Close navigation menu"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            {renderNavLinks(true, false)}
            <div className="border-t border-slate-200 p-3 dark:border-slate-800">
              <button
                type="button"
                onClick={handleLogout}
                className="flex w-full items-center gap-3 rounded-xl px-3.5 py-2.5 text-sm font-medium text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
              >
                <LogOut className="h-4 w-4" />
                <span>Logout</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-16 items-center justify-between border-b border-slate-200 bg-white/90 px-4 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800 lg:hidden"
              aria-label="Open navigation menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              aria-expanded={!sidebarCollapsed}
              aria-label={sidebarCollapsed ? 'Expand navigation sidebar' : 'Collapse navigation sidebar'}
              title={`${sidebarCollapsed ? 'Expand' : 'Collapse'} sidebar (⌘B / Ctrl+B)`}
              className="hidden items-center justify-center rounded-lg border border-slate-200 bg-slate-50 p-1.5 text-slate-600 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:bg-slate-800/70 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-white lg:inline-flex"
            >
              {sidebarCollapsed ? (
                <PanelLeftOpen className="h-4 w-4" />
              ) : (
                <PanelLeftClose className="h-4 w-4" />
              )}
            </button>
            <div className="hidden items-center gap-3 sm:flex">
              <div className="flex items-center gap-2 text-sm">
                <h1 className="font-semibold text-slate-900 dark:text-white">
                  Enterprise EMS
                </h1>
                <span className="text-slate-300 dark:text-slate-700">/</span>
                <span className="font-medium text-slate-500 dark:text-slate-400">
                  {currentRouteTitle}
                </span>
              </div>

              <div className="relative" ref={apiMenuRef}>
                <button
                  type="button"
                  onClick={() => setApiMenuOpen((open) => !open)}
                  aria-expanded={apiMenuOpen}
                  aria-label="Inspect live API status"
                  title="Spring Boot + MySQL real-time health status"
                  className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium transition-colors ${
                    apiState === 'DOWN'
                      ? 'border-rose-200 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-900/60 dark:bg-rose-950/50 dark:text-rose-300'
                      : 'border-emerald-200 bg-emerald-50 text-emerald-700 hover:bg-emerald-100 dark:border-emerald-900/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80'
                  }`}
                >
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      apiState === 'DOWN' ? 'bg-rose-500' : 'bg-emerald-500'
                    }`}
                  />
                  <span>
                    {apiState === 'DOWN'
                      ? 'API Offline'
                      : apiLatencyMs !== null
                      ? `Live API · ${apiLatencyMs}ms`
                      : 'Live API'}
                  </span>
                </button>

                {apiMenuOpen && (
                  <div
                    role="dialog"
                    aria-label="Live API connection details"
                    className="absolute left-0 z-50 mt-2 w-72 overflow-hidden rounded-2xl border border-slate-200 bg-white p-4 shadow-xl dark:border-slate-800 dark:bg-slate-900"
                  >
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <Activity className="h-4 w-4 text-emerald-500" />
                        <span className="text-xs font-bold text-slate-900 dark:text-white">
                          Spring Boot + MySQL Status
                        </span>
                      </div>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-semibold ${
                          apiState === 'DOWN'
                            ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                            : 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300'
                        }`}
                      >
                        {apiState}
                      </span>
                    </div>

                    <p className="mt-2 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                      Confirms dashboards, tables, and charts are reading real database state from{' '}
                      <code className="font-mono text-[11px]">{API_BASE_URL}</code> (no mock datasets).
                    </p>

                    <div className="mt-3 grid grid-cols-2 gap-2 rounded-xl border border-slate-100 bg-slate-50/80 p-2.5 text-[11px] dark:border-slate-800 dark:bg-slate-950/50">
                      <div>
                        <p className="text-slate-400">Latency</p>
                        <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {apiLatencyMs !== null ? `${apiLatencyMs} ms` : '—'}
                        </p>
                      </div>
                      <div>
                        <p className="text-slate-400">Checked</p>
                        <p className="font-mono font-semibold text-slate-800 dark:text-slate-200">
                          {apiCheckedAt ?? 'Just now'}
                        </p>
                      </div>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => void checkApiHealth()}
                        className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
                      >
                        <RefreshCw
                          className={`h-3 w-3 ${apiState === 'CHECKING' ? 'animate-spin' : ''}`}
                        />
                        Ping Now
                      </button>
                      <Link
                        to="/settings"
                        onClick={() => setApiMenuOpen(false)}
                        className="rounded-xl bg-indigo-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-indigo-700"
                      >
                        Full Diagnostics →
                      </Link>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={toggleTheme}
              className="rounded-xl border border-slate-200 bg-slate-50 p-2 text-slate-600 transition-colors hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
              aria-label="Toggle dark mode"
              title={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>

            <div className="relative" ref={userMenuRef}>
              <button
                type="button"
                onClick={() => setUserMenuOpen((open) => !open)}
                aria-expanded={userMenuOpen}
                aria-haspopup="menu"
                aria-label="Open account menu"
                className="flex items-center gap-2.5 rounded-xl border border-slate-200 bg-slate-50 px-3 py-1.5 transition-colors hover:border-indigo-300 hover:bg-white dark:border-slate-700 dark:bg-slate-800/80 dark:hover:border-indigo-700 dark:hover:bg-slate-800"
              >
                <div className="flex h-7 w-7 items-center justify-center rounded-full bg-indigo-600 text-xs font-bold text-white">
                  {user?.email?.charAt(0).toUpperCase() ?? 'U'}
                </div>
                <div className="hidden text-left sm:block">
                  <p className="text-xs font-semibold leading-tight text-slate-900 dark:text-white">
                    {user?.email}
                  </p>
                  <p className="text-[11px] font-medium text-indigo-600 dark:text-indigo-400">
                    {user?.roles.map(formatRoleLabel).join(', ')}
                  </p>
                </div>
                <ChevronDown
                  className={`hidden h-3.5 w-3.5 text-slate-400 transition-transform sm:block ${
                    userMenuOpen ? 'rotate-180' : ''
                  }`}
                />
              </button>

              {userMenuOpen && (
                <div
                  role="menu"
                  aria-label="Account menu"
                  className="absolute right-0 z-50 mt-2 w-64 origin-top-right overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900"
                >
                  <div className="border-b border-slate-100 bg-slate-50/70 px-4 py-3 dark:border-slate-800 dark:bg-slate-950/60">
                    <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                      {user?.email}
                    </p>
                    <p className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                      User ID #{user?.id} · {user?.roles.map(formatRoleLabel).join(', ')}
                    </p>
                  </div>

                  <div className="p-1.5">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/profile');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <UserCircle className="h-4 w-4 text-indigo-500" />
                      My Profile
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        navigate('/settings');
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      <Settings className="h-4 w-4 text-slate-500" />
                      Workspace Settings
                    </button>

                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            navigate('/users');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <ShieldCheck className="h-4 w-4 text-violet-500" />
                          User Management
                        </button>
                        <button
                          type="button"
                          role="menuitem"
                          onClick={() => {
                            setUserMenuOpen(false);
                            navigate('/audit-logs');
                          }}
                          className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                        >
                          <FileSearch className="h-4 w-4 text-sky-500" />
                          Security Audit Logs
                        </button>
                      </>
                    )}
                  </div>

                  <div className="border-t border-slate-100 p-1.5 dark:border-slate-800">
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        toggleTheme();
                        setUserMenuOpen(false);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:text-slate-200 dark:hover:bg-slate-800"
                    >
                      {theme === 'dark' ? (
                        <Sun className="h-4 w-4 text-amber-500" />
                      ) : (
                        <Moon className="h-4 w-4 text-indigo-500" />
                      )}
                      {theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
                    </button>

                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        void handleLogout();
                      }}
                      className="flex w-full items-center gap-2.5 rounded-xl px-3 py-2 text-xs font-semibold text-rose-600 hover:bg-rose-50 dark:text-rose-400 dark:hover:bg-rose-950/40"
                    >
                      <LogOut className="h-4 w-4" />
                      Sign Out
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="flex-1 p-4 pb-20 sm:p-6 sm:pb-20 lg:px-8 lg:py-7 lg:pb-20">
          <div className="mx-auto max-w-[1600px]">
            <Outlet />
          </div>
        </main>
      </div>
      <AssistantChatbot />
    </div>
  );
}
