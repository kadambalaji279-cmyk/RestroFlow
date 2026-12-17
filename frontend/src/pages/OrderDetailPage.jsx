import { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import {
  AlertCircle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  ChefHat,
  Clock,
  CreditCard,
  FileText,
  Flame,
  Printer,
  ReceiptText,
  RefreshCw,
  StickyNote,
  Table2,
  User,
  XCircle,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import PaymentModal from '../components/PaymentModal';
import StatusBadge from '../components/ui/StatusBadge';
import { ErrorState, PageHeader, SectionCard, Skeleton, Spinner } from '../components/ui/Primitives';
import { ORDER_ACTION_LABEL, NEXT_ORDER_STATUSES, ORDER_STATUS_FLOW } from '../utils/constants';
import { formatCurrency, formatDateTime, formatTime } from '../utils/format';

function VegDot({ vegetarian }) {
  return (
    <span
      className="inline-flex h-4 w-4 shrink-0 items-center justify-center rounded-[3px] border-2 bg-white"
      style={{ borderColor: vegetarian ? '#16a34a' : '#dc2626' }}
      title={vegetarian ? 'Vegetarian' : 'Non-vegetarian'}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: vegetarian ? '#16a34a' : '#dc2626' }} />
    </span>
  );
}

const STEP_ICONS = {
  PENDING: Clock,
  CONFIRMED: CheckCircle2,
  PREPARING: ChefHat,
  READY: Flame,
  COMPLETED: Banknote,
};

