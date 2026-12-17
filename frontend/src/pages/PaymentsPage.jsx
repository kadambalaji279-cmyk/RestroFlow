import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  Banknote,
  CreditCard,
  FilterX,
  Landmark,
  ReceiptText,
  RefreshCw,
  Smartphone,
  Wallet,
} from 'lucide-react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import StatCard from '../components/ui/StatCard';
import UnpaidPickerModal from '../components/UnpaidPickerModal';
import PaymentModal from '../components/PaymentModal';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  SectionCard,
  TableSkeleton,
  CardsSkeleton,
} from '../components/ui/Primitives';
import { PAGE_SIZE, PAYMENT_METHODS, PAYMENT_METHOD_LIST } from '../utils/constants';
import { formatCurrency, formatDateTime, formatNumber } from '../utils/format';

const METHOD_META = {
  CASH: { icon: Banknote, tone: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500', bar: '#10b981', iconBox: 'bg-emerald-50 text-emerald-600' },
  UPI: { icon: Smartphone, tone: 'bg-brand-50 text-brand-700', dot: 'bg-brand-500', bar: '#4f46e5', iconBox: 'bg-brand-50 text-brand-600' },
  CREDIT_CARD: { icon: CreditCard, tone: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500', bar: '#f59e0b', iconBox: 'bg-amber-50 text-amber-600' },
  DEBIT_CARD: { icon: Landmark, tone: 'bg-sky-50 text-sky-700', dot: 'bg-sky-500', bar: '#0ea5e9', iconBox: 'bg-sky-50 text-sky-600' },
};

const METHOD_ORDER = ['CASH', 'UPI', 'CREDIT_CARD', 'DEBIT_CARD'];

export default function PaymentsPage() {
  const navigate = useNavigate();

  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [payInvoice, setPayInvoice] = useState(null);
  const debouncedSearch = useDebounce(search, 350);
  const query = debouncedSearch.trim();

  // Reset pagination whenever a filter changes
  const filterKey = `${query}|${method}|${from}|${to}`;
  const [lastFilterKey, setLastFilterKey] = useState(filterKey);
  if (filterKey !== lastFilterKey) {
    setLastFilterKey(filterKey);
    setPage(0);
  }

  const listParams = useMemo(
    () => ({
      page,
      size: PAGE_SIZE,
      ...(method ? { method } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(query ? { search: query } : {}),
    }),
    [page, method, from, to, query]
  );

  const listKey = JSON.stringify(listParams);
  const summaryKey = `${from}|${to}`;

  const listApi = useApi(
    () => api.get('/payments', { params: listParams }).then((r) => r.data),
    [listKey]
  );
  const summaryApi = useApi(
    () => api.get('/payments/summary', { params: { ...(from ? { from } : {}), ...(to ? { to } : {}) } }).then((r) => r.data),
    [summaryKey]
  );

  const reloadAll = ({ silent = false } = {}) => {
    listApi.reload({ silent });
    summaryApi.reload({ silent });
  };

  const rows = listApi.data?.content || [];
  const summary = summaryApi.data;
  const loading = listApi.loading && !listApi.data;
  const hasFilters = Boolean(search || method || from || to);

  const resetFilters = () => {
    setSearch('');
    setMethod('');
    setFrom('');
    setTo('');
  };

  const methodTotals = useMemo(() => {
    const byMethod = summary?.byMethod || [];
    const total = Number(summary?.totalCollected || 0);
    return METHOD_ORDER.map((key) => {
      const row = byMethod.find((m) => m.method === key);
      const amount = Number(row?.amount || 0);
      const count = Number(row?.count || 0);
      return {
        key,
        label: PAYMENT_METHODS[key]?.label || key,
        amount,
        count,
        share: total > 0 ? (amount / total) * 100 : 0,
      };
    });
  }, [summary]);

  const transactionCount = Number(summary?.transactionCount || 0);
  const totalCollected = Number(summary?.totalCollected || 0);
  const avgTicket = transactionCount > 0 ? totalCollected / transactionCount : 0;
  const summaryLoading = summaryApi.loading && !summaryApi.data;

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Billing & Payments"
        title="Payments"
        description="Every settlement collected across cash, UPI and cards. Payments are simulated — recording one marks its invoice paid and frees the table."
      >
        <button
          type="button"
          className="btn-secondary"
          onClick={() => reloadAll({ silent: true })}
          disabled={listApi.loading || summaryApi.loading}
        >
          <RefreshCw className={`h-4 w-4 ${listApi.loading || summaryApi.loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button type="button" className="btn-accent" onClick={() => setPickerOpen(true)}>
          <CreditCard className="h-4 w-4" /> Record Payment
        </button>
      </PageHeader>

      {(summaryApi.error && !summaryApi.data) || (listApi.error && !listApi.data) ? (
        <ErrorState
          message={listApi.error && !listApi.data ? listApi.errorMessage : summaryApi.errorMessage}
          onRetry={() => reloadAll()}
        />
      ) : (
        <>
          {/* Top-level KPIs */}
          {summaryLoading && !summary ? (
            <CardsSkeleton count={3} className="mb-5 grid gap-4 sm:grid-cols-3" />
          ) : (
            <div className="mb-5 grid gap-4 sm:grid-cols-3">
              <StatCard
                label="Total Collected"
                value={formatCurrency(totalCollected)}
                icon={Wallet}
                tone="emerald"
                hint={from || to ? 'Payments received in the selected period' : 'All payments received to date'}
              />
              <StatCard
                label="Transactions"
                value={formatNumber(transactionCount)}
                icon={ReceiptText}
                tone="brand"
                hint="Settled invoice payments"
              />
              <StatCard
                label="Average Ticket"
                value={formatCurrency(avgTicket)}
                icon={CreditCard}
                tone="violet"
                hint="Total collected ÷ transactions"
              />
            </div>
          )}

          {/* Method breakdown */}
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            {methodTotals.map((m) => {
              const meta = METHOD_META[m.key] || METHOD_META.CASH;
              const Icon = meta.icon;
              const active = method === m.key;
              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => setMethod(active ? '' : m.key)}
                  title={active ? 'Click to clear method filter' : `Filter payments by ${m.label}`}
                  className={`card group p-5 text-left transition-all hover:-translate-y-0.5 hover:shadow-elevated ${
                    active ? 'ring-2 ring-brand-500/60' : ''
                  }`}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className={`flex h-10 w-10 items-center justify-center rounded-xl ${meta.iconBox}`}>
                      <Icon className="h-5 w-5" />
                    </span>
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">
                      {formatNumber(m.count)} {m.count === 1 ? 'payment' : 'payments'}
                    </span>
                  </div>
                  <p className="mt-4 text-[13px] font-medium text-slate-500">{m.label}</p>
                  {summaryLoading && !summary ? (
                    <div className="skeleton mt-1 h-7 w-28" />
                  ) : (
                    <p className="mt-0.5 font-display text-[22px] font-extrabold tracking-tight text-slate-900">
                      {formatCurrency(m.amount)}
                    </p>
                  )}
                  <div className="mt-3 flex items-center gap-2">
                    <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-slate-100">
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{ width: `${Math.max(m.amount > 0 ? 4 : 0, m.share)}%`, background: meta.bar }}
                      />
                    </div>
                    <span className="w-9 text-right text-[11px] font-semibold tabular-nums text-slate-500">
                      {m.share.toFixed(0)}%
                    </span>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Filters */}
          <div className="card mb-5 p-4">
            <div className="grid gap-2.5 lg:grid-cols-[minmax(0,1fr)_190px_auto]">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search invoice #, order, customer or reference…"
              />
              <select
                className="input"
                value={method}
                onChange={(e) => setMethod(e.target.value)}
                aria-label="Filter by payment method"
              >
                <option value="">All methods</option>
                {PAYMENT_METHOD_LIST.map((m) => (
                  <option key={m.value} value={m.value}>
                    {m.label}
                  </option>
                ))}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="date"
                  className="input min-w-0 flex-1 lg:w-[148px]"
                  value={from}
                  max={to || undefined}
                  onChange={(e) => setFrom(e.target.value)}
                  aria-label="From date"
                />
                <span className="text-xs text-slate-400">to</span>
                <input
                  type="date"
                  className="input min-w-0 flex-1 lg:w-[148px]"
                  value={to}
                  min={from || undefined}
                  onChange={(e) => setTo(e.target.value)}
                  aria-label="To date"
                />
              </div>
            </div>
            {hasFilters && (
              <div className="mt-3 flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <p className="text-xs text-slate-500">
                  {listApi.data ? (
                    <>
                      <span className="font-semibold text-slate-700">{formatNumber(listApi.data.totalElements)}</span>{' '}
                      {listApi.data.totalElements === 1 ? 'payment' : 'payments'} match the current filters
                    </>
                  ) : (
                    'Filtering payments…'
                  )}
                </p>
                <button
                  type="button"
                  className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                  onClick={resetFilters}
                >
                  <FilterX className="h-3.5 w-3.5" /> Reset filters
                </button>
              </div>
            )}
          </div>

          <SectionCard bodyClassName="p-0">
            {loading ? (
              <TableSkeleton rows={6} cols={7} />
            ) : listApi.error && !listApi.data ? (
              <div className="p-6">
                <ErrorState message={listApi.errorMessage} onRetry={() => reloadAll()} className="border-0 shadow-none" />
              </div>
            ) : rows.length === 0 ? (
              <EmptyState
                icon={Wallet}
                title={hasFilters ? 'No payments match these filters' : 'No payments recorded yet'}
                description={
                  hasFilters
                    ? 'Try clearing the search, choosing a different payment method or widening the date range.'
                    : 'Collect payment against any unpaid invoice and it will show up here in real time.'
                }
                action={
                  hasFilters ? (
                    <button type="button" className="btn-secondary" onClick={resetFilters}>
                      Clear filters
                    </button>
                  ) : (
                    <button type="button" className="btn-accent" onClick={() => setPickerOpen(true)}>
                      <CreditCard className="h-4 w-4" /> Record Payment
                    </button>
                  )
                }
              />
            ) : (
              <>
                <div className="overflow-x-auto">
                  <table className="table-shell min-w-[1020px]">
                    <thead>
                      <tr>
                        <th>Payment</th>
                        <th>Invoice / Order</th>
                        <th>Customer</th>
                        <th>Table</th>
                        <th>Method</th>
                        <th>Cashier</th>
                        <th className="text-right">Amount</th>
                        <th className="text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {rows.map((p) => {
                        const meta = METHOD_META[p.method] || METHOD_META.CASH;
                        return (
                          <tr key={p.id} className="cursor-pointer" onClick={() => navigate(`/billing/${p.invoiceId}`)}>
                            <td>
                              <p className="text-xs font-semibold tabular-nums text-slate-500">TXN-{String(p.id).padStart(5, '0')}</p>
                              <p className="mt-0.5 whitespace-nowrap text-sm font-medium text-slate-900">{formatDateTime(p.paidAt)}</p>
                              {p.reference && (
                                <p className="mt-0.5 max-w-[170px] truncate text-[11px] text-slate-400" title={p.reference}>
                                  Ref: {p.reference}
                                </p>
                              )}
                            </td>
                            <td>
                              <p className="font-semibold text-brand-700">{p.invoiceNumber}</p>
                              <p className="mt-0.5 text-xs text-slate-500">{p.orderNumber}</p>
                            </td>
                            <td className="max-w-[170px] truncate text-slate-600">{p.customerName || 'Walk-in Customer'}</td>
                            <td>
                              <span className="inline-flex rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                                {p.tableNumber ? `Table ${p.tableNumber}` : '—'}
                              </span>
                            </td>
                            <td>
                              <span className={`badge ${meta.tone}`}>
                                <span className={`badge-dot ${meta.dot}`} />
                                {PAYMENT_METHODS[p.method]?.label || p.method}
                              </span>
                            </td>
                            <td className="whitespace-nowrap text-xs text-slate-500">{p.recordedByName || 'System'}</td>
                            <td className="text-right">
                              <p className="font-display text-[15px] font-extrabold tabular-nums text-emerald-700">
                                +{formatCurrency(p.amount)}
                              </p>
                            </td>
                            <td>
                              <div className="flex justify-end">
                                <button
                                  type="button"
                                  className="btn-ghost btn-sm"
                                  onClick={(e) => {
                                    e.stopPropagation();
                                    navigate(`/billing/${p.invoiceId}`);
                                  }}
                                >
                                  View Invoice <ArrowUpRight className="h-3.5 w-3.5" />
                                </button>
                              </div>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
                <Pagination
                  page={listApi.data?.page ?? 0}
                  totalPages={listApi.data?.totalPages ?? 0}
                  totalElements={listApi.data?.totalElements}
                  size={listApi.data?.size ?? PAGE_SIZE}
                  onChange={setPage}
                  label="payments"
                />
              </>
            )}
          </SectionCard>
        </>
      )}

      <UnpaidPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(inv) => {
          setPickerOpen(false);
          setPayInvoice(inv);
        }}
      />

      <PaymentModal
        open={Boolean(payInvoice)}
        invoice={payInvoice}
        onClose={() => setPayInvoice(null)}
        onPaid={() => {
          reloadAll({ silent: true });
        }}
      />
    </div>
  );
}
