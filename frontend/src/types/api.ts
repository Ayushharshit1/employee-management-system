export type RoleName = 'ROLE_ADMIN' | 'ROLE_HR' | 'ROLE_EMPLOYEE';

export type EmploymentStatus = 'ACTIVE' | 'INACTIVE' | 'ON_LEAVE' | 'RESIGNED' | 'TERMINATED';

export type LeaveStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED';

export type LeaveType = 'CASUAL' | 'SICK' | 'EARNED' | 'UNPAID';

export interface ApiResponse<T> {
  success: boolean;
  message: string;
  data: T;
  timestamp: string;
}

export interface ApiErrorPayload {
  success: false;
  message: string;
  errorCode: string;
  path?: string;
  fieldErrors?: Record<string, string> | null;
  timestamp?: string;
}

export interface PageResponse<T> {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
  last: boolean;
}

export interface UserSummary {
  id: number;
  email: string;
  active: boolean;
  roles: RoleName[];
}

export interface AuthResponse {
  accessToken: string;
  refreshToken: string;
  tokenType: string;
  expiresInSeconds: number;
  user: UserSummary;
}

export interface UserResponse {
  id: number;
  email: string;
  active: boolean;
  roles: RoleName[];
  createdAt: string;
  updatedAt: string;
}

export interface DepartmentSummary {
  departmentId: number;
  departmentName: string;
  departmentCode: string;
}

export interface DepartmentResponse {
  departmentId: number;
  departmentName: string;
  departmentCode: string;
  description: string | null;
  active: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface EmployeeResponse {
  employeeId: number;
  employeeCode: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  dateOfBirth: string;
  dateOfJoining: string;
  designation: string;
  department: DepartmentSummary;
  employmentStatus: EmploymentStatus;
  address: string | null;
  userId: number | null;
  createdAt: string;
  updatedAt: string;
}

export interface LeaveRequestResponse {
  leaveRequestId: number;
  employeeId: number;
  employeeCode: string;
  employeeName: string;
  leaveType: LeaveType;
  startDate: string;
  endDate: string;
  numberOfDays: number;
  reason: string;
  status: LeaveStatus;
  reviewedByUserId: number | null;
  reviewedByEmail: string | null;
  reviewerComment: string | null;
  appliedAt: string;
  reviewedAt: string | null;
}

export interface LeaveBalanceResponse {
  leaveType: LeaveType;
  leaveYear: number;
  allocatedDays: number;
  usedDays: number;
  remainingDays: number;
}

export interface EmployeeSummaryReport {
  totalEmployees: number;
  activeEmployees: number;
  inactiveEmployees: number;
  onLeaveEmployees: number;
}

export interface DepartmentEmployeeCount {
  departmentId: number;
  departmentName: string;
  departmentCode: string;
  active: boolean;
  totalEmployees: number;
  activeEmployees: number;
}

export interface LeaveSummaryReport {
  totalRequests: number;
  pendingRequests: number;
  approvedRequests: number;
  rejectedRequests: number;
  cancelledRequests: number;
}

export interface MonthlyLeaveStat {
  month: number;
  totalRequests: number;
  approvedRequests: number;
  pendingRequests: number;
  rejectedRequests: number;
  approvedDays: number;
}

export interface MonthlyLeaveReport {
  year: number;
  months: MonthlyLeaveStat[];
}

export interface MonthlyEmployeeGrowthStat {
  month: number;
  newHires: number;
  cumulativeEmployees: number;
}

export interface MonthlyEmployeeGrowthReport {
  year: number;
  months: MonthlyEmployeeGrowthStat[];
}

export interface AuditLogResponse {
  id: number;
  actorUserId: number | null;
  actorEmail: string;
  action: string;
  targetType: string;
  targetId: string;
  details: string | null;
  createdAt: string;
}
