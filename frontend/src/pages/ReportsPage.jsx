import { useMemo, useState } from 'react';
import {
  BadgePercent,
  CalendarDays,
  CheckCircle2,
  ClipboardList,
  CreditCard,
  Download,
  FileText,
  Flame,
  Landmark,
  Printer,
  ReceiptText,
  RefreshCw,
  ShoppingBag,
  TrendingUp,
  Users,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import api from '../api/client';
import { useApi } from '../hooks/useApi';
import { useRestaurant } from '../context/RestaurantContext';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/ui/StatCard';
import {
  CardsSkeleton,
  ErrorState,
  PageHeader,
  SectionCard,
  Skeleton,
} from '../components/ui/Primitives';
import {
  DonutChart,
  HorizontalBars,
  RevenueAreaChart,
} from '../components/charts/Charts';
import {
  CHART_COLORS,
  DATE_PRESETS,
  ORDER_STATUS,
  PAYMENT_CHART_COLORS,
  PAYMENT_METHODS,
} from '../utils/constants';
import { downloadCsv } from '../utils/csv';
import {
  addDaysISO,
  formatCurrency,
  formatDate,
  formatDateTime,
  formatNumber,
  startOfMonthISO,
  todayISO,
} from '../utils/format';

const STATUS_CHART_COLORS = {
  PENDING: '#94a3b8',
  CONFIRMED: '#0ea5e9',
  PREPARING: '#f59e0b',
  READY: '#8b5cf6',
  COMPLETED: '#10b981',
  CANCELLED: '#f43f5e',
};

function buildRange(preset) {
  const today = todayISO();
  if (preset === 'today') return { from: today, to: today };
  if (preset === '7d') return { from: addDaysISO(today, -6), to: today };
  if (preset === '30d') return { from: addDaysISO(today, -29), to: today };
  if (preset === 'month') return { from: startOfMonthISO(), to: today };
  return { from: addDaysISO(today, -29), to: today };
}

function ChartSkeleton({ height = 280 }) {
  return (
    <div className="space-y-3">
      <Skeleton className="h-3 w-28" />
      <div className="skeleton w-full rounded-xl" style={{ height }} />
    </div>
  );
}

export default function ReportsPage() {
  const toast = useToast();
  const { restaurantName } = useRestaurant();

  const [preset, setPreset] = useState('30d');
  const [range, setRange] = useState(() => buildRange('30d'));
  const [customFrom, setCustomFrom] = useState(range.from);
  const [customTo, setCustomTo] = useState(range.to);

  const { data, loading, error, errorMessage, reload } = useApi(
    () => api.get('/reports', { params: { from: range.from, to: range.to } }).then((r) => r.data),
    [range.from, range.to]
  );

  const initialLoading = loading && !data;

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
      toast.warning('Please choose both a start and an end date.');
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

  const isCustomDirty = preset === 'custom' && (customFrom !== range.from || customTo !== range.to);
  const summary = data?.summary;

  const dailyData = useMemo(
    () => (data?.dailySales || []).map((d) => ({ label: d.label, value: Number(d.value || 0), count: d.count })),
    [data]
  );

  const paymentData = useMemo(
    () =>
      (data?.paymentMethods || [])
        .map((p) => ({
          label: PAYMENT_METHODS[p.label]?.label || p.label,
          value: Number(p.value || 0),
          color: PAYMENT_CHART_COLORS[p.label] || CHART_COLORS[0],
        }))
        .filter((p) => p.value > 0),
    [data]
  );

  const categoryData = useMemo(
    () =>
      (data?.categoryRevenue || []).map((c) => ({
        label: c.label,
        value: Number(c.value || 0),
        count: Number(c.count || 0),
      })),
    [data]
  );

  const statusData = useMemo(
    () =>
      (data?.statusBreakdown || [])
        .map((s) => ({
          label: ORDER_STATUS[s.label]?.label || s.label,
          value: Number(s.value || 0),
          color: STATUS_CHART_COLORS[s.label] || '#64748b',
        }))
        .filter((s) => s.value > 0),
    [data]
  );

  const bestSellerData = useMemo(
    () =>
      (data?.bestSellers || []).map((b) => ({
        label: b.name,
        value: Number(b.revenue || 0),
        quantity: Number(b.quantity || 0),
      })),
    [data]
  );

  const topCustomerData = useMemo(
    () =>
      (data?.topCustomers || []).map((c) => ({
        label: c.name,
        value: Number(c.spend || 0),
        orders: Number(c.orders || 0),
      })),
    [data]
  );

  const handleExport = () => {
    if (!data || !summary) {
      toast.warning('Report data is still loading.');
      return;
    }
    const fromDate = data.from || range.from;
    const toDate = data.to || range.to;
    const rows = [];
    const push = (section, metric, value, detail = '') => rows.push({ section, metric, value, detail });

    push('Summary', 'Revenue Collected', summary.revenueCollected, `${formatDate(fromDate)} to ${formatDate(toDate)}`);
    push('Summary', 'Order Value', summary.orderValue, 'Non-cancelled orders');
    push('Summary', 'Total Orders', summary.totalOrders, `${summary.cancelledOrders} cancelled`);
    push('Summary', 'Average Order Value', summary.averageOrderValue, '');
    push('Summary', 'Tax Collected', summary.taxCollected, 'GST on paid invoices');
    push('Summary', 'Discounts Given', summary.discountGiven, 'Discounts on paid invoices');
    push('Summary', 'Paid Orders', summary.paidOrders, `${summary.totalOrders} total orders`);
    push('Summary', 'Cancelled Orders', summary.cancelledOrders, '');
    push('Summary', 'Invoices Issued', summary.totalInvoices, `${summary.paidInvoices} paid, ${summary.unpaidInvoices} unpaid`);

    (data.dailySales || []).forEach((d) => push('Daily Sales', d.label, d.value, `${d.count ?? 0} payments`));
    (data.bestSellers || []).forEach((b) => push('Best Sellers', b.name, b.revenue, `${b.quantity} sold`));
    (data.categoryRevenue || []).forEach((c) => push('Category Revenue', c.label, c.value, `${c.count ?? 0} items sold`));
    (data.paymentMethods || []).forEach((p) =>
      push('Payment Methods', PAYMENT_METHODS[p.label]?.label || p.label, p.value, `${p.count ?? 0} payments`)
    );
    (data.statusBreakdown || []).forEach((s) =>
      push('Order Status', ORDER_STATUS[s.label]?.label || s.label, s.value, `${s.count ?? s.value} orders`)
    );
    (data.topCustomers || []).forEach((c) => push('Top Customers', c.name, c.spend, `${c.orders} orders`));

    downloadCsv(
      `restroflow-report-${fromDate}-to-${toDate}.csv`,
      [
        { label: 'Section', key: 'section' },
        { label: 'Metric', value: (r) => r.metric },
        { label: 'Value', value: (r) => r.value },
        { label: 'Detail', value: (r) => r.detail },
      ],
      rows
    );
    toast.success(`Report exported as restroflow-report-${fromDate}-to-${toDate}.csv`);
  };

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="animate-fade-in">
      <div className="no-print">
        <PageHeader
          eyebrow="Management"
          title="Reports & Analytics"
          description="Sales, tax, discounts, payment mix and best sellers for any period. Print a clean report or export every number to CSV."
        >
          <button
            type="button"
            className="btn-secondary"
            onClick={() => reload({ silent: true })}
            disabled={loading}
          >
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <button type="button" className="btn-secondary" onClick={handleExport} disabled={!data || loading}>
            <Download className="h-4 w-4" /> Export CSV
          </button>
          <button type="button" className="btn-primary" onClick={handlePrint} disabled={!data}>
            <Printer className="h-4 w-4" /> Print Report
          </button>
        </PageHeader>

        {/* Date range controls */}
        <div className="card mb-5 flex flex-col gap-3 p-3 sm:p-4 lg:flex-row lg:items-center lg:justify-between">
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
              <button type="button" className="btn-dark btn-sm" onClick={applyCustom} disabled={!isCustomDirty}>
                Apply
              </button>
            </div>
          )}
          <p className="text-xs text-slate-500">
            {loading ? 'Updating…' : 'Report period'}:{' '}
            <span className="font-semibold text-slate-700">{formatDate(data?.from || range.from)}</span> –{' '}
            <span className="font-semibold text-slate-700">{formatDate(data?.to || range.to)}</span>
          </p>
        </div>
      </div>

      {error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : (
        <div className={`print-area space-y-5 transition-opacity ${loading && data ? 'opacity-70' : ''}`}>
          {/* Letterhead shown only when printing */}
          <div className="hidden border-b-2 border-navy-950 pb-4 print:block">
            <div className="flex items-start justify-between gap-6">
              <div>
                <p className="text-[10px] font-bold uppercase tracking-[0.2em] text-brand-600">RestroFlow</p>
                <h1 className="mt-1 font-display text-2xl font-extrabold text-navy-950">Sales &amp; Analytics Report</h1>
                <p className="mt-1 text-sm text-slate-500">
                  Reporting period: {formatDate(data?.from || range.from)} – {formatDate(data?.to || range.to)}
                </p>
              </div>
              <div className="text-right text-xs text-slate-500">
                <p className="text-sm font-bold text-slate-800">{restaurantName}</p>
                <p className="mt-1">Generated {formatDateTime(new Date())}</p>
              </div>
            </div>
          </div>

          {/* KPI cards */}
          {initialLoading ? (
            <CardsSkeleton count={8} className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4" />
          ) : (
            <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
              <StatCard
                label="Revenue Collected"
                value={formatCurrency(summary?.revenueCollected)}
                icon={Wallet}
                tone="emerald"
                hint={`${formatNumber(summary?.paidInvoices ?? 0)} paid invoices settled`}
              />
              <StatCard
                label="Order Value"
                value={formatCurrency(summary?.orderValue)}
                icon={ReceiptText}
                tone="brand"
                hint="Value of non-cancelled orders"
              />
              <StatCard
                label="Total Orders"
                value={formatNumber(summary?.totalOrders)}
                icon={ShoppingBag}
                tone="violet"
                hint={`${formatNumber(summary?.cancelledOrders ?? 0)} cancelled orders`}
              />
              <StatCard
                label="Avg Order Value"
                value={formatCurrency(summary?.averageOrderValue)}
                icon={TrendingUp}
                tone="sky"
                hint="Order value ÷ total orders"
              />
              <StatCard
                label="Tax Collected"
                value={formatCurrency(summary?.taxCollected)}
                icon={Landmark}
                tone="navy"
                hint="GST on paid invoices in period"
              />
              <StatCard
                label="Discounts Given"
                value={formatCurrency(summary?.discountGiven)}
                icon={BadgePercent}
                tone="amber"
                hint="Discounts on paid invoices in period"
              />
              <StatCard
                label="Paid Orders"
                value={formatNumber(summary?.paidOrders)}
                icon={CheckCircle2}
                tone="emerald"
                hint={`${formatNumber(summary?.totalOrders ?? 0)} total orders placed`}
              />
              <StatCard
                label="Invoices Issued"
                value={formatNumber(summary?.totalInvoices)}
                icon={FileText}
                tone="slate"
                hint={`${formatNumber(summary?.paidInvoices ?? 0)} paid · ${formatNumber(summary?.unpaidInvoices ?? 0)} unpaid`}
              />
            </div>
          )}

          {initialLoading ? (
            <>
              <div className="grid gap-5 xl:grid-cols-3">
                <div className="card p-6 xl:col-span-2">
                  <ChartSkeleton height={290} />
                </div>
                <div className="card p-6">
                  <ChartSkeleton height={240} />
                </div>
              </div>
              <div className="grid gap-5 lg:grid-cols-2">
                <div className="card p-6">
                  <ChartSkeleton height={220} />
                </div>
                <div className="card p-6">
                  <ChartSkeleton height={220} />
                </div>
              </div>
            </>
          ) : (
            <>
              {/* Row 1: sales trend + payment mix */}
              <div className="grid gap-5 xl:grid-cols-3">
                <SectionCard
                  className="print-avoid-break xl:col-span-2"
                  title="Sales Trend"
                  subtitle={`Daily revenue collected from ${formatDate(data?.from || range.from)} to ${formatDate(data?.to || range.to)}`}
                  icon={TrendingUp}
                >
                  <RevenueAreaChart data={dailyData} height={290} name="Revenue" color="#4f46e5" />
                </SectionCard>
                <SectionCard
                  className="print-avoid-break"
                  title="Payment Methods"
                  subtitle="Share of collected revenue"
                  icon={CreditCard}
                >
                  <DonutChart
                    data={paymentData}
                    colorKey="color"
                    height={200}
                    centerTitle="Collected"
                    valueFormatter={formatCurrency}
                  />
                </SectionCard>
              </div>

              {/* Row 2: category revenue + order status */}
              <div className="grid gap-5 lg:grid-cols-2">
                <SectionCard
                  className="print-avoid-break"
                  title="Category Revenue"
                  subtitle="Which sections of the menu drive sales"
                  icon={UtensilsCrossed}
                >
                  <HorizontalBars
                    data={categoryData}
                    valueFormatter={formatCurrency}
                    metaFormatter={(row) => `${formatNumber(row.count)} sold`}
                    palette={CHART_COLORS}
                    emptyMessage="No category sales in this period"
                  />
                </SectionCard>
                <SectionCard
                  className="print-avoid-break"
                  title="Order Status Breakdown"
                  subtitle="Every order placed in the selected period"
                  icon={ClipboardList}
                >
                  <DonutChart
                    data={statusData}
                    colorKey="color"
                    height={200}
                    centerTitle="Orders"
                    valueFormatter={formatNumber}
                  />
                </SectionCard>
              </div>

              {/* Row 3: best sellers + top customers */}
              <div className="grid gap-5 lg:grid-cols-2">
                <SectionCard
                  className="print-avoid-break"
                  title="Best Sellers"
                  subtitle="Top dishes ranked by revenue"
                  icon={Flame}
                >
                  <HorizontalBars
                    data={bestSellerData}
                    valueFormatter={formatCurrency}
                    metaFormatter={(row) => `${formatNumber(row.quantity)} sold`}
                    palette={CHART_COLORS}
                    emptyMessage="No items sold in this period"
                  />
                </SectionCard>
                <SectionCard
                  className="print-avoid-break"
                  title="Top Customers"
                  subtitle="Highest spending diners in this period"
                  icon={Users}
                >
                  <HorizontalBars
                    data={topCustomerData}
                    valueFormatter={formatCurrency}
                    metaFormatter={(row) => `${formatNumber(row.orders)} ${row.orders === 1 ? 'order' : 'orders'}`}
                    color="#10b981"
                    emptyMessage="No customer orders in this period"
                  />
                </SectionCard>
              </div>
            </>
          )}

          {/* Print footer */}
          <div className="hidden border-t border-slate-200 pt-3 text-center text-[10px] text-slate-400 print:block">
            {restaurantName} · Sales &amp; Analytics Report · {formatDate(data?.from || range.from)} –{' '}
            {formatDate(data?.to || range.to)} · Generated by RestroFlow
          </div>
        </div>
      )}
    </div>
  );
}
