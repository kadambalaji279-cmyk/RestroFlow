import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  CheckCircle2,
  Clock,
  LayoutGrid,
  MapPin,
  Pencil,
  Plus,
  RefreshCw,
  Sparkles,
  Trash2,
  Users,
  UtensilsCrossed,
  ArrowUpRight,
  Info,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import Modal from '../components/ui/Modal';
import StatusBadge from '../components/ui/StatusBadge';
import { EmptyState, ErrorState, PageHeader, Skeleton } from '../components/ui/Primitives';
import { TABLE_STATUS } from '../utils/constants';

const STATUS_ORDER = ['AVAILABLE', 'OCCUPIED', 'RESERVED', 'CLEANING'];

const TILE_META = {
  ALL: { label: 'All Tables', icon: LayoutGrid, tone: 'bg-navy-950 text-white', ring: 'ring-navy-950' },
  AVAILABLE: { label: 'Available', icon: CheckCircle2, tone: 'bg-emerald-50 text-emerald-600', ring: 'ring-emerald-500' },
  OCCUPIED: { label: 'Occupied', icon: UtensilsCrossed, tone: 'bg-rose-50 text-rose-600', ring: 'ring-rose-500' },
  RESERVED: { label: 'Reserved', icon: Clock, tone: 'bg-amber-50 text-amber-600', ring: 'ring-amber-500' },
  CLEANING: { label: 'Cleaning', icon: Sparkles, tone: 'bg-sky-50 text-sky-600', ring: 'ring-sky-500' },
};

const EMPTY_FORM = { number: '', capacity: 4, location: '' };

function TableFormModal({ open, onClose, table, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY_FORM);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const editing = Boolean(table?.id);
  const [initializedFor, setInitializedFor] = useState(null);

  // Reset the form whenever the modal opens for a different table.
  const key = open ? table?.id || 'new' : null;
  if (key !== initializedFor) {
    setInitializedFor(key);
    setForm(table ? { number: table.number || '', capacity: table.capacity || 4, location: table.location || '' } : EMPTY_FORM);
    setErrors({});
    setSubmitError('');
    setSaving(false);
  }

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const next = {};
    const number = form.number.trim().toUpperCase();
    if (!number) next.number = 'Table number is required';
    else if (number.length > 20) next.number = 'Table number cannot exceed 20 characters';
    const capacity = Number(form.capacity);
    if (!Number.isInteger(capacity) || capacity < 1) next.capacity = 'Capacity must be at least 1';
    else if (capacity > 30) next.capacity = 'Capacity cannot exceed 30';
    setErrors(next);
    if (Object.keys(next).length > 0 || saving) return;
    setSaving(true);
    try {
      const payload = { number, capacity, location: form.location.trim() || null };
      const { data } = editing
        ? await api.put(`/tables/${table.id}`, payload)
        : await api.post('/tables', payload);
      toast.success(editing ? `Table ${data.number} updated.` : `Table ${data.number} added to the floor.`);
      onSaved?.(data);
      onClose?.();
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to save the table.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={editing ? `Edit Table ${table?.number || ''}` : 'Add New Table'}
      description={editing ? 'Update seating capacity or location.' : 'New tables start as AVAILABLE and can take orders immediately.'}
      icon={LayoutGrid}
      size="md"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="table-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Table'}
          </button>
        </>
      }
    >
      <form id="table-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {submitError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">{submitError}</div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="tf-number">
              Table number <span className="text-rose-500">*</span>
            </label>
            <input
              id="tf-number"
              className={`input uppercase ${errors.number ? 'input-error' : ''}`}
              value={form.number}
              onChange={(e) => {
                setForm((p) => ({ ...p, number: e.target.value }));
                if (errors.number) setErrors((p) => ({ ...p, number: undefined }));
              }}
              maxLength={20}
              placeholder="e.g. T13 or PATIO-1"
              autoFocus
            />
            {errors.number ? <p className="error-text">{errors.number}</p> : <p className="hint">Must be unique across the restaurant.</p>}
          </div>
          <div>
            <label className="label" htmlFor="tf-capacity">
              Seating capacity <span className="text-rose-500">*</span>
            </label>
            <input
              id="tf-capacity"
              type="number"
              min="1"
              max="30"
              className={`input ${errors.capacity ? 'input-error' : ''}`}
              value={form.capacity}
              onChange={(e) => {
                setForm((p) => ({ ...p, capacity: e.target.value }));
                if (errors.capacity) setErrors((p) => ({ ...p, capacity: undefined }));
              }}
            />
            {errors.capacity ? <p className="error-text">{errors.capacity}</p> : <p className="hint">Guests this table can seat (1–30).</p>}
          </div>
        </div>
        <div>
          <label className="label" htmlFor="tf-location">
            Location <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <input
            id="tf-location"
            className="input"
            value={form.location}
            onChange={(e) => setForm((p) => ({ ...p, location: e.target.value }))}
            maxLength={80}
            placeholder="e.g. Window Side, Garden, Rooftop, Private Room"
          />
        </div>
      </form>
    </Modal>
  );
}

