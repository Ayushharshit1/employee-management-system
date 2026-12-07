import { useEffect, useState } from 'react';
import { useForm } from 'react-hook-form';
import { z } from 'zod';
import { zodResolver } from '@hookform/resolvers/zod';
import { Modal } from '../components/Modal';
import { employeesApi } from '../api/employees';
import { usersApi } from '../api/users';
import { extractApiError } from '../api/client';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import type { DepartmentResponse, EmployeeResponse, EmploymentStatus, UserResponse } from '../types/api';

const employeeSchema = z
  .object({
    employeeCode: z.string().trim().min(1, 'Employee code is required').max(30),
    firstName: z.string().trim().min(1, 'First name is required').max(80),
    lastName: z.string().trim().min(1, 'Last name is required').max(80),
    email: z.string().trim().email('Valid email is required').max(150),
    phone: z
      .string()
      .trim()
      .regex(/^[+]?[0-9\-\s()]{7,20}$/, 'Phone must be 7-20 digits or + - ( )'),
    dateOfBirth: z.string().min(1, 'Date of birth is required'),
    dateOfJoining: z.string().min(1, 'Date of joining is required'),
    designation: z.string().trim().min(1, 'Designation is required').max(100),
    departmentId: z.number({ message: 'Select a department' }).int().positive('Select a department'),
    employmentStatus: z.enum(['ACTIVE', 'INACTIVE', 'ON_LEAVE', 'RESIGNED', 'TERMINATED']),
    address: z.string().max(255).optional(),
    userId: z.string().optional(),
  })
  .refine((data) => new Date(data.dateOfJoining) > new Date(data.dateOfBirth), {
    message: 'Date of joining must be after date of birth',
    path: ['dateOfJoining'],
  });

type EmployeeFormValues = z.infer<typeof employeeSchema>;

interface EmployeeFormModalProps {
  open: boolean;
  onClose: () => void;
  departments: DepartmentResponse[];
  employee: EmployeeResponse | null;
  onSaved: () => void;
}

