import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  AlertTriangle,
  BadgePercent,
  CalendarDays,
  CheckCircle2,
  Clock,
  LayoutGrid,
  Landmark,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
  Wallet,
  UtensilsCrossed,
  ClipboardList,
  ArrowUpRight,
} from 'lucide-react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { useAuth } from '../context/AuthContext';
import { useRestaurant } from '../context/RestaurantContext';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import {
  Avatar,
  CardsSkeleton,
  EmptyState,
  ErrorState,
  PageHeader,
  SectionCard,
  Skeleton,
} from '../components/ui/Primitives';
import { RevenueAreaChart, BarTrendChart, DonutChart, HorizontalBars, MiniBar } from '../components/charts/Charts';
import {
  addDaysISO,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatQty,
  formatRelative,
  startOfMonthISO,
  todayISO,
  formatTime,
} from '../utils/format';
import { CHART_COLORS, PAYMENT_CHART_COLORS, PAYMENT_METHODS, DATE_PRESETS, ORDER_STATUS } from '../utils/constants';

function buildRange(preset) {
  const today = todayISO();
  if (preset === 'today') return { from: today, to: today };
  if (preset === '7d') return { from: addDaysISO(today, -6), to: today };
  if (preset === '30d') return { from: addDaysISO(today, -29), to: today };
  if (preset === 'month') return { from: startOfMonthISO(), to: today };
  return { from: addDaysISO(today, -6), to: today };
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const { user, isAdmin } = useAuth();
  const { restaurantName } = useRestaurant();

  const [preset, setPreset] = useState('7d');
  const [range, setRange] = useState(() => buildRange('7d'));
  const [customFrom, setCustomFrom] = useState(range.from);
  const [customTo, setCustomTo] = useState(range.to);

  const { data, loading, error, errorMessage, reload } = useApi(
    () => api.get('/dashboard', { params: { from: range.from, to: range.to } }).then((r) => r.data),
    [range.from, range.to]
  );

  const selectPreset = (key) => {
    setPreset(key);
    if (key !== 'custom') {
      const next = buildRange(key);
      setRange(next);
      setCustomFrom(next.from);
      setCustomTo(next.to);
    }
  };

  const applyCustom = () => {
    if (!customFrom || !customTo) {
      toast.warning('Please choose both a start and end date.');
      return;
    }
    if (customFrom > customTo) {
      toast.warning('The start date must be on or before the end date.');
      return;
    }
    if ((new Date(customTo) - new Date(customFrom)) / 86400000 > 366) {
      toast.warning('Please choose a range of 366 days or less.');
      return;
    }
    setRange({ from: customFrom, to: customTo });
  };

  const summary = data?.summary;
  const firstName = String(user?.name || 'there').split(' ')[0];
  const isCustomDirty = preset === 'custom' && (customFrom !== range.from || customTo !== range.to);

  const paymentData = useMemo(
    () =>
      (data?.paymentDistribution || []).map((p) => ({
        ...p,
        label: PAYMENT_METHODS[p.label]?.label || p.label,
        color: PAYMENT_CHART_COLORS[p.label] || CHART_COLORS[1],
      })),
    [data]
  );

  const categoryData = useMemo(
    () => (data?.categoryDistribution || []).map((c) => ({ label: c.label, value: Number(c.value), count: c.count })),
    [data]
  );

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Overview"
        title={`Welcome back, ${firstName}`}
        description={`Here's how ${restaurantName} is performing between ${formatDate(range.from)} and ${formatDate(range.to)}.`}
      >
        <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <Link to="/pos" className="btn-primary">
          <Plus className="h-4 w-4" /> New Order
        </Link>
      </PageHeader>

      {/* Date filter */}
      <div className="card mb-6 flex flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          <span className="mr-2 hidden items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-400 sm:inline-flex">
            <CalendarDays className="h-3.5 w-3.5" /> Period
          </span>
          {DATE_PRESETS.map((p) => (
            <button
              key={p.key}
              type="button"
              onClick={() => selectPreset(p.key)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                preset === p.key ? 'bg-navy-950 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {p.label}
            </button>
          ))}
        </div>
        {preset === 'custom' && (
          <div className="flex flex-wrap items-center gap-2">
            <input
              type="date"
              className="input input-sm w-[150px]"
              value={customFrom}
              max={customTo || undefined}
              onChange={(e) => setCustomFrom(e.target.value)}
              aria-label="Start date"
            />
            <span className="text-xs text-slate-400">to</span>
            <input
              type="date"
              className="input input-sm w-[150px]"
              value={customTo}
              min={customFrom || undefined}
              onChange={(e) => setCustomTo(e.target.value)}
              aria-label="End date"
            />
            <button type="button" className="btn-dark btn-sm" onClick={applyCustom} disabled={!isCustomDirty && !loading}>
              Apply
            </button>
          </div>
        )}
        <p className="text-xs text-slate-500">
          Showing <span className="font-semibold text-slate-700">{formatDate(range.from)}</span> –{' '}
          <span className="font-semibold text-slate-700">{formatDate(range.to)}</span>
        </p>
      </div>

      {error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : (
        <>
          {/* KPI cards */}
          {loading && !data ? (
            <CardsSkeleton count={8} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Revenue Collected"
                value={formatCurrency(summary?.revenue)}
                icon={Wallet}
                tone="emerald"
                hint={`${summary?.paidOrders ?? 0} paid orders · ${formatCurrency(summary?.totalTax)} GST`}
              />
              <StatCard
                label="Total Orders"
                value={summary?.totalOrders ?? 0}
                icon={ShoppingBag}
                tone="brand"
                hint={`${summary?.cancelledOrders ?? 0} cancelled · ${summary?.paidOrders ?? 0} paid`}
              />
              <StatCard
                label="Avg Order Value"
                value={formatCurrency(summary?.averageOrderValue)}
                icon={TrendingUp}
                tone="violet"
                hint="Average bill value for the period"
              />
              <StatCard
                label="Pending Payments"
                value={formatCurrency(summary?.pendingPayments)}
                icon={Clock}
                tone="amber"
                hint="Unpaid invoices awaiting collection"
              />
              <StatCard
                label="Active Tables"
                value={`${summary?.occupiedTables ?? 0} / ${(summary?.occupiedTables ?? 0) + (summary?.availableTables ?? 0) + (summary?.reservedTables ?? 0)}`}
                icon={LayoutGrid}
                tone="rose"
                hint={`${summary?.availableTables ?? 0} available · ${summary?.reservedTables ?? 0} reserved`}
              />
              <StatCard
                label="Total Customers"
                value={summary?.totalCustomers ?? 0}
                icon={Users}
                tone="sky"
                hint="Registered diners in your database"
              />
              <StatCard
                label="GST Collected"
                value={formatCurrency(summary?.totalTax)}
                icon={Landmark}
                tone="slate"
                hint="Tax on paid invoices in this period"
              />
              <StatCard
                label="Discounts Given"
                value={formatCurrency(summary?.totalDiscount)}
                icon={BadgePercent}
                tone="rose"
                hint="Promotions & comps in this period"
              />
            </div>
          )}

          {/* Revenue + payment mix */}
          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <SectionCard
              className="xl:col-span-2"
              title="Revenue Trend"
              subtitle="Collected payments over the selected period"
              icon={TrendingUp}
              action={
                <span className="rounded-full bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-emerald-700">
                  {formatCurrency(summary?.revenue)} total
                </span>
              }
            >
              {loading && !data ? <Skeleton className="h-[280px] w-full" /> : <RevenueAreaChart data={data?.dailyRevenue || []} height={280} />}
            </SectionCard>

            <SectionCard title="Payment Mix" subtitle="How guests prefer to pay" icon={Wallet}>
              {loading && !data ? (
                <Skeleton className="h-[230px] w-full" />
              ) : (
                <DonutChart data={paymentData} colors={CHART_COLORS} height={210} centerTitle="Collected" />
              )}
            </SectionCard>
          </div>

          {/* Weekly / Monthly / Categories */}
          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <SectionCard title="Weekly Sales" subtitle="Last 8 weeks of collections" icon={CalendarDays}>
              {loading && !data ? <Skeleton className="h-[240px] w-full" /> : (
                <BarTrendChart data={data?.weeklySales || []} height={240} color="#10b981" name="Weekly sales" />
              )}
            </SectionCard>
            <SectionCard title="Monthly Revenue" subtitle="Rolling 6-month view" icon={TrendingUp}>
              {loading && !data ? <Skeleton className="h-[240px] w-full" /> : (
                <BarTrendChart data={data?.monthlyRevenue || []} height={240} color="#4f46e5" name="Monthly revenue" />
              )}
            </SectionCard>
            <SectionCard title="Sales by Category" subtitle="Revenue split across the menu" icon={UtensilsCrossed}>
              {loading && !data ? <Skeleton className="h-[240px] w-full" /> : (
                <HorizontalBars
                  data={categoryData}
                  palette={CHART_COLORS}
                  metaFormatter={(row) => `${row.count} sold`}
                />
              )}
            </SectionCard>
          </div>

          {/* Recent orders + low stock */}
          <div className="mt-5 grid gap-5 xl:grid-cols-3">
            <SectionCard
              className="xl:col-span-2"
              title="Recent Orders"
              subtitle="Latest activity in the selected period"
              icon={ClipboardList}
              bodyClassName="p-0"
              action={
                <Link to="/orders" className="btn-ghost btn-sm">
                  View all <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {loading && !data ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2, 3].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (data?.recentOrders || []).length === 0 ? (
                <EmptyState
                  compact
                  icon={ClipboardList}
                  title="No orders in this period"
                  description="Try a wider date range or create a new order from the POS."
                  action={
                    <Link to="/pos" className="btn-primary btn-sm">
                      <Plus className="h-3.5 w-3.5" /> New Order
                    </Link>
                  }
                />
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-shell min-w-[680px]">
                    <thead>
                      <tr>
                        <th>Order</th>
                        <th>Table</th>
                        <th>Customer</th>
                        <th>Status</th>
                        <th>Payment</th>
                        <th className="text-right">Amount</th>
                        <th className="text-right">Time</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentOrders.map((order) => (
                        <tr
                          key={order.id}
                          className="cursor-pointer"
                          onClick={() => navigate(`/orders/${order.id}`)}
                        >
                          <td>
                            <p className="font-semibold text-slate-900">{order.orderNumber}</p>
                            <p className="text-xs text-slate-400">{order.itemCount} items · {order.createdByName || '—'}</p>
                          </td>
                          <td>
                            <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
                              {order.tableNumber}
                            </span>
                          </td>
                          <td className="max-w-[150px] truncate text-slate-600">{order.customerName || 'Walk-in'}</td>
                          <td>
                            <StatusBadge status={order.status} map="order" />
                          </td>
                          <td>
                            <StatusBadge status={order.paymentStatus} map="payment" />
                          </td>
                          <td className="text-right font-display font-bold text-slate-900">{formatCurrency(order.totalAmount)}</td>
                          <td className="text-right text-xs text-slate-500">{formatRelative(order.createdAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>

            <div className="space-y-5">
              <SectionCard
                title="Low Stock Alerts"
                subtitle="Ingredients at or below minimum level"
                icon={AlertTriangle}
                action={
                  isAdmin ? (
                    <Link to="/inventory" className="btn-ghost btn-sm">
                      Manage <ArrowUpRight className="h-3.5 w-3.5" />
                    </Link>
                  ) : null
                }
              >
                {loading && !data ? (
                  <div className="space-y-3">
                    {[0, 1].map((i) => (
                      <Skeleton key={i} className="h-14 w-full" />
                    ))}
                  </div>
                ) : (data?.lowStock || []).length === 0 ? (
                  <div className="flex items-center gap-3 rounded-xl bg-emerald-50 px-4 py-3.5">
                    <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600" />
                    <p className="text-sm font-medium text-emerald-800">All ingredients are above their minimum stock level.</p>
                  </div>
                ) : (
                  <ul className="space-y-3">
                    {data.lowStock.map((item) => {
                      const ratio = Number(item.minimumStock) > 0 ? (Number(item.quantity) / Number(item.minimumStock)) * 100 : 0;
                      return (
                        <li key={item.id} className="rounded-xl border border-amber-200/70 bg-amber-50/60 p-3.5">
                          <div className="flex items-start justify-between gap-3">
                            <div className="min-w-0">
                              <p className="truncate text-sm font-bold text-slate-900">{item.name}</p>
                              <p className="mt-0.5 text-xs text-slate-500">
                                <span className="font-semibold text-amber-700">
                                  {formatQty(item.quantity)} {item.unit}
                                </span>{' '}
                                left · min {formatQty(item.minimumStock)} {item.unit}
                              </p>
                            </div>
                            <span className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-amber-100 text-amber-700">
                              <AlertTriangle className="h-4 w-4" />
                            </span>
                          </div>
                          <MiniBar value={Math.min(ratio, 100)} max={100} color={ratio < 50 ? '#e11d48' : '#f59e0b'} className="mt-3" />
                        </li>
                      );
                    })}
                  </ul>
                )}
              </SectionCard>

              <SectionCard title="Top Selling Items" subtitle="Most ordered dishes in this period" icon={UtensilsCrossed}>
                {loading && !data ? (
                  <div className="space-y-3">
                    {[0, 1, 2].map((i) => (
                      <Skeleton key={i} className="h-10 w-full" />
                    ))}
                  </div>
                ) : (
                  <HorizontalBars
                    data={(data?.popularItems || []).map((p) => ({ label: p.name, value: Number(p.revenue), quantity: p.quantity }))}
                    color="#10b981"
                    palette={['#10b981', '#14b8a6', '#0ea5e9', '#6366f1', '#8b5cf6']}
                    metaFormatter={(row) => `×${row.quantity}`}
                    emptyMessage="No items sold in this period"
                  />
                )}
              </SectionCard>
            </div>
          </div>

          {/* Recent payments */}
          <div className="mt-5">
            <SectionCard
              title="Recent Payments"
              subtitle="Latest settled invoices"
              icon={ReceiptText}
              bodyClassName="p-0"
              action={
                <Link to="/payments" className="btn-ghost btn-sm">
                  All payments <ArrowUpRight className="h-3.5 w-3.5" />
                </Link>
              }
            >
              {loading && !data ? (
                <div className="space-y-3 p-5">
                  {[0, 1, 2].map((i) => (
                    <Skeleton key={i} className="h-10 w-full" />
                  ))}
                </div>
              ) : (data?.recentPayments || []).length === 0 ? (
                <EmptyState compact icon={ReceiptText} title="No payments collected yet" description="Payments recorded in this period will appear here." />
              ) : (
                <div className="overflow-x-auto">
                  <table className="table-shell min-w-[760px]">
                    <thead>
                      <tr>
                        <th>Invoice</th>
                        <th>Customer</th>
                        <th>Method</th>
                        <th>Reference</th>
                        <th>Cashier</th>
                        <th className="text-right">Amount</th>
                        <th className="text-right">Paid at</th>
                      </tr>
                    </thead>
                    <tbody>
                      {data.recentPayments.map((payment) => (
                        <tr
                          key={payment.id}
                          className="cursor-pointer"
                          onClick={() => payment.invoiceId && navigate(`/billing/${payment.invoiceId}`)}
                        >
                          <td>
                            <p className="font-semibold text-slate-900">{payment.invoiceNumber}</p>
                            <p className="text-xs text-slate-400">Order {payment.orderNumber}</p>
                          </td>
                          <td>
                            <div className="flex items-center gap-2.5">
                              <Avatar name={payment.customerName || 'Walk-in'} size="xs" />
                              <span className="max-w-[140px] truncate text-slate-600">{payment.customerName || 'Walk-in'}</span>
                            </div>
                          </td>
                          <td>
                            <span className="badge bg-brand-50 text-brand-700">{PAYMENT_METHODS[payment.method]?.label || payment.method}</span>
                          </td>
                          <td className="max-w-[150px] truncate text-xs text-slate-500">{payment.reference || '—'}</td>
                          <td className="text-slate-600">{payment.recordedByName || '—'}</td>
                          <td className="text-right font-display font-bold text-emerald-700">{formatCurrency(payment.amount)}</td>
                          <td className="text-right text-xs text-slate-500">{formatDateTime(payment.paidAt)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </SectionCard>
          </div>
        </>
      )}
    </div>
  );
}
