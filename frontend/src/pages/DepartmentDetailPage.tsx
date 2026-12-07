import { useCallback, useEffect, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, UserPlus } from 'lucide-react';
import { departmentsApi } from '../api/departments';
import { employeesApi } from '../api/employees';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import { LoadingSpinner } from '../components/LoadingSpinner';
import { BooleanBadge, StatusBadge } from '../components/Badge';
import { Modal } from '../components/Modal';
import { EmptyState } from '../components/EmptyState';
import type { DepartmentResponse, EmployeeResponse } from '../types/api';

export function DepartmentDetailPage() {
  const { id } = useParams();
  const departmentId = Number(id);
  const { isPrivileged } = useAuth();
  const { showToast } = useToast();

  const [department, setDepartment] = useState<DepartmentResponse | null>(null);
  const [employees, setEmployees] = useState<EmployeeResponse[]>([]);
  const [allEmployees, setAllEmployees] = useState<EmployeeResponse[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [assignOpen, setAssignOpen] = useState(false);
  const [selectedEmpId, setSelectedEmpId] = useState('');
  const [assigning, setAssigning] = useState(false);

  const loadData = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const dept = await departmentsApi.getById(departmentId);
      setDepartment(dept);
      if (isPrivileged) {
        const [deptEmps, allEmps] = await Promise.all([
          departmentsApi.getEmployees(departmentId, 0, 50),
          employeesApi.list({ page: 0, size: 100 }),
        ]);
        setEmployees(deptEmps.content);
        setAllEmployees(allEmps.content);
      }
    } catch (err) {
      setError(extractApiError(err).message);
    } finally {
      setLoading(false);
    }
  }, [departmentId, isPrivileged]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const handleAssign = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedEmpId) return;
    setAssigning(true);
    try {
      await departmentsApi.assignEmployee(departmentId, Number(selectedEmpId));
      showToast('Employee assigned to department', 'success');
      setAssignOpen(false);
      setSelectedEmpId('');
      void loadData();
    } catch (err) {
      showToast('Assignment failed', 'error', extractApiError(err).message);
    } finally {
      setAssigning(false);
    }
  };

  if (loading) return <LoadingSpinner label="Loading department..." />;
  if (error || !department) {
    return (
      <div className="space-y-4">
        <Link to="/departments" className="inline-flex items-center gap-1.5 text-sm font-medium text-indigo-600">
          <ArrowLeft className="h-4 w-4" /> Back to Departments
        </Link>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-6 text-sm text-rose-700">
          {error || 'Department not found'}
        </div>
      </div>
    );
  }

  const assignableEmployees = allEmployees.filter(
    (emp) => emp.department.departmentId !== departmentId
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <Link
            to="/departments"
            className="rounded-xl border border-slate-200 bg-white p-2 text-slate-600 hover:bg-slate-50 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300"
          >
            <ArrowLeft className="h-4 w-4" />
          </Link>
          <div>
            <div className="flex items-center gap-2.5">
              <h2 className="text-2xl font-bold">{department.departmentName}</h2>
              <BooleanBadge active={department.active} />
            </div>
            <p className="text-sm text-slate-500">
              Code: {department.departmentCode} · {department.description || 'No description'}
            </p>
          </div>
        </div>

        {isPrivileged && department.active && (
          <button
            type="button"
            onClick={() => setAssignOpen(true)}
            className="inline-flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
          >
            <UserPlus className="h-4 w-4" />
            Assign Employee
          </button>
        )}
      </div>

      {isPrivileged ? (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h3 className="mb-4 text-base font-semibold">
            Assigned Employees ({employees.length})
          </h3>
          {employees.length === 0 ? (
            <EmptyState
              title="No employees assigned"
              description="Assign employees to this department using the button above."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
                  <tr>
                    <th className="py-3 pr-4">Employee</th>
                    <th className="py-3 pr-4">Code</th>
                    <th className="py-3 pr-4">Designation</th>
                    <th className="py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
                  {employees.map((emp) => (
                    <tr key={emp.employeeId}>
                      <td className="py-3 pr-4 font-medium">
                        <Link
                          to={`/employees/${emp.employeeId}`}
                          className="hover:text-indigo-600 dark:hover:text-indigo-400"
                        >
                          {emp.firstName} {emp.lastName}
                        </Link>
                      </td>
                      <td className="py-3 pr-4 font-mono text-xs">{emp.employeeCode}</td>
                      <td className="py-3 pr-4">{emp.designation}</td>
                      <td className="py-3">
                        <StatusBadge status={emp.employmentStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      ) : (
        <div className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600 dark:border-slate-800 dark:bg-slate-900 dark:text-slate-300">
          Department roster visibility is restricted to HR and Administrators.
        </div>
      )}

      <Modal
        open={assignOpen}
        onClose={() => setAssignOpen(false)}
        title={`Assign Employee to ${department.departmentName}`}
        maxWidthClass="max-w-md"
      >
        <form onSubmit={handleAssign} className="space-y-4">
          <div>
            <label className="mb-1 block text-xs font-semibold">Select Employee</label>
            <select
              value={selectedEmpId}
              onChange={(e) => setSelectedEmpId(e.target.value)}
              required
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">Choose an employee...</option>
              {assignableEmployees.map((emp) => (
                <option key={emp.employeeId} value={emp.employeeId}>
                  {emp.firstName} {emp.lastName} ({emp.employeeCode} — currently {emp.department.departmentCode})
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setAssignOpen(false)}
              className="rounded-xl border border-slate-300 px-4 py-2 text-sm dark:border-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={assigning || !selectedEmpId}
              className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
            >
              {assigning ? 'Assigning...' : 'Assign'}
            </button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