function EmployeeFormBody({
  onClose,
  departments,
  employee,
  onSaved,
}: Omit<EmployeeFormModalProps, 'open'>) {
  const { isAdmin } = useAuth();
  const { showToast } = useToast();
  const [serverError, setServerError] = useState<string | null>(null);
  const [users, setUsers] = useState<UserResponse[]>([]);
  const isEditing = Boolean(employee);

  const activeDept = departments.find((d) => d.active) ?? departments[0];

  const {
    register,
    handleSubmit,
    getValues,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<EmployeeFormValues>({
    resolver: zodResolver(employeeSchema),
    defaultValues: employee
      ? {
          employeeCode: employee.employeeCode,
          firstName: employee.firstName,
          lastName: employee.lastName,
          email: employee.email,
          phone: employee.phone,
          dateOfBirth: employee.dateOfBirth,
          dateOfJoining: employee.dateOfJoining,
          designation: employee.designation,
          departmentId: employee.department.departmentId,
          employmentStatus: employee.employmentStatus,
          address: employee.address ?? '',
          userId: employee.userId ? String(employee.userId) : '',
        }
      : {
          employeeCode: '',
          firstName: '',
          lastName: '',
          email: '',
          phone: '',
          dateOfBirth: '1995-01-15',
          dateOfJoining: new Date().toISOString().slice(0, 10),
          designation: '',
          departmentId: activeDept?.departmentId ?? 0,
          employmentStatus: 'ACTIVE',
          address: '',
          userId: '',
        },
  });

  useEffect(() => {
    if (!isAdmin) return;
    usersApi
      .list(0, 100)
      .then((res) => setUsers(res.content))
      .catch(() => setUsers([]));
  }, [isAdmin]);

  useEffect(() => {
    if (employee || departments.length === 0) return;
    if (!getValues('departmentId')) {
      const fallbackDept = departments.find((d) => d.active) ?? departments[0];
      if (fallbackDept) {
        setValue('departmentId', fallbackDept.departmentId, { shouldValidate: true });
      }
    }
  }, [employee, departments, getValues, setValue]);

  const onSubmit = async (values: EmployeeFormValues) => {
    setServerError(null);
    try {
      const parsedUserId = values.userId ? Number(values.userId) : null;
      const payload = {
        ...values,
        address: values.address?.trim() || undefined,
        userId: isAdmin ? parsedUserId : employee?.userId ?? null,
      };
      if (employee) {
        await employeesApi.update(employee.employeeId, {
          ...payload,
          employmentStatus: values.employmentStatus as EmploymentStatus,
        });
        showToast('Employee updated successfully', 'success');
      } else {
        await employeesApi.create(payload);
        showToast('Employee added successfully', 'success');
      }
      onSaved();
      onClose();
    } catch (err) {
      setServerError(extractApiError(err).message);
    }
  };

  return (
    <>
      {serverError && (
        <div className="mb-4 rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-300">
          {serverError}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="grid gap-4 sm:grid-cols-2" noValidate>
        <div>
          <label htmlFor="emp-code" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Employee Code *
          </label>
          <input
            id="emp-code"
            {...register('employeeCode')}
            placeholder="EMP-201"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.employeeCode && (
            <p className="mt-1 text-xs text-rose-600">{errors.employeeCode.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="emp-dept" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Department *
          </label>
          <select
            id="emp-dept"
            {...register('departmentId', { valueAsNumber: true })}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value={0}>Select department</option>
            {departments
              .filter((d) => d.active || d.departmentId === employee?.department.departmentId)
              .map((dept) => (
                <option key={dept.departmentId} value={dept.departmentId}>
                  {dept.departmentName} ({dept.departmentCode})
                </option>
              ))}
          </select>
          {errors.departmentId && (
            <p className="mt-1 text-xs text-rose-600">{errors.departmentId.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="emp-first-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            First Name *
          </label>
          <input
            id="emp-first-name"
            {...register('firstName')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.firstName && (
            <p className="mt-1 text-xs text-rose-600">{errors.firstName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="emp-last-name" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Last Name *
          </label>
          <input
            id="emp-last-name"
            {...register('lastName')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.lastName && (
            <p className="mt-1 text-xs text-rose-600">{errors.lastName.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="emp-email" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Email *
          </label>
          <input
            id="emp-email"
            type="email"
            {...register('email')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.email && <p className="mt-1 text-xs text-rose-600">{errors.email.message}</p>}
        </div>

        <div>
          <label htmlFor="emp-phone" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Phone *
          </label>
          <input
            id="emp-phone"
            {...register('phone')}
            placeholder="+1-555-0199"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.phone && <p className="mt-1 text-xs text-rose-600">{errors.phone.message}</p>}
        </div>

        <div>
          <label htmlFor="emp-dob" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Date of Birth *
          </label>
          <input
            id="emp-dob"
            type="date"
            {...register('dateOfBirth')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.dateOfBirth && (
            <p className="mt-1 text-xs text-rose-600">{errors.dateOfBirth.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="emp-doj" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Date of Joining *
          </label>
          <input
            id="emp-doj"
            type="date"
            {...register('dateOfJoining')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.dateOfJoining && (
            <p className="mt-1 text-xs text-rose-600">{errors.dateOfJoining.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="emp-designation" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Designation *
          </label>
          <input
            id="emp-designation"
            {...register('designation')}
            placeholder="Senior Engineer"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
          {errors.designation && (
            <p className="mt-1 text-xs text-rose-600">{errors.designation.message}</p>
          )}
        </div>

        <div>
          <label htmlFor="emp-status" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Employment Status
          </label>
          <select
            id="emp-status"
            {...register('employmentStatus')}
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          >
            <option value="ACTIVE">ACTIVE</option>
            <option value="ON_LEAVE">ON LEAVE</option>
            <option value="INACTIVE">INACTIVE</option>
            <option value="RESIGNED">RESIGNED</option>
            <option value="TERMINATED">TERMINATED</option>
          </select>
        </div>

        <div className="sm:col-span-2">
          <label htmlFor="emp-address" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Address
          </label>
          <input
            id="emp-address"
            {...register('address')}
            placeholder="Street, City, State"
            className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
          />
        </div>

        {isAdmin && users.length > 0 && (
          <div className="sm:col-span-2">
            <label htmlFor="emp-user" className="mb-1 block text-xs font-semibold text-slate-700 dark:text-slate-300">
              Linked Login Account (Optional, Admin only)
            </label>
            <select
              id="emp-user"
              {...register('userId')}
              className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-950"
            >
              <option value="">No linked user account</option>
              {users.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.email} ({u.active ? 'Active' : 'Inactive'})
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="mt-2 flex justify-end gap-3 sm:col-span-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-200 dark:hover:bg-slate-800"
          >
            Cancel
          </button>
          <button
            type="submit"
            disabled={isSubmitting}
            className="rounded-xl bg-indigo-600 px-5 py-2 text-sm font-semibold text-white hover:bg-indigo-700 disabled:opacity-60"
          >
            {isSubmitting ? 'Saving...' : isEditing ? 'Save Changes' : 'Create Employee'}
          </button>
        </div>
      </form>
    </>
  );
}

export function EmployeeFormModal({
  open,
  onClose,
  departments,
  employee,
  onSaved,
}: EmployeeFormModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title={employee ? 'Edit Employee' : 'Add New Employee'}
      subtitle="All fields are validated against HR backend rules."
      maxWidthClass="max-w-2xl"
    >
      {open && (
        <EmployeeFormBody
          key={employee?.employeeId ?? 'new'}
          onClose={onClose}
          departments={departments}
          employee={employee}
          onSaved={onSaved}
        />
      )}
    </Modal>
  );
}