function WorkflowStepper({ status }) {
  const activeIndex = ORDER_STATUS_FLOW.indexOf(status);
  if (status === 'CANCELLED') {
    return (
      <div className="flex items-center gap-3 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
        <XCircle className="h-5 w-5 shrink-0" />
        <div>
          <p className="font-bold">Order cancelled</p>
          <p className="text-xs text-rose-700">The table was released, deducted stock restored and any unpaid invoice voided.</p>
        </div>
      </div>
    );
  }
  return (
    <ol className="flex items-start">
      {ORDER_STATUS_FLOW.map((step, index) => {
        const Icon = STEP_ICONS[step] || Clock;
        const done = index < activeIndex;
        const current = index === activeIndex;
        return (
          <li key={step} className="relative flex flex-1 flex-col items-center text-center">
            {index > 0 && (
              <span
                className={`absolute left-[-50%] top-[18px] h-0.5 w-full ${index <= activeIndex ? 'bg-emerald-400' : 'bg-slate-200'}`}
                aria-hidden="true"
              />
            )}
            <span
              className={`relative z-[1] flex h-9 w-9 items-center justify-center rounded-full border-2 transition-colors ${
                done
                  ? 'border-emerald-500 bg-emerald-500 text-white'
                  : current
                    ? 'border-brand-600 bg-brand-600 text-white ring-4 ring-brand-500/15'
                    : 'border-slate-200 bg-white text-slate-400'
              }`}
            >
              {done ? <CheckCircle2 className="h-[18px] w-[18px]" /> : <Icon className="h-4 w-4" />}
            </span>
            <span
              className={`mt-2 text-[11px] font-bold uppercase tracking-wide ${
                current ? 'text-brand-700' : done ? 'text-emerald-700' : 'text-slate-400'
              }`}
            >
              {step === 'COMPLETED' ? 'Completed' : step === 'PREPARING' ? 'Preparing' : step === 'CONFIRMED' ? 'Confirmed' : step === 'READY' ? 'Ready' : 'Pending'}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

export default function OrderDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();

  const { data: order, setData: setOrder, loading, error, errorMessage, reload } = useApi(
    () => api.get(`/orders/${id}`).then((r) => r.data),
    [id]
  );

  const [updating, setUpdating] = useState('');
  const [generating, setGenerating] = useState(false);
  const [payInvoice, setPayInvoice] = useState(null);

  const nextForward = useMemo(() => {
    if (!order) return [];
    return (NEXT_ORDER_STATUSES[order.status] || []).filter((s) => s !== 'CANCELLED');
  }, [order]);
  const canCancel = order ? (NEXT_ORDER_STATUSES[order.status] || []).includes('CANCELLED') : false;
  const isFinal = order && (order.status === 'COMPLETED' || order.status === 'CANCELLED');

  const changeStatus = async (target) => {
    if (!order || updating) return;
    setUpdating(target);
    try {
      const { data } = await api.patch(`/orders/${order.id}/status`, { status: target });
      setOrder((prev) => ({ ...prev, ...data }));
      if (target === 'COMPLETED') toast.success(`${order.orderNumber} completed and the table is free again.`, 'Order completed');
      else if (target === 'READY') toast.success(`${order.orderNumber} is ready to be served.`, 'Order ready');
      else if (target === 'PREPARING') toast.success(`Kitchen is preparing ${order.orderNumber}.`, 'Preparation started');
      else if (target === 'CONFIRMED') toast.success(`${order.orderNumber} confirmed.`);
      await reload({ silent: true });
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to update the order status.'));
      await reload({ silent: true });
    } finally {
      setUpdating('');
    }
  };

  const handleCancel = async () => {
    if (!order || updating) return;
    const ok = await confirm({
      title: `Cancel ${order.orderNumber}?`,
      message:
        'Cancelling releases the table, restores recipe-linked stock deducted for this order and voids an unpaid invoice. This action cannot be undone.',
      confirmLabel: 'Cancel Order',
      cancelLabel: 'Keep Order',
      tone: 'danger',
    });
    if (ok) changeStatus('CANCELLED');
  };

  const handleGenerateInvoice = async () => {
    if (!order || generating) return;
    setGenerating(true);
    try {
      const { data: invoice } = await api.post('/invoices', { orderId: order.id });
      toast.success(`Invoice ${invoice.invoiceNumber} is ready.`, 'Invoice generated');
      await reload({ silent: true });
      return invoice;
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to generate the invoice.'));
      return null;
    } finally {
      setGenerating(false);
    }
  };

  const handleBillAndCollect = async () => {
    if (!order) return;
    if (order.invoice?.id) {
      setPayInvoice({
        id: order.invoice.id,
        invoiceNumber: order.invoice.invoiceNumber,
        totalAmount: order.invoice.totalAmount,
        customerName: order.customerName,
        tableNumber: order.tableNumber,
        orderNumber: order.orderNumber,
        orderId: order.id,
      });
      return;
    }
    const invoice = await handleGenerateInvoice();
    if (invoice) {
      setPayInvoice({
        id: invoice.id,
        invoiceNumber: invoice.invoiceNumber,
        totalAmount: invoice.totalAmount,
        customerName: order.customerName,
        tableNumber: order.tableNumber,
        orderNumber: order.orderNumber,
        orderId: order.id,
      });
    }
  };

  if (loading && !order) {
    return (
      <div>
        <Skeleton className="mb-4 h-4 w-28" />
        <Skeleton className="mb-6 h-9 w-64" />
        <div className="grid gap-5 xl:grid-cols-3">
          <div className="card space-y-3 p-6 xl:col-span-2">
            {[0, 1, 2, 3].map((i) => (
              <Skeleton key={i} className="h-12 w-full" />
            ))}
          </div>
          <div className="card space-y-3 p-6">
            {[0, 1, 2, 3, 4].map((i) => (
              <Skeleton key={i} className="h-8 w-full" />
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (error || !order) {
    return (
      <div>
        <Link to="/orders" className="btn-ghost btn-sm mb-4 -ml-2">
          <ArrowLeft className="h-4 w-4" /> Back to Orders
        </Link>
        <ErrorState message={errorMessage || 'This order could not be found.'} onRetry={() => reload()} />
      </div>
    );
  }

  const paid = order.paymentStatus === 'PAID';
  const showCollectInsteadOfComplete = order.status === 'READY' && !paid;

  return (
    <div className="animate-fade-in">
      <Link to="/orders" className="btn-ghost btn-sm mb-3 -ml-2">
        <ArrowLeft className="h-4 w-4" /> Back to Orders
      </Link>

      <PageHeader
        eyebrow="Order Details"
        title={order.orderNumber}
        description={`Placed ${formatDateTime(order.createdAt)} by ${order.createdByName || 'staff'} · Table ${order.tableNumber}`}
      >
        <StatusBadge status={order.status} map="order" />
        <StatusBadge status={order.paymentStatus} map="payment" />
        <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
      </PageHeader>

      {/* Workflow */}
      <div className="card mb-5 p-5 sm:p-6">
        <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-slate-900">Order Workflow</h2>
            <p className="text-xs text-slate-500">Move the order through the kitchen and billing stages.</p>
          </div>
          {order.completedAt && (
            <span className="badge bg-emerald-50 text-emerald-700">
              <CheckCircle2 className="h-3.5 w-3.5" /> Completed at {formatTime(order.completedAt)}
            </span>
          )}
        </div>
        <WorkflowStepper status={order.status} />
      </div>

      <div className="grid gap-5 xl:grid-cols-3">
        {/* Items + totals */}
        <div className="space-y-5 xl:col-span-2">
          <SectionCard title="Order Items" subtitle={`${order.items?.length || 0} line items`} icon={ReceiptText} bodyClassName="p-0">
            <div className="overflow-x-auto">
              <table className="table-shell min-w-[560px]">
                <thead>
                  <tr>
                    <th>Item</th>
                    <th className="text-center">Qty</th>
                    <th className="text-right">Unit Price</th>
                    <th className="text-right">Line Total</th>
                  </tr>
                </thead>
                <tbody>
                  {(order.items || []).map((item) => (
                    <tr key={item.id} className="hover:bg-transparent">
                      <td>
                        <div className="flex items-start gap-2.5">
                          <span className="mt-0.5">
                            <VegDot vegetarian={item.vegetarian} />
                          </span>
                          <div>
                            <p className="font-semibold text-slate-900">{item.name}</p>
                            {item.specialInstructions && (
                              <p className="mt-1 inline-block rounded-md bg-amber-50 px-2 py-0.5 text-[11px] font-medium text-amber-800">
                                Note: {item.specialInstructions}
                              </p>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="text-center">
                        <span className="inline-flex h-7 min-w-[28px] items-center justify-center rounded-lg bg-slate-100 px-1.5 text-xs font-bold text-slate-700">
                          {item.quantity}
                        </span>
                      </td>
                      <td className="text-right text-slate-600">{formatCurrency(item.unitPrice)}</td>
                      <td className="text-right font-semibold text-slate-900">{formatCurrency(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals */}
            <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4 sm:px-6">
              <div className="ml-auto max-w-xs space-y-2 text-sm">
                <div className="flex justify-between text-slate-600">
                  <span>Subtotal</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(order.subtotal)}</span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>Discount</span>
                  <span className={`font-semibold ${Number(order.discountAmount) > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
                    − {formatCurrency(order.discountAmount)}
                  </span>
                </div>
                <div className="flex justify-between text-slate-600">
                  <span>GST ({Number(order.taxRate)}%)</span>
                  <span className="font-semibold text-slate-800">{formatCurrency(order.taxAmount)}</span>
                </div>
                <div className="flex items-center justify-between border-t border-dashed border-slate-300 pt-2.5">
                  <span className="font-display text-base font-bold text-slate-900">Grand Total</span>
                  <span className="font-display text-xl font-extrabold text-slate-900">{formatCurrency(order.totalAmount)}</span>
                </div>
              </div>
            </div>
          </SectionCard>

          {order.notes && (
            <div className="card flex items-start gap-3 p-4 sm:p-5">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-50 text-amber-600">
                <StickyNote className="h-4 w-4" />
              </span>
              <div>
                <p className="text-xs font-bold uppercase tracking-wide text-slate-400">Kitchen / Order Notes</p>
                <p className="mt-1 text-sm text-slate-700">{order.notes}</p>
              </div>
            </div>
          )}
        </div>

        {/* Sidebar info + actions */}
        <div className="space-y-5">
          <SectionCard title="Order Information" icon={FileText}>
            <dl className="space-y-3 text-sm">
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <FileText className="h-4 w-4 text-slate-400" /> Order No.
                </dt>
                <dd className="font-semibold text-slate-900">{order.orderNumber}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <Table2 className="h-4 w-4 text-slate-400" /> Table
                </dt>
                <dd>
                  <span className="inline-flex items-center rounded-lg bg-slate-100 px-2 py-1 text-xs font-bold text-slate-700">
                    {order.tableNumber}
                  </span>
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="flex items-center gap-2 text-slate-500">
                  <User className="h-4 w-4 text-slate-400" /> Customer
                </dt>
                <dd className="max-w-[170px] truncate text-right font-semibold text-slate-900">
                  {order.customerName || 'Walk-in Customer'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Served by</dt>
                <dd className="font-semibold text-slate-900">{order.createdByName || '—'}</dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-slate-500">Created</dt>
                <dd className="text-right text-xs font-medium text-slate-700">{formatDateTime(order.createdAt)}</dd>
              </div>
              {order.completedAt && (
                <div className="flex items-center justify-between gap-3">
                  <dt className="text-slate-500">Completed</dt>
                  <dd className="text-right text-xs font-medium text-slate-700">{formatDateTime(order.completedAt)}</dd>
                </div>
              )}
              <div className="flex items-center justify-between gap-3 border-t border-slate-100 pt-3">
                <dt className="text-slate-500">Invoice</dt>
                <dd>
                  {order.invoice ? (
                    <Link to={`/billing/${order.invoice.id}`} className="btn-secondary btn-sm">
                      <ReceiptText className="h-3.5 w-3.5" /> {order.invoice.invoiceNumber}
                    </Link>
                  ) : (
                    <span className="text-xs font-medium text-slate-400">Not generated</span>
                  )}
                </dd>
              </div>
            </dl>
          </SectionCard>

          {/* Actions */}
          <SectionCard title="Next Steps" icon={AlertCircle}>
            {isFinal ? (
              <div className="space-y-3">
                <p className="text-sm text-slate-500">
                  {order.status === 'COMPLETED'
                    ? 'This order is completed and fully settled. No further action is needed.'
                    : 'This order was cancelled. Its table and stock have been restored.'}
                </p>
                <div className="flex flex-col gap-2">
                  {order.invoice && (
                    <Link to={`/billing/${order.invoice.id}`} className="btn-secondary w-full">
                      <ReceiptText className="h-4 w-4" /> View Invoice
                    </Link>
                  )}
                  <Link to="/pos" className="btn-primary w-full">
                    Start a New Order
                  </Link>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5">
                {showCollectInsteadOfComplete ? (
                  <button type="button" className="btn-accent w-full" onClick={handleBillAndCollect} disabled={generating} data-testid="collect-payment">
                    {generating ? <Spinner className="h-4 w-4" /> : <CreditCard className="h-4 w-4" />}
                    {order.invoice ? `Collect ${formatCurrency(order.totalAmount)}` : `Generate Invoice & Collect ${formatCurrency(order.totalAmount)}`}
                  </button>
                ) : (
                  nextForward.map((status) => (
                    <button
                      key={status}
                      type="button"
                      className={status === 'CONFIRMED' ? 'btn-accent w-full' : 'btn-primary w-full'}
                      onClick={() => changeStatus(status)}
                      disabled={Boolean(updating)}
                    >
                      {updating === status ? <Spinner className="h-4 w-4" /> : status === 'READY' ? <Flame className="h-4 w-4" /> : status === 'COMPLETED' ? <CheckCircle2 className="h-4 w-4" /> : <ChefHat className="h-4 w-4" />}
                      {ORDER_ACTION_LABEL[status] || status}
                    </button>
                  ))
                )}

                {order.status === 'READY' && !paid && (
                  <p className="rounded-xl bg-amber-50 px-3 py-2.5 text-xs leading-relaxed text-amber-800">
                    <span className="font-semibold">Payment pending.</span> Collect the full payment to settle the invoice, complete
                    the order and release Table {order.tableNumber}.
                  </p>
                )}

                {!order.invoice && (
                  <button
                    type="button"
                    className="btn-secondary w-full"
                    onClick={handleGenerateInvoice}
                    disabled={generating || Boolean(updating)}
                  >
                    {generating ? <Spinner className="h-4 w-4" /> : <ReceiptText className="h-4 w-4" />}
                    Generate Invoice Only
                  </button>
                )}

                {order.invoice && (
                  <Link to={`/billing/${order.invoice.id}`} className="btn-secondary w-full">
                    <Printer className="h-4 w-4" /> Preview / Print Invoice
                  </Link>
                )}

                {canCancel && (
                  <button
                    type="button"
                    className="btn-danger-soft w-full"
                    onClick={handleCancel}
                    disabled={Boolean(updating) || generating}
                  >
                    {updating === 'CANCELLED' ? <Spinner className="h-4 w-4" /> : <XCircle className="h-4 w-4" />}
                    Cancel Order
                  </button>
                )}
              </div>
            )}
          </SectionCard>
        </div>
      </div>

      <PaymentModal
        open={Boolean(payInvoice)}
        invoice={payInvoice}
        onClose={() => setPayInvoice(null)}
        onPaid={() => {
          reload({ silent: true });
        }}
      />
    </div>
  );
}
