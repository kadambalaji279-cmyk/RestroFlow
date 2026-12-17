import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Crown,
  Eye,
  Mail,
  MapPin,
  Pencil,
  Phone,
  Plus,
  ReceiptText,
  RefreshCw,
  Repeat,
  ShoppingBag,
  StickyNote,
  Trash2,
  UserPlus,
  Users,
  Wallet,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import CustomerFormModal from '../components/CustomerFormModal';
import {
  Avatar,
  EmptyState,
  ErrorState,
  PageHeader,
  SearchInput,
  SectionCard,
  TableSkeleton,
} from '../components/ui/Primitives';
import { formatCurrency, formatDate, formatDateTime, formatNumber, parseDate } from '../utils/format';

const SORT_OPTIONS = [
  { value: 'recent', label: 'Recently visited' },
  { value: 'top', label: 'Top spenders' },
  { value: 'name', label: 'Name (A–Z)' },
];

function CustomerDetailModal({ customerId, onClose, onEdit, onNavigateOrder }) {
  const { isAdmin } = useAuth();
  const [reloadTick, setReloadTick] = useState(0);
  const { data, loading, error, errorMessage } = useApi(
    () =>
      customerId
        ? api.get(`/customers/${customerId}`).then((r) => r.data)
        : Promise.resolve(null),
    [customerId, reloadTick]
  );

  const customer = data?.customer;
  const orders = data?.orders || [];

  return (
    <Modal
      open={Boolean(customerId)}
      onClose={onClose}
      title={customer?.name || 'Customer Profile'}
      description={customer ? `Customer since ${formatDate(customer.createdAt)}` : 'Loading profile…'}
      icon={Users}
      size="xl"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose}>
            Close
          </button>
          {customer && isAdmin && (
            <button type="button" className="btn-primary" onClick={() => onEdit(customer)}>
              <Pencil className="h-3.5 w-3.5" /> Edit Customer
            </button>
          )}
        </>
      }
    >
      {loading && !data ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
        </div>
      ) : error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => setReloadTick((n) => n + 1)} className="border-0 shadow-none" />
      ) : customer ? (
        <div className="space-y-5">
          {/* Identity card */}
          <div className="flex flex-col gap-4 rounded-2xl bg-gradient-to-br from-navy-950 via-navy-900 to-navy-800 p-5 text-white sm:flex-row sm:items-center">
            <Avatar name={customer.name} size="xl" className="ring-2 ring-white/20" />
            <div className="min-w-0 flex-1">
              <p className="font-display text-xl font-extrabold tracking-tight">{customer.name}</p>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1.5 text-xs text-slate-300">
                <span className="inline-flex items-center gap-1.5">
                  <Phone className="h-3.5 w-3.5 text-emerald-400" /> {customer.phone}
                </span>
                {customer.email && (
                  <span className="inline-flex items-center gap-1.5">
                    <Mail className="h-3.5 w-3.5 text-sky-400" /> {customer.email}
                  </span>
                )}
                {customer.address && (
                  <span className="inline-flex items-center gap-1.5">
                    <MapPin className="h-3.5 w-3.5 text-amber-400" /> {customer.address}
                  </span>
                )}
              </div>
            </div>
            <div className="grid shrink-0 grid-cols-2 gap-3 sm:text-right">
              <div className="rounded-xl bg-white/[0.07] px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Orders</p>
                <p className="font-display text-lg font-extrabold">{formatNumber(customer.totalOrders)}</p>
              </div>
              <div className="rounded-xl bg-white/[0.07] px-3 py-2">
                <p className="text-[10px] font-bold uppercase tracking-wide text-slate-400">Lifetime</p>
                <p className="font-display text-lg font-extrabold text-emerald-300">{formatCurrency(customer.totalSpend)}</p>
              </div>
            </div>
          </div>

          {/* Meta row */}
          <div className="grid gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Last visit</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">
                {customer.lastVisit ? formatDateTime(customer.lastVisit) : 'No visits yet'}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">Average bill</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">
                {customer.totalOrders > 0
                  ? formatCurrency(Number(customer.totalSpend) / customer.totalOrders)
                  : formatCurrency(0)}
              </p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-4 py-3">
              <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">On record since</p>
              <p className="mt-0.5 text-sm font-semibold text-slate-800">{formatDate(customer.createdAt)}</p>
            </div>
          </div>

          {customer.notes && (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/70 px-4 py-3 text-sm text-amber-900">
              <StickyNote className="mt-0.5 h-4 w-4 shrink-0 text-amber-600" />
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wide text-amber-700">Preferences & notes</p>
                <p className="mt-0.5 leading-relaxed">{customer.notes}</p>
              </div>
            </div>
          )}

          {/* Order history */}
          <div>
            <div className="mb-2.5 flex items-center justify-between">
              <h3 className="font-display text-sm font-bold text-slate-900">Order History</h3>
              <span className="text-xs text-slate-500">
                {orders.length} {orders.length === 1 ? 'order' : 'orders'}
              </span>
            </div>
            {orders.length === 0 ? (
              <div className="rounded-2xl border border-dashed border-slate-200 px-4 py-8 text-center">
                <ReceiptText className="mx-auto h-6 w-6 text-slate-300" />
                <p className="mt-2 text-sm font-medium text-slate-600">No orders yet</p>
                <p className="mt-0.5 text-xs text-slate-400">This diner hasn’t placed an order at the restaurant.</p>
              </div>
            ) : (
              <ul className="max-h-[300px] space-y-2 overflow-y-auto pr-1">
                {orders.map((o) => (
                  <li key={o.id}>
                    <button
                      type="button"
                      onClick={() => onNavigateOrder(o.id)}
                      className="flex w-full flex-wrap items-center gap-3 rounded-xl border border-slate-200 bg-white px-4 py-3 text-left transition-colors hover:border-brand-200 hover:bg-brand-50/40"
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="text-sm font-bold text-slate-900">{o.orderNumber}</span>
                          <StatusBadge status={o.status} map="order" size="sm" />
                          <StatusBadge status={o.paymentStatus} map="payment" size="sm" />
                        </div>
                        <p className="mt-1 text-xs text-slate-500">
                          {formatDateTime(o.createdAt)} · Table {o.tableNumber || '—'} · {o.itemCount}{' '}
                          {o.itemCount === 1 ? 'item' : 'items'}
                          {o.invoiceNumber ? ` · ${o.invoiceNumber}` : ''}
                        </p>
                      </div>
                      <span className="font-display text-sm font-extrabold text-slate-900">
                        {formatCurrency(o.totalAmount)}
                      </span>
                      <ArrowUpRight className="h-4 w-4 shrink-0 text-slate-400" />
                    </button>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      ) : null}
    </Modal>
  );
}

export default function CustomersPage() {
  const toast = useToast();
  const confirm = useConfirm();
  const navigate = useNavigate();
  const { isAdmin } = useAuth();

  const [search, setSearch] = useState('');
  const [sort, setSort] = useState('recent');
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [detailId, setDetailId] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const { data, setData, loading, error, errorMessage, reload } = useApi(
    () => api.get('/customers').then((r) => r.data || []),
    []
  );

  const customers = data || [];
  const initialLoading = loading && !data;

  const stats = useMemo(() => {
    const totalCustomers = customers.length;
    const lifetimeSpend = customers.reduce((sum, c) => sum + Number(c.totalSpend || 0), 0);
    const totalOrders = customers.reduce((sum, c) => sum + Number(c.totalOrders || 0), 0);
    const repeatCustomers = customers.filter((c) => Number(c.totalOrders) > 1).length;
    return { totalCustomers, lifetimeSpend, totalOrders, repeatCustomers };
  }, [customers]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = customers.filter((c) => {
      if (!q) return true;
      return `${c.name} ${c.phone} ${c.email || ''}`.toLowerCase().includes(q);
    });
    const sorted = [...list];
    if (sort === 'top') {
      sorted.sort((a, b) => Number(b.totalSpend || 0) - Number(a.totalSpend || 0) || a.name.localeCompare(b.name));
    } else if (sort === 'name') {
      sorted.sort((a, b) => a.name.localeCompare(b.name));
    } else {
      sorted.sort((a, b) => {
        const da = parseDate(a.lastVisit || a.createdAt)?.getTime() || 0;
        const db = parseDate(b.lastVisit || b.createdAt)?.getTime() || 0;
        return db - da;
      });
    }
    return sorted;
  }, [customers, search, sort]);

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (customer) => {
    setEditing(customer);
    setFormOpen(true);
  };

  const handleSaved = () => {
    reload({ silent: true });
  };

  const handleDelete = async (customer) => {
    const ok = await confirm({
      title: `Delete “${customer.name}”?`,
      message:
        Number(customer.totalOrders) > 0
          ? `${customer.name} has ${customer.totalOrders} order${customer.totalOrders === 1 ? '' : 's'} on record. Customers with order history cannot be deleted — the server will block this to protect billing records.`
          : `${customer.name} has no orders and will be removed permanently from your customer list.`,
      confirmLabel: 'Delete Customer',
      tone: 'danger',
    });
    if (!ok) return;
    setDeletingId(customer.id);
    try {
      await api.delete(`/customers/${customer.id}`);
      setData((prev) => (prev || []).filter((c) => c.id !== customer.id));
      toast.success(`“${customer.name}” was removed from your customers.`);
      if (detailId === customer.id) setDetailId(null);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to delete this customer.'));
    } finally {
      setDeletingId(null);
    }
  };

  const hasFilters = Boolean(search.trim() || sort !== 'recent');

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Billing & CRM"
        title="Customers"
        description="Know your diners, track lifetime spend and order history, and save contact details for faster billing at the POS."
      >
        <button
          type="button"
          className="btn-secondary"
          onClick={() => reload({ silent: true })}
          disabled={loading}
        >
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button type="button" className="btn-primary" onClick={openAdd}>
          <UserPlus className="h-4 w-4" /> Add Customer
        </button>
      </PageHeader>

      {error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : (
        <>
          {/* Stats */}
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Customers"
              value={formatNumber(stats.totalCustomers)}
              icon={Users}
              tone="brand"
              loading={initialLoading}
              hint="Diners saved in your directory"
            />
            <StatCard
              label="Lifetime Spend"
              value={formatCurrency(stats.lifetimeSpend)}
              icon={Wallet}
              tone="emerald"
              loading={initialLoading}
              hint="Across all customer orders"
            />
            <StatCard
              label="Total Orders"
              value={formatNumber(stats.totalOrders)}
              icon={ShoppingBag}
              tone="violet"
              loading={initialLoading}
              hint="Orders linked to customers"
            />
            <StatCard
              label="Repeat Customers"
              value={formatNumber(stats.repeatCustomers)}
              icon={Repeat}
              tone="amber"
              loading={initialLoading}
              hint={
                stats.totalCustomers > 0
                  ? `${Math.round((stats.repeatCustomers / stats.totalCustomers) * 100)}% of customers ordered more than once`
                  : 'Customers with 2+ orders'
              }
            />
          </div>

          {/* Search + sort */}
          <div className="card mb-5 p-4">
            <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search by name, phone or email…"
                className="flex-1"
              />
              <select
                className="input sm:w-[190px]"
                value={sort}
                onChange={(e) => setSort(e.target.value)}
                aria-label="Sort customers"
              >
                {SORT_OPTIONS.map((o) => (
                  <option key={o.value} value={o.value}>
                    Sort: {o.label}
                  </option>
                ))}
              </select>
              {(search.trim() || sort !== 'recent') && (
                <button
                  type="button"
                  className="btn-ghost btn-sm shrink-0 text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  onClick={() => {
                    setSearch('');
                    setSort('recent');
                  }}
                >
                  Reset
                </button>
              )}
            </div>
            {data && (
              <p className="mt-2.5 text-xs text-slate-500">
                Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of{' '}
                <span className="font-semibold text-slate-700">{customers.length}</span>{' '}
                {customers.length === 1 ? 'customer' : 'customers'}
              </p>
            )}
          </div>

          <SectionCard bodyClassName="p-0">
            {initialLoading ? (
              <TableSkeleton rows={6} cols={6} />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={hasFilters ? Users : UserPlus}
                title={hasFilters ? 'No customers match your search' : 'No customers yet'}
                description={
                  hasFilters
                    ? 'Try a different name, phone number or email — or reset the search and sort.'
                    : 'Add your first customer or attach one while taking an order at the POS.'
                }
                action={
                  hasFilters ? (
                    <button
                      type="button"
                      className="btn-secondary"
                      onClick={() => {
                        setSearch('');
                        setSort('recent');
                      }}
                    >
                      Clear search
                    </button>
                  ) : (
                    <button type="button" className="btn-primary" onClick={openAdd}>
                      <Plus className="h-4 w-4" /> Add Customer
                    </button>
                  )
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-shell min-w-[880px]">
                  <thead>
                    <tr>
                      <th>Customer</th>
                      <th>Phone</th>
                      <th className="text-right">Orders</th>
                      <th className="text-right">Lifetime Spend</th>
                      <th>Last Visit</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((c) => {
                      const isRepeat = Number(c.totalOrders) > 1;
                      return (
                        <tr key={c.id} className="cursor-pointer" onClick={() => setDetailId(c.id)}>
                          <td>
                            <div className="flex items-center gap-3">
                              <Avatar name={c.name} size="md" />
                              <div className="min-w-0">
                                <p className="flex items-center gap-1.5 truncate font-semibold text-slate-900">
                                  <span className="truncate">{c.name}</span>
                                  {isRepeat && (
                                    <span title="Repeat customer" className="inline-flex shrink-0 text-amber-500">
                                      <Crown className="h-3.5 w-3.5" />
                                    </span>
                                  )}
                                </p>
                                <p className="max-w-[220px] truncate text-xs text-slate-500">
                                  {c.email || <span className="text-slate-400">No email on file</span>}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td className="whitespace-nowrap text-slate-600">{c.phone}</td>
                          <td className="text-right">
                            <span
                              className={`inline-flex min-w-[28px] justify-center rounded-lg px-2 py-1 text-xs font-bold ${
                                isRepeat ? 'bg-brand-50 text-brand-700' : 'bg-slate-100 text-slate-600'
                              }`}
                            >
                              {formatNumber(c.totalOrders)}
                            </span>
                          </td>
                          <td className="text-right font-display font-bold text-slate-900">
                            {formatCurrency(c.totalSpend)}
                          </td>
                          <td className="whitespace-nowrap text-xs text-slate-500">
                            {c.lastVisit ? (
                              <>
                                <p className="font-medium text-slate-700">{formatDate(c.lastVisit)}</p>
                                <p className="text-slate-400">{formatDateTime(c.lastVisit).split(', ')[1]}</p>
                              </>
                            ) : (
                              <span className="text-slate-400">Never visited</span>
                            )}
                          </td>
                          <td>
                            <div
                              className="flex items-center justify-end gap-1"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                className="btn-ghost btn-sm"
                                onClick={() => setDetailId(c.id)}
                              >
                                <Eye className="h-3.5 w-3.5" /> View
                              </button>
                              {isAdmin && (
                                <>
                                  <button
                                    type="button"
                                    className="btn-icon h-8 w-8"
                                    onClick={() => openEdit(c)}
                                    title="Edit customer"
                                    aria-label={`Edit ${c.name}`}
                                  >
                                    <Pencil className="h-3.5 w-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    className="btn-icon h-8 w-8 hover:bg-rose-50 hover:text-rose-600"
                                    onClick={() => handleDelete(c)}
                                    disabled={deletingId === c.id}
                                    title={
                                      Number(c.totalOrders) > 0
                                        ? 'Customers with order history cannot be deleted'
                                        : 'Delete customer'
                                    }
                                    aria-label={`Delete ${c.name}`}
                                  >
                                    {deletingId === c.id ? (
                                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-200 border-t-rose-600" />
                                    ) : (
                                      <Trash2 className="h-3.5 w-3.5" />
                                    )}
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </SectionCard>
        </>
      )}

      <CustomerFormModal
        open={formOpen}
        customer={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      {detailId && (
        <CustomerDetailModal
          customerId={detailId}
          onClose={() => setDetailId(null)}
          onEdit={(customer) => {
            setDetailId(null);
            openEdit(customer);
          }}
          onNavigateOrder={(orderId) => {
            setDetailId(null);
            navigate(`/orders/${orderId}`);
          }}
        />
      )}
    </div>
  );
}
