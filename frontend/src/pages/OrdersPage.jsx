import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowUpRight, CalendarDays, ClipboardList, FilterX, Plus, RefreshCw } from 'lucide-react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { PageHeader, SearchInput, EmptyState, ErrorState, TableSkeleton, Pagination, SectionCard } from '../components/ui/Primitives';
import StatusBadge from '../components/ui/StatusBadge';
import { ORDER_STATUS, PAGE_SIZE, PAYMENT_STATUS } from '../utils/constants';
import { addDaysISO, formatCurrency, formatDateTime, todayISO } from '../utils/format';

export default function OrdersPage() {
  const navigate = useNavigate();
  const [search, setSearch] = useState('');
  const [status, setStatus] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const debouncedSearch = useDebounce(search, 350);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, status, paymentStatus, from, to]);

  const params = useMemo(
    () => ({
      page,
      size: PAGE_SIZE,
      ...(status ? { status } : {}),
      ...(paymentStatus ? { paymentStatus } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    }),
    [page, status, paymentStatus, from, to, debouncedSearch]
  );

  const { data, loading, error, errorMessage, reload } = useApi(
    () => api.get('/orders', { params }).then((r) => r.data),
    [JSON.stringify(params)]
  );

  const hasFilters = Boolean(search || status || paymentStatus || from || to);

  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setPaymentStatus('');
    setFrom('');
    setTo('');
  };

  const applyPreset = (preset) => {
    const today = todayISO();
    if (preset === 'today') {
      setFrom(today);
      setTo(today);
    } else if (preset === '7d') {
      setFrom(addDaysISO(today, -6));
      setTo(today);
    } else if (preset === '30d') {
      setFrom(addDaysISO(today, -29));
      setTo(today);
    }
  };

  const rows = data?.content || [];

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Operations"
        title="Orders"
        description="Track every dine-in order from confirmation to settlement. Search, filter and open an order for the full workflow."
      >
        <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <Link to="/pos" className="btn-primary">
          <Plus className="h-4 w-4" /> New Order
        </Link>
      </PageHeader>

      {/* Filters */}
      <div className="card mb-5 p-4">
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="lg:col-span-4">
            <SearchInput value={search} onChange={setSearch} placeholder="Search order #, customer or table…" />
          </div>
          <div className="lg:col-span-2">
            <select className="input" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Filter by order status">
              <option value="">All statuses</option>
              {Object.entries(ORDER_STATUS)
                .filter(([key]) => key !== 'PENDING')
                .map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
            </select>
          </div>
          <div className="lg:col-span-2">
            <select
              className="input"
              value={paymentStatus}
              onChange={(e) => setPaymentStatus(e.target.value)}
              aria-label="Filter by payment status"
            >
              <option value="">All payments</option>
              {Object.entries(PAYMENT_STATUS).map(([key, meta]) => (
                <option key={key} value={key}>
                  {meta.label}
                </option>
              ))}
            </select>
          </div>
          <div className="lg:col-span-4">
            <div className="flex items-center gap-2">
              <input
                type="date"
                className="input min-w-0 flex-1"
                value={from}
                max={to || undefined}
                onChange={(e) => setFrom(e.target.value)}
                aria-label="From date"
              />
              <span className="text-xs text-slate-400">to</span>
              <input
                type="date"
                className="input min-w-0 flex-1"
                value={to}
                min={from || undefined}
                onChange={(e) => setTo(e.target.value)}
                aria-label="To date"
              />
            </div>
          </div>
        </div>
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-400">
            <CalendarDays className="h-3.5 w-3.5" /> Quick dates
          </span>
          <button type="button" className="btn-secondary btn-sm" onClick={() => applyPreset('today')}>
            Today
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={() => applyPreset('7d')}>
            Last 7 days
          </button>
          <button type="button" className="btn-secondary btn-sm" onClick={() => applyPreset('30d')}>
            Last 30 days
          </button>
          {hasFilters && (
            <button type="button" className="btn-ghost btn-sm ml-auto text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={resetFilters}>
              <FilterX className="h-3.5 w-3.5" /> Reset filters
            </button>
          )}
        </div>
      </div>

      {/* Table */}
      {error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : (
        <SectionCard bodyClassName="p-0">
          {loading && !data ? (
            <TableSkeleton rows={6} cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={ClipboardList}
              title={hasFilters ? 'No orders match these filters' : 'No orders yet'}
              description={
                hasFilters
                  ? 'Try widening the date range or clearing the search and status filters.'
                  : 'Create your first order from the Point of Sale screen — it will show up here instantly.'
              }
              action={
                hasFilters ? (
                  <button type="button" className="btn-secondary" onClick={resetFilters}>
                    <FilterX className="h-4 w-4" /> Clear filters
                  </button>
                ) : (
                  <Link to="/pos" className="btn-primary">
                    <Plus className="h-4 w-4" /> New Order
                  </Link>
                )
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="table-shell min-w-[920px]">
                  <thead>
                    <tr>
                      <th>Order</th>
                      <th>Table</th>
                      <th>Customer</th>
                      <th>Items</th>
                      <th>Status</th>
                      <th>Payment</th>
                      <th>Invoice</th>
                      <th className="text-right">Total</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((order) => (
                      <tr key={order.id} className="cursor-pointer" onClick={() => navigate(`/orders/${order.id}`)}>
                        <td>
                          <p className="font-semibold text-slate-900">{order.orderNumber}</p>
                          <p className="mt-0.5 text-xs text-slate-400">{formatDateTime(order.createdAt)}</p>
                        </td>
                        <td>
                          <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
                            {order.tableNumber}
                          </span>
                        </td>
                        <td>
                          <p className="max-w-[160px] truncate font-medium text-slate-700">{order.customerName || 'Walk-in'}</p>
                          <p className="text-xs text-slate-400">by {order.createdByName || '—'}</p>
                        </td>
                        <td className="text-slate-600">{order.itemCount}</td>
                        <td>
                          <StatusBadge status={order.status} map="order" />
                        </td>
                        <td>
                          <StatusBadge status={order.paymentStatus} map="payment" />
                        </td>
                        <td>
                          {order.invoiceNumber ? (
                            <span className="text-xs font-semibold text-slate-600">{order.invoiceNumber}</span>
                          ) : (
                            <span className="text-xs text-slate-400">Not generated</span>
                          )}
                        </td>
                        <td className="text-right font-display font-bold text-slate-900">{formatCurrency(order.totalAmount)}</td>
                        <td className="text-right">
                          <button
                            type="button"
                            className="btn-ghost btn-sm"
                            onClick={(e) => {
                              e.stopPropagation();
                              navigate(`/orders/${order.id}`);
                            }}
                          >
                            View <ArrowUpRight className="h-3.5 w-3.5" />
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              <Pagination
                page={data?.page ?? 0}
                totalPages={data?.totalPages ?? 0}
                totalElements={data?.totalElements}
                size={data?.size ?? PAGE_SIZE}
                onChange={setPage}
                label="orders"
              />
            </>
          )}
        </SectionCard>
      )}
    </div>
  );
}