export default function TablesPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const { isAdmin } = useAuth();

  const { data: tables, setData: setTables, loading, error, errorMessage, reload } = useApi(
    () => api.get('/tables').then((r) => r.data || []),
    []
  );

  const [filter, setFilter] = useState('ALL');
  const [formOpen, setFormOpen] = useState(false);
  const [editingTable, setEditingTable] = useState(null);
  const [busyId, setBusyId] = useState(null);

  const list = tables || [];

  const counts = useMemo(() => {
    const base = { ALL: list.length, AVAILABLE: 0, OCCUPIED: 0, RESERVED: 0, CLEANING: 0 };
    list.forEach((t) => {
      if (base[t.status] !== undefined) base[t.status] += 1;
    });
    return base;
  }, [list]);

  const filtered = useMemo(
    () => (filter === 'ALL' ? list : list.filter((t) => t.status === filter)),
    [list, filter]
  );

  const openAdd = () => {
    setEditingTable(null);
    setFormOpen(true);
  };

  const openEdit = (table) => {
    setEditingTable(table);
    setFormOpen(true);
  };

  const handleSaved = (saved) => {
    setTables((prev) => {
      const exists = prev.some((t) => t.id === saved.id);
      const next = exists ? prev.map((t) => (t.id === saved.id ? saved : t)) : [...prev, saved];
      return next.sort((a, b) => String(a.number).localeCompare(String(b.number), undefined, { numeric: true }));
    });
  };

  const changeStatus = async (table, status) => {
    if (status === table.status || busyId) return;
    setBusyId(table.id);
    try {
      const { data } = await api.patch(`/tables/${table.id}/status`, { status });
      setTables((prev) => prev.map((t) => (t.id === data.id ? data : t)));
      toast.success(`Table ${data.number} is now ${TABLE_STATUS[data.status]?.label.toLowerCase()}.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to update the table status.'));
      reload({ silent: true });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (table) => {
    const ok = await confirm({
      title: `Delete Table ${table.number}?`,
      message:
        'This permanently removes the table from the floor plan. Tables with any order history cannot be deleted — rename them instead.',
      confirmLabel: 'Delete Table',
      tone: 'danger',
    });
    if (!ok) return;
    try {
      await api.delete(`/tables/${table.id}`);
      setTables((prev) => prev.filter((t) => t.id !== table.id));
      toast.success(`Table ${table.number} was deleted.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to delete this table.'));
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Floor Management"
        title="Tables"
        description="Monitor table availability across the floor and update statuses in real time as guests are seated, served and billed."
      >
        <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        {isAdmin && (
          <button type="button" className="btn-primary" onClick={openAdd}>
            <Plus className="h-4 w-4" /> Add Table
          </button>
        )}
      </PageHeader>

      {/* Status summary tiles */}
      <div className="mb-6 grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-5">
        {['ALL', ...STATUS_ORDER].map((key) => {
          const meta = TILE_META[key];
          const Icon = meta.icon;
          const active = filter === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => setFilter(key)}
              className={`card flex items-center gap-3 p-4 text-left transition-all active:scale-[.98] ${
                active ? `ring-2 ${meta.ring}` : 'hover:border-slate-300'
              }`}
            >
              <span className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${meta.tone}`}>
                <Icon className="h-5 w-5" />
              </span>
              <span className="min-w-0">
                <span className="block font-display text-xl font-extrabold leading-none text-slate-900">{counts[key]}</span>
                <span className="mt-1 block truncate text-xs font-medium text-slate-500">{meta.label}</span>
              </span>
            </button>
          );
        })}
      </div>

      {error && !tables ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : loading && !tables ? (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div key={i} className="card p-5">
              <div className="flex items-center justify-between">
                <Skeleton className="h-12 w-12 rounded-2xl" />
                <Skeleton className="h-6 w-20 rounded-full" />
              </div>
              <Skeleton className="mt-4 h-4 w-28" />
              <Skeleton className="mt-2 h-4 w-36" />
              <Skeleton className="mt-5 h-10 w-full rounded-xl" />
            </div>
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={LayoutGrid}
          title={filter === 'ALL' ? 'No tables configured yet' : `No ${TILE_META[filter]?.label.toLowerCase()} tables`}
          description={
            filter === 'ALL'
              ? 'Add your first table to start accepting dine-in orders.'
              : 'Try a different status filter to see the rest of the floor.'
          }
          action={
            filter === 'ALL' && isAdmin ? (
              <button type="button" className="btn-primary" onClick={openAdd}>
                <Plus className="h-4 w-4" /> Add Table
              </button>
            ) : (
              <button type="button" className="btn-secondary" onClick={() => setFilter('ALL')}>
                Show all tables
              </button>
            )
          }
        />
      ) : (
        <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {filtered.map((table) => {
            const meta = TABLE_STATUS[table.status] || TABLE_STATUS.AVAILABLE;
            const lockedByOrder = Boolean(table.activeOrderId);
            const busy = busyId === table.id;
            return (
              <article key={table.id} className={`card relative overflow-hidden p-5 transition-shadow hover:shadow-soft ${lockedByOrder ? 'border-rose-200/80' : ''}`}>
                <div className={`absolute inset-x-0 top-0 h-1 ${meta.dot}`} />
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <span className="flex h-12 min-w-[52px] items-center justify-center rounded-2xl bg-navy-950 px-2 font-display text-lg font-extrabold text-white shadow-sm">
                      {table.number}
                    </span>
                    <div>
                      <StatusBadge status={table.status} map="table" />
                      <p className="mt-1.5 flex items-center gap-1 text-xs text-slate-500">
                        <Users className="h-3.5 w-3.5" /> {table.capacity} seats
                      </p>
                    </div>
                  </div>
                  {isAdmin && (
                    <div className="flex items-center gap-0.5">
                      <button type="button" className="btn-icon h-8 w-8" onClick={() => openEdit(table)} title={`Edit table ${table.number}`} aria-label={`Edit table ${table.number}`}>
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        className="btn-icon h-8 w-8 hover:bg-rose-50 hover:text-rose-600"
                        onClick={() => handleDelete(table)}
                        title={`Delete table ${table.number}`}
                        aria-label={`Delete table ${table.number}`}
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>

                <div className="mt-4 flex items-center gap-1.5 text-xs text-slate-500">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" />
                  {table.location || 'Main Dining Area'}
                </div>

                <div className="mt-3 min-h-[52px]">
                  {lockedByOrder ? (
                    <div className="rounded-xl border border-rose-100 bg-rose-50/70 px-3 py-2.5">
                      <p className="text-[10px] font-bold uppercase tracking-wider text-rose-500">Active order</p>
                      <div className="mt-0.5 flex items-center justify-between gap-2">
                        <span className="truncate text-sm font-bold text-slate-900">{table.activeOrderNumber}</span>
                        <Link to={`/orders/${table.activeOrderId}`} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-rose-700 hover:underline">
                          Open <ArrowUpRight className="h-3.5 w-3.5" />
                        </Link>
                      </div>
                    </div>
                  ) : (
                    <div className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-xs font-medium ${meta.accent}`}>
                      {table.status === 'AVAILABLE' && <CheckCircle2 className="h-4 w-4 text-emerald-600" />}
                      {table.status === 'RESERVED' && <Clock className="h-4 w-4 text-amber-600" />}
                      {table.status === 'CLEANING' && <Sparkles className="h-4 w-4 text-sky-600" />}
                      {table.status === 'OCCUPIED' && <Info className="h-4 w-4 text-rose-600" />}
                      <span className="text-slate-600">
                        {table.status === 'AVAILABLE' && 'Ready for the next guests'}
                        {table.status === 'RESERVED' && 'Held for an upcoming reservation'}
                        {table.status === 'CLEANING' && 'Being cleaned / reset'}
                        {table.status === 'OCCUPIED' && 'Occupied — no active order'}
                      </span>
                    </div>
                  )}
                </div>

                <div className="mt-4 border-t border-slate-100 pt-3.5">
                  <label className="mb-1.5 block text-[10px] font-bold uppercase tracking-wider text-slate-400" htmlFor={`status-${table.id}`}>
                    Update status
                  </label>
                  <div className="relative">
                    <select
                      id={`status-${table.id}`}
                      className="input input-sm appearance-none pr-8 disabled:cursor-not-allowed disabled:bg-slate-50 disabled:text-slate-400"
                      value={table.status}
                      disabled={lockedByOrder || busy}
                      onChange={(e) => changeStatus(table, e.target.value)}
                      title={lockedByOrder ? 'Complete or cancel the active order first' : 'Change table status'}
                    >
                      {STATUS_ORDER.map((s) => (
                        <option key={s} value={s}>
                          {TABLE_STATUS[s].label}
                        </option>
                      ))}
                    </select>
                    {busy && (
                      <span className="absolute right-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
                    )}
                  </div>
                  {lockedByOrder && (
                    <p className="mt-1.5 text-[11px] leading-snug text-slate-500">
                      Locked while an order is active. Settle or cancel the order to free the table.
                    </p>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {isAdmin && (
        <TableFormModal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          table={editingTable}
          onSaved={handleSaved}
        />
      )}
    </div>
  );
}
