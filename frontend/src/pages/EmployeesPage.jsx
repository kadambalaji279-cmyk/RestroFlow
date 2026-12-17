import { useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  CalendarDays,
  CheckCircle2,
  Eye,
  EyeOff,
  Mail,
  Pencil,
  Phone,
  RefreshCw,
  ShieldCheck,
  UserCheck,
  UserCog,
  UserPlus,
  UserX,
  Users,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import {
  Avatar,
  ErrorState,
  PageHeader,
  Skeleton,
  Toggle,
} from '../components/ui/Primitives';
import { formatDate, formatNumber } from '../utils/format';

const ROLE_OPTIONS = [
  {
    value: 'STAFF',
    label: 'Staff',
    icon: UserCheck,
    hint: 'Operations only',
    description:
      'View menu, take orders, manage tables, generate bills and collect payments. Admin pages stay hidden and protected.',
    activeClass: 'border-sky-400 bg-sky-50 ring-2 ring-sky-500/20',
    iconActive: 'bg-sky-500 text-white',
  },
  {
    value: 'ADMIN',
    label: 'Admin',
    icon: ShieldCheck,
    hint: 'Full access',
    description:
      'Everything Staff can do, plus inventory, reports, employees, menu & category management, settings and deletions.',
    activeClass: 'border-brand-400 bg-brand-50 ring-2 ring-brand-500/20',
    iconActive: 'bg-brand-600 text-white',
  },
];

const EMPTY_FORM = { name: '', email: '', phone: '', role: 'STAFF', password: '', active: true };

/* ------------------------------------------------------------------ */
/* Add / edit employee modal                                           */
/* ------------------------------------------------------------------ */
function EmployeeFormModal({ open, onClose, employee, onSaved }) {
  const toast = useToast();
  const navigate = useNavigate();
  const { user, updateUser } = useAuth();
  const editing = Boolean(employee?.id);
  const isSelf = editing && employee.id === user?.id;

  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      employee
        ? {
            name: employee.name || '',
            email: employee.email || '',
            phone: employee.phone || '',
            role: employee.role || 'STAFF',
            password: '',
            active: Boolean(employee.active),
          }
        : EMPTY_FORM
    );
    setErrors({});
    setSubmitError('');
    setSaving(false);
    setShowPassword(false);
  }, [open, employee]);

  const set = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Full name is required';
    else if (form.name.trim().length > 120) next.name = 'Name cannot exceed 120 characters';
    if (!form.email.trim()) next.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address';
    if (form.phone.trim().length > 20) next.phone = 'Phone cannot exceed 20 characters';
    if (!form.role) next.role = 'Choose a role';
    if (!editing) {
      if (!form.password) next.password = 'A password is required for new employees';
      else if (form.password.length < 8) next.password = 'Password must be at least 8 characters';
      else if (form.password.length > 72) next.password = 'Password cannot exceed 72 characters';
    } else if (form.password) {
      if (form.password.length < 8) next.password = 'Password must be at least 8 characters';
      else if (form.password.length > 72) next.password = 'Password cannot exceed 72 characters';
    }
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate() || saving) return;
    setSaving(true);
    try {
      let data;
      if (editing) {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password ? form.password : null,
          role: form.role,
          phone: form.phone.trim() || null,
          active: form.active,
        };
        ({ data } = await api.put(`/users/${employee.id}`, payload));
      } else {
        const payload = {
          name: form.name.trim(),
          email: form.email.trim(),
          password: form.password,
          role: form.role,
          phone: form.phone.trim() || null,
        };
        ({ data } = await api.post('/users', payload));
      }

      if (isSelf) {
        updateUser(data);
        toast.success('Your profile was updated.');
        onSaved?.(data, editing);
        onClose?.();
        if (data.role !== 'ADMIN') navigate('/dashboard');
        return;
      }

      toast.success(
        editing
          ? `“${data.name}” was updated.`
          : `“${data.name}” was added as ${data.role === 'ADMIN' ? 'an admin' : 'staff'}.`
      );
      onSaved?.(data, editing);
      onClose?.();
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to save the employee account.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={editing ? `Edit ${employee?.name || 'Employee'}` : 'Add Employee'}
      description={
        editing
          ? 'Update profile details, role, password or account status.'
          : 'Create an account so a team member can sign in to RestroFlow.'
      }
      icon={editing ? UserCog : UserPlus}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="employee-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Employee'}
          </button>
        </>
      }
    >
      <form id="employee-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {submitError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">
            {submitError}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="emp-name">
              Full name <span className="text-rose-500">*</span>
            </label>
            <input
              id="emp-name"
              className={`input ${errors.name ? 'input-error' : ''}`}
              value={form.name}
              onChange={set('name')}
              maxLength={120}
              placeholder="e.g. Priya Sharma"
              autoFocus
            />
            {errors.name && <p className="error-text">{errors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="emp-phone">
              Phone <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="emp-phone"
              className={`input ${errors.phone ? 'input-error' : ''}`}
              value={form.phone}
              onChange={set('phone')}
              maxLength={20}
              placeholder="e.g. +91 98765 43210"
            />
            {errors.phone && <p className="error-text">{errors.phone}</p>}
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="emp-email">
              Email address <span className="text-rose-500">*</span>
            </label>
            <input
              id="emp-email"
              type="email"
              className={`input ${errors.email ? 'input-error' : ''}`}
              value={form.email}
              onChange={set('email')}
              maxLength={160}
              placeholder="name@restroflow.com"
              autoComplete="off"
            />
            {errors.email ? (
              <p className="error-text">{errors.email}</p>
            ) : (
              <p className="hint">Used to sign in. Emails are stored in lowercase and must be unique.</p>
            )}
          </div>
        </div>

        <div>
          <p className="label">
            Role <span className="text-rose-500">*</span>
          </p>
          <div className="grid gap-2.5 sm:grid-cols-2">
            {ROLE_OPTIONS.map((r) => {
              const Icon = r.icon;
              const active = form.role === r.value;
              return (
                <button
                  key={r.value}
                  type="button"
                  onClick={() => setForm((prev) => ({ ...prev, role: r.value }))}
                  className={`flex items-start gap-3 rounded-xl border p-3.5 text-left transition-all active:scale-[.99] ${
                    active ? r.activeClass : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl ${
                      active ? r.iconActive : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon className="h-[18px] w-[18px]" />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-sm font-bold text-slate-900">
                      {r.label}
                      <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-semibold text-slate-500">
                        {r.hint}
                      </span>
                    </span>
                    <span className="mt-1 block text-[11px] leading-relaxed text-slate-500">{r.description}</span>
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="label" htmlFor="emp-password">
            {editing ? 'New password' : 'Password'}{' '}
            {editing ? (
              <span className="font-normal text-slate-400">(leave blank to keep current)</span>
            ) : (
              <span className="text-rose-500">*</span>
            )}
          </label>
          <div className="relative">
            <input
              id="emp-password"
              type={showPassword ? 'text' : 'password'}
              className={`input pr-11 ${errors.password ? 'input-error' : ''}`}
              value={form.password}
              onChange={set('password')}
              maxLength={72}
              placeholder={editing ? 'Enter only to reset the password' : 'Minimum 8 characters'}
              autoComplete="new-password"
            />
            <button
              type="button"
              className="btn-icon absolute right-1 top-1/2 h-8 w-8 -translate-y-1/2"
              onClick={() => setShowPassword((v) => !v)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              tabIndex={-1}
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {errors.password ? (
            <p className="error-text">{errors.password}</p>
          ) : (
            <p className="hint">8–72 characters. Stored as a BCrypt hash — never in plain text.</p>
          )}
        </div>

        {editing && (
          <div className="flex items-start justify-between gap-4 rounded-xl border border-slate-200 bg-slate-50/70 px-4 py-3">
            <div>
              <p className="text-sm font-semibold text-slate-800">Account active</p>
              <p className="mt-0.5 text-xs text-slate-500">
                {isSelf
                  ? 'You cannot deactivate your own account.'
                  : 'Deactivated employees keep their history but can no longer sign in.'}
              </p>
            </div>
            <Toggle
              checked={form.active}
              onChange={(next) => setForm((prev) => ({ ...prev, active: next }))}
            />
          </div>
        )}
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function EmployeesPage() {
  const toast = useToast();
  const { user, updateUser } = useAuth();

  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const { data, setData, loading, error, errorMessage, reload } = useApi(
    () => api.get('/users').then((r) => r.data || []),
    []
  );

  const employees = data || [];
  const initialLoading = loading && !data;

  const stats = useMemo(() => {
    const admins = employees.filter((u) => u.role === 'ADMIN').length;
    const staff = employees.filter((u) => u.role === 'STAFF').length;
    const active = employees.filter((u) => u.active).length;
    return { total: employees.length, admins, staff, active, inactive: employees.length - active };
  }, [employees]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (employee) => {
    setEditing(employee);
    setFormOpen(true);
  };

  const handleToggleActive = async (employee) => {
    if (togglingId) return;
    setTogglingId(employee.id);
    try {
      const { data: updated } = await api.put(`/users/${employee.id}`, {
        name: employee.name,
        email: employee.email,
        password: null,
        role: employee.role,
        phone: employee.phone || null,
        active: !employee.active,
      });
      setData((prev) => (prev || []).map((u) => (u.id === updated.id ? updated : u)));
      if (updated.id === user?.id) updateUser(updated);
      toast.success(`${updated.name} was ${updated.active ? 'activated' : 'deactivated'}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to update this account.'));
    } finally {
      setTogglingId(null);
    }
  };

  const handleSaved = () => {
    reload({ silent: true });
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Management"
        title="Employees & Roles"
        description="Manage who can sign in to RestroFlow. Admins run the whole restaurant; staff focus on orders, tables and billing."
      >
        <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button type="button" className="btn-primary" onClick={openAdd}>
          <UserPlus className="h-4 w-4" /> Add Employee
        </button>
      </PageHeader>

      {error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : (
        <>
          {/* Stats */}
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Employees"
              value={formatNumber(stats.total)}
              icon={Users}
              tone="brand"
              loading={initialLoading}
              hint="Accounts that can access RestroFlow"
            />
            <StatCard
              label="Admins"
              value={formatNumber(stats.admins)}
              icon={ShieldCheck}
              tone="violet"
              loading={initialLoading}
              hint="Full access to every module"
            />
            <StatCard
              label="Staff"
              value={formatNumber(stats.staff)}
              icon={UserCheck}
              tone="sky"
              loading={initialLoading}
              hint="Orders, tables, billing & payments"
            />
            <StatCard
              label="Active Accounts"
              value={formatNumber(stats.active)}
              icon={CheckCircle2}
              tone="emerald"
              loading={initialLoading}
              hint={
                stats.inactive > 0
                  ? `${stats.inactive} deactivated — cannot sign in`
                  : 'Everyone can currently sign in'
              }
            />
          </div>

          {/* Role legend */}
          <div className="card mb-5 grid gap-4 p-4 sm:grid-cols-2 sm:p-5">
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
                <ShieldCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Admin <span className="font-normal text-slate-500">· full access</span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  Dashboard, POS, orders, tables, menu, billing, payments, customers, inventory, reports, employees and
                  settings.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600">
                <UserCheck className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-slate-900">
                  Staff <span className="font-normal text-slate-500">· operations</span>
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                  View menu, take orders, manage tables, generate bills and collect payments. Admin pages stay hidden and
                  protected.
                </p>
              </div>
            </div>
          </div>

          {/* Employee cards */}
          {initialLoading ? (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 3 }).map((_, i) => (
                <div key={i} className="card p-5">
                  <div className="flex items-center gap-3">
                    <Skeleton className="h-12 w-12 rounded-full" />
                    <div className="flex-1 space-y-2">
                      <Skeleton className="h-4 w-32" />
                      <Skeleton className="h-3 w-20" />
                    </div>
                  </div>
                  <div className="mt-5 space-y-2.5">
                    <Skeleton className="h-3.5 w-44" />
                    <Skeleton className="h-3.5 w-32" />
                    <Skeleton className="h-3.5 w-36" />
                  </div>
                  <Skeleton className="mt-5 h-9 w-full rounded-xl" />
                </div>
              ))}
            </div>
          ) : employees.length === 0 ? (
            <div className="card flex flex-col items-center px-6 py-14 text-center">
              <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
                <Users className="h-7 w-7" />
              </span>
              <h3 className="mt-4 font-display text-base font-bold text-slate-900">No employees yet</h3>
              <p className="mt-1 max-w-sm text-sm text-slate-500">
                Add your first team member so they can sign in and start taking orders.
              </p>
              <button type="button" className="btn-primary mt-5" onClick={openAdd}>
                <UserPlus className="h-4 w-4" /> Add Employee
              </button>
            </div>
          ) : (
            <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {employees.map((emp) => {
                const isSelf = emp.id === user?.id;
                const busy = togglingId === emp.id;
                return (
                  <div
                    key={emp.id}
                    className={`card relative flex flex-col overflow-hidden p-5 transition-shadow hover:shadow-elevated ${
                      emp.active ? '' : 'bg-slate-50/60'
                    }`}
                  >
                    {!emp.active && (
                      <span className="absolute right-4 top-4 rounded-full bg-slate-200/80 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-slate-500">
                        Inactive
                      </span>
                    )}
                    <div className="flex items-start gap-3.5">
                      <Avatar name={emp.name} size="lg" className={emp.active ? '' : 'opacity-60 grayscale'} />
                      <div className="min-w-0 flex-1 pr-12">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h3 className="truncate font-display text-[15px] font-bold text-slate-900">{emp.name}</h3>
                          {isSelf && (
                            <span className="rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              You
                            </span>
                          )}
                        </div>
                        <div className="mt-1.5">
                          <StatusBadge status={emp.role} map="role" size="sm" />
                        </div>
                      </div>
                    </div>

                    <div className="mt-4 space-y-2 text-[13px]">
                      <p className="flex items-center gap-2.5 text-slate-600">
                        <Mail className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        <span className="truncate" title={emp.email}>
                          {emp.email}
                        </span>
                      </p>
                      <p className="flex items-center gap-2.5 text-slate-600">
                        <Phone className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        {emp.phone ? <span>{emp.phone}</span> : <span className="text-slate-400">No phone on file</span>}
                      </p>
                      <p className="flex items-center gap-2.5 text-slate-600">
                        <CalendarDays className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                        Joined {formatDate(emp.createdAt)}
                      </p>
                    </div>

                    <div className="mt-5 flex items-center justify-between gap-3 border-t border-slate-100 pt-4">
                      <Toggle
                        checked={Boolean(emp.active)}
                        onChange={() => handleToggleActive(emp)}
                        disabled={busy}
                        label={
                          busy ? (
                            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-500">
                              <span className="h-3 w-3 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
                              Saving…
                            </span>
                          ) : (
                            <span className={`text-xs font-semibold ${emp.active ? 'text-emerald-700' : 'text-slate-500'}`}>
                              {emp.active ? 'Active' : 'Inactive'}
                            </span>
                          )
                        }
                      />
                      <button type="button" className="btn-secondary btn-sm" onClick={() => openEdit(emp)}>
                        <Pencil className="h-3.5 w-3.5" /> Edit
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {!initialLoading && employees.length > 0 && stats.inactive > 0 && (
            <p className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
              <UserX className="h-3.5 w-3.5" />
              Inactive accounts cannot sign in. Their past orders, bills and audit history are kept intact.
            </p>
          )}
        </>
      )}

      <EmployeeFormModal
        open={formOpen}
        employee={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />
    </div>
  );
}
