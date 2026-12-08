import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AuthProvider } from './context/AuthContext';
import { ThemeProvider } from './context/ThemeContext';
import { ToastProvider } from './context/ToastContext';
import { ProtectedRoute } from './components/ProtectedRoute';
import { AppLayout } from './components/AppLayout';
import { LoadingSpinner } from './components/LoadingSpinner';
import { LoginPage } from './pages/LoginPage';
import { OverviewPage } from './pages/OverviewPage';
import { formatBrowserTabTitle } from './utils/routeTitle';

const EmployeesPage = lazy(() => import('./pages/EmployeesPage').then((m) => ({ default: m.EmployeesPage })));
const EmployeeDetailPage = lazy(() => import('./pages/EmployeeDetailPage').then((m) => ({ default: m.EmployeeDetailPage })));
const DepartmentsPage = lazy(() => import('./pages/DepartmentsPage').then((m) => ({ default: m.DepartmentsPage })));
const DepartmentDetailPage = lazy(() => import('./pages/DepartmentDetailPage').then((m) => ({ default: m.DepartmentDetailPage })));
const LeavesPage = lazy(() => import('./pages/LeavesPage').then((m) => ({ default: m.LeavesPage })));
const ReportsPage = lazy(() => import('./pages/ReportsPage').then((m) => ({ default: m.ReportsPage })));
const AuditLogsPage = lazy(() => import('./pages/AuditLogsPage').then((m) => ({ default: m.AuditLogsPage })));
const UsersPage = lazy(() => import('./pages/UsersPage').then((m) => ({ default: m.UsersPage })));
const RequestAccessPage = lazy(() =>
  import('./pages/RequestAccessPage').then((m) => ({ default: m.RequestAccessPage }))
);
const AcceptInvitationPage = lazy(() =>
  import('./pages/AcceptInvitationPage').then((m) => ({ default: m.AcceptInvitationPage }))
);
const AdminAccessRequestsPage = lazy(() =>
  import('./pages/AdminAccessRequestsPage').then((m) => ({ default: m.AdminAccessRequestsPage }))
);
const AdminLoginActivityPage = lazy(() =>
  import('./pages/AdminLoginActivityPage').then((m) => ({ default: m.AdminLoginActivityPage }))
);
const AdminUserActivityPage = lazy(() =>
  import('./pages/AdminUserActivityPage').then((m) => ({ default: m.AdminUserActivityPage }))
);
const AdminUserDetailPage = lazy(() =>
  import('./pages/AdminUserDetailPage').then((m) => ({ default: m.AdminUserDetailPage }))
);
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const SettingsPage = lazy(() => import('./pages/SettingsPage').then((m) => ({ default: m.SettingsPage })));

export function AppRoutes() {
  const location = useLocation();

  useEffect(() => {
    document.title = formatBrowserTabTitle(location.pathname);
  }, [location.pathname]);

  return (
    <Suspense fallback={<LoadingSpinner label="Loading module..." />}>
      <Routes>
      <Route path="/login" element={<LoginPage />} />
      <Route path="/request-access" element={<RequestAccessPage />} />
      <Route path="/accept-invitation" element={<AcceptInvitationPage />} />
      <Route
        element={
          <ProtectedRoute>
            <AppLayout />
          </ProtectedRoute>
        }
      >
        <Route path="/" element={<OverviewPage />} />
        <Route
          path="/employees"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN', 'ROLE_HR']}>
              <EmployeesPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/employees/:id"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN', 'ROLE_HR']}>
              <EmployeeDetailPage />
            </ProtectedRoute>
          }
        />
        <Route path="/departments" element={<DepartmentsPage />} />
        <Route path="/departments/:id" element={<DepartmentDetailPage />} />
        <Route path="/leaves" element={<LeavesPage />} />
        <Route
          path="/reports"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN', 'ROLE_HR']}>
              <ReportsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/audit-logs"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
              <AuditLogsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
              <UsersPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/users/:id"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
              <AdminUserDetailPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/access-requests"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
              <AdminAccessRequestsPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/login-activity"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
              <AdminLoginActivityPage />
            </ProtectedRoute>
          }
        />
        <Route
          path="/user-activity"
          element={
            <ProtectedRoute allowedRoles={['ROLE_ADMIN']}>
              <AdminUserActivityPage />
            </ProtectedRoute>
          }
        />
        <Route path="/profile" element={<ProfilePage />} />
        <Route path="/settings" element={<SettingsPage />} />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
    </Suspense>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <ToastProvider>
        <AuthProvider>
          <BrowserRouter>
            <AppRoutes />
          </BrowserRouter>
        </AuthProvider>
      </ToastProvider>
    </ThemeProvider>
  );
}
