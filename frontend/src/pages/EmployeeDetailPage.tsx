import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Mail, Phone, MapPin, Building2, Calendar, Pencil, Plus } from 'lucide-react';
import { employeesApi } from '../api/employees';
import { departmentsApi } from '../api/departments';
import { leavesApi } from '../api/leaves';
import { reportsApi } from '../api/reports';
import { extractApiError } from '../api/client';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { StatusBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { EmployeeFormModal } from './EmployeeFormModal';
import type {
  DepartmentResponse,
  EmployeeResponse,
  LeaveBalanceResponse,
  LeaveRequestResponse,
  LeaveType,
} from '../types/api';
import { formatDate } from '../utils/format';

export function EmployeeDetailPage() {
  const { id } = useParams();
  const employeeId = Number(id);
  const { showToast } = useToast();
  const currentYear = new Date().getFullYear();

  const [employee, setEmployee] = useState<EmployeeResponse | null>(null);
  const [departments, setDepartments] = useState<DepartmentResponse[]>([]);
  const [balances, setBalances] = useState<LeaveBalanceResponse[]>([]);
  const [leaves, setLeaves] = useState<LeaveRequestResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [editOpen, setEditOpen] = useState(false);
  const [allocOpen, setAllocOpen] = useState(false);
  const [allocType, setAllocType] = useState<LeaveType>('CASUAL');
  const [allocDays, setAllocDays] = useState('12');
  const [savingAlloc, setSavingAlloc] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [emp, depts, bal, leavePage] = await Promise.all([
        employeesApi.getById(employeeId),
        departmentsApi.list({ size: 100 }),
        leavesApi.getEmployeeBalances(employeeId, currentYear),
        reportsApi.getEmployeeLeaveHistory(employeeId, 0, 10),
      ]);
      setEmployee(emp);
      setDepartments(depts.content);
      setBalances(bal);
      setLeaves(leavePage.content);
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [employeeId, currentYear]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAllocateBalance = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingAlloc(true);
    try {
      await leavesApi.allocateBalance({
        employeeId,
        leaveType: allocType,
        leaveYear: currentYear,
        allocatedDays: Number(allocDays),
      });
      showToast('Leave balance updated', 'success');
      setAllocOpen(false);
      void loadData();
    } catch (err) {
      showToast('Update failed', 'error', extractApiError(err).message);
    } finally {
      setSavingAlloc(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading employee profile..." />;
  if (error || !employee) {
    return (
      <div className="space-y-4">
        <Link to="/employees" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Back to Employees
        </Link>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300">
          {error || 'Employee not found'}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/employees"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-2xl font-bold text-slate-900 dark:text-white">
                {employee.firstName} {employee.lastName}
              </h2>
              <StatusBadge status={employee.employmentStatus} />
            </div>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {employee.designation} · {employee.employeeCode}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={() => setEditOpen(true)}
          className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Pencil className="h-4 w-4" />
          Edit Employee
        </button>
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-semibold">Profile Details</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Mail className="h-4 w-4 text-slate-400" />
              <span>{employee.email}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Phone className="h-4 w-4 text-slate-400" />
              <span>{employee.phone}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Building2 className="h-4 w-4 text-slate-400" />
              <span>
                {employee.department.departmentName} ({employee.department.departmentCode})
              </span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span>Joined {formatDate(employee.dateOfJoining)}</span>
            </div>
            <div className="flex items-center gap-2.5 text-slate-600 dark:text-slate-300">
              <Calendar className="h-4 w-4 text-slate-400" />
              <span>Born {formatDate(employee.dateOfBirth)}</span>
            </div>
            <div className="flex items-start gap-2.5 text-slate-600 dark:text-slate-300">
              <MapPin className="mt-0.5 h-4 w-4 text-slate-400" />
              <span>{employee.address || 'No address on file'}</span>
            </div>
          </dl>
        </div>

        <div className="space-y-6 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <div className="mb-4 flex items-center justify-between">
              <h3 className="text-base font-semibold">Leave Balances ({currentYear})</h3>
              <button
                type="button"
                onClick={() => setAllocOpen(true)}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-300 px-3 py-1.5 text-xs font-semibold hover:bg-slate-50 dark:border-slate-700 dark:hover:bg-slate-800"
              >
                <Plus className="h-3.5 w-3.5" />
                Allocate Quota
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-3">
              {balances.map((b) => (
                <div
                  key={b.leaveType}
                  className="rounded-xl border border-slate-200 bg-slate-50 p-4 dark:border-slate-800 dark:bg-slate-950/60"
                >
                  <p className="text-xs font-semibold text-slate-500">{b.leaveType}</p>
                  <p className="mt-1 text-2xl font-bold">{b.remainingDays} d</p>
                  <p className="mt-1 text-xs text-slate-500">
                    Used {b.usedDays} / {b.allocatedDays}
                  </p>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
            <h3 className="mb-4 text-base font-semibold">Leave History</h3>
            {leaves.length === 0 ? (
              <p className="text-sm text-slate-500">No leave requests submitted by this employee.</p>
            ) : (
              <div className="divide-y divide-slate-200 dark:divide-slate-800">
                {leaves.map((lr) => (
                  <div key={lr.leaveRequestId} className="flex items-center justify-between py-3">
                    <div>
                      <p className="text-sm font-medium">
                        {lr.leaveType} · {lr.numberOfDays} day(s)
                      </p>
                      <p className="text-xs text-slate-500">
                        {formatDate(lr.startDate)} → {formatDate(lr.endDate)} · {lr.reason}
                      </p>
                    </div>
                    <StatusBadge status={lr.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      <EmployeeFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        departments={departments}
        employee={employee}
        onSaved={loadData}
      />

      <Modal
        open={allocOpen}
        onClose={() => setAllocOpen(false)}
        title="Allocate Annual Leave Quota"
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAllocateBalance} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Leave Type</label>
            <select
              value={allocType}
              onChange={(e) => setAllocType(e.target.value as LeaveType)}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="CASUAL">CASUAL</option>
              <option value="SICK">SICK</option>
              <option value="EARNED">EARNED</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Allocated Days ({currentYear})</label>
            <input
              type="number"
              step="0.5"
              min="0"
              value={allocDays}
              onChange={(e) => setAllocDays(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            />
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAllocOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={savingAlloc}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {savingAlloc ? 'Updating...' : 'Save Quota'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
