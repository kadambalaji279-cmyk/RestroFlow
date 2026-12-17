import { useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  CheckCircle2,
  CreditCard,
  Download,
  FileText,
  MapPin,
  Phone,
  Printer,
  ReceiptText,
  RefreshCw,
} from 'lucide-react';
import api, { downloadFile, getErrorMessage, resolveAssetUrl } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import PaymentModal from '../components/PaymentModal';
import StatusBadge from '../components/ui/StatusBadge';
import { ErrorState, PageHeader, Skeleton, Spinner } from '../components/ui/Primitives';
import { PAYMENT_METHODS } from '../utils/constants';
import { amountInWords, formatCurrency, formatDate, formatDateTime, formatTime } from '../utils/format';

function SheetRow({ label, value, strong = false }) {
  return (
    <div className="flex items-baseline justify-between gap-6 text-[13px]">
      <span className="text-slate-500">{label}</span>
      <span className={strong ? 'font-bold text-slate-900' : 'font-medium text-slate-800'}>{value}</span>
    </div>
  );
}

export default function InvoiceDetailPage() {
  const { id } = useParams();
  const toast = useToast();
  const [downloading, setDownloading] = useState(false);
  const [payOpen, setPayOpen] = useState(false);

  const { data: invoice, loading, error, errorMessage, reload } = useApi(
    () => api.get(`/invoices/${id}`).then((r) => r.data),
    [id]
  );

  const handleDownload = async () => {
    if (!invoice || downloading) return;
    setDownloading(true);
    try {
      await downloadFile(`/invoices/${invoice.id}/pdf`, `${invoice.invoiceNumber}.pdf`);
      toast.success(`${invoice.invoiceNumber}.pdf downloaded.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to download the PDF.'));
    } finally {
      setDownloading(false);
    }
  };

  const handlePrint = () => {
    setTimeout(() => window.print(), 60);
  };

  if (loading && !invoice) {
    return (
      <div>
        <Skeleton className="mb-4 h-4 w-32" />
        <Skeleton className="mb-6 h-9 w-56" />
        <div className="mx-auto max-w-[860px] space-y-4 rounded-3xl border border-slate-200 bg-white p-8">
          <Skeleton className="h-20 w-full" />
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-40 w-full" />
          <Skeleton className="ml-auto h-24 w-64" />
        </div>
      </div>
    );
  }

  if (error || !invoice) {
    return (
      <div>
        <Link to="/billing" className="btn-ghost btn-sm mb-4 -ml-2">
          <ArrowLeft className="h-4 w-4" /> Back to Invoices
        </Link>
        <ErrorState message={errorMessage || 'This invoice could not be found.'} onRetry={() => reload()} />
      </div>
    );
  }

  const restaurant = invoice.restaurant || {};
  const logo = resolveAssetUrl(restaurant.logoUrl);
  const paid = invoice.status === 'PAID';
  const unpaid = invoice.status === 'UNPAID';
  const cancelled = invoice.status === 'CANCELLED';
  const currencyCode = restaurant.currency || '';
  const printable = {
    WebkitPrintColorAdjust: 'exact',
    printColorAdjust: 'exact',
  };

  return (
    <div className="animate-fade-in">
      <div className="no-print">
        <Link to="/billing" className="btn-ghost btn-sm mb-3 -ml-2">
          <ArrowLeft className="h-4 w-4" /> Back to Invoices
        </Link>
        <PageHeader
          eyebrow="Invoice Preview"
          title={invoice.invoiceNumber}
          description={`Issued ${formatDateTime(invoice.issuedAt)} · Order ${invoice.orderNumber} · Table ${invoice.tableNumber}`}
        >
          <StatusBadge status={invoice.status} map="invoice" />
          <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
          </button>
          <Link to={`/orders/${invoice.orderId}`} className="btn-secondary">
            <FileText className="h-4 w-4" /> View Order
          </Link>
          <button type="button" className="btn-secondary" onClick={handlePrint}>
            <Printer className="h-4 w-4" /> Print
          </button>
          <button type="button" className="btn-dark" onClick={handleDownload} disabled={downloading}>
            {downloading ? <Spinner className="h-4 w-4" /> : <Download className="h-4 w-4" />}
            {downloading ? 'Preparing PDF…' : 'Download PDF'}
          </button>
          {unpaid && (
            <button type="button" className="btn-accent" onClick={() => setPayOpen(true)}>
              <CreditCard className="h-4 w-4" /> Record Payment
            </button>
          )}
        </PageHeader>

        {paid && (
          <div className="mb-5 flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3.5 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600" />
            <p>
              <span className="font-bold">Payment received.</span> {formatCurrency(invoice.totalAmount)} collected via{' '}
              {PAYMENT_METHODS[invoice.paymentMethod]?.label || invoice.paymentMethod || 'the selected method'} on{' '}
              {formatDateTime(invoice.paidAt)}
              {invoice.paymentReference ? ` (ref: ${invoice.paymentReference})` : ''}. The linked order is completed and its table released.
            </p>
          </div>
        )}
        {cancelled && (
          <div className="mb-5 rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm text-rose-800">
            <span className="font-bold">Invoice cancelled.</span> The linked order was cancelled, so this invoice is void and cannot be collected.
          </div>
        )}
      </div>

      {/* Printable sheet */}
      <div className="print-area mx-auto w-full max-w-[860px]">
        <div className="invoice-paper overflow-hidden rounded-3xl border border-slate-200 shadow-card" style={printable}>
          {/* Header band */}
          <div className="relative overflow-hidden bg-navy-950 px-6 py-7 text-white sm:px-9" style={{ backgroundColor: '#0b1226' }}>
            <div className="pointer-events-none absolute -right-16 -top-20 h-56 w-56 rounded-full bg-brand-600/30 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 left-1/3 h-48 w-48 rounded-full bg-emerald-500/20 blur-3xl" />
            <div className="relative flex flex-col gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="flex items-start gap-3.5">
                {logo ? (
                  <img src={logo} alt={restaurant.name} className="h-14 w-14 shrink-0 rounded-2xl bg-white object-cover p-0.5 shadow-lg" />
                ) : (
                  <span className="flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-500 to-emerald-400 font-display text-2xl font-extrabold text-white shadow-lg">
                    {(restaurant.name || 'R').slice(0, 1).toUpperCase()}
                  </span>
                )}
                <div className="min-w-0">
                  <h1 className="font-display text-2xl font-extrabold leading-tight tracking-tight">{restaurant.name || 'RestroFlow'}</h1>
                  {restaurant.address && (
                    <p className="mt-1.5 max-w-[300px] text-xs leading-relaxed text-slate-300">{restaurant.address}</p>
                  )}
                  <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1 text-xs text-slate-300">
                    {restaurant.phone && (
                      <span className="inline-flex items-center gap-1">
                        <Phone className="h-3 w-3 text-slate-400" /> {restaurant.phone}
                      </span>
                    )}
                    {restaurant.email && <span>{restaurant.email}</span>}
                  </div>
                  {restaurant.gstNumber && (
                    <p className="mt-1.5 inline-flex rounded-md bg-white/10 px-2 py-0.5 text-[11px] font-semibold tracking-wide text-emerald-300">
                      GSTIN: {restaurant.gstNumber}
                    </p>
                  )}
                </div>
              </div>
              <div className="sm:text-right">
                <p className="text-[10px] font-bold uppercase tracking-[0.22em] text-emerald-300">Tax Invoice</p>
                <p className="mt-1 font-display text-xl font-extrabold tracking-tight">{invoice.invoiceNumber}</p>
                <p className="mt-1 text-xs text-slate-300">Issued on {formatDate(invoice.issuedAt)}</p>
                <span
                  className={`mt-2.5 inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[11px] font-bold uppercase tracking-wide ${
                    paid ? 'bg-emerald-400 text-emerald-950' : cancelled ? 'bg-rose-400 text-rose-950' : 'bg-amber-300 text-amber-950'
                  }`}
                >
                  <span className="h-1.5 w-1.5 rounded-full bg-current" />
                  {paid ? 'Paid' : cancelled ? 'Cancelled' : 'Payment Due'}
                </span>
              </div>
            </div>
          </div>

          <div className="px-6 py-7 sm:px-9">
            {/* Bill to + meta */}
            <div className="flex flex-col gap-6 sm:flex-row sm:justify-between">
              <div className="min-w-0">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Billed To</p>
                <p className="mt-1.5 font-display text-lg font-extrabold text-slate-900">{invoice.customerName || 'Walk-in Customer'}</p>
                {invoice.customerPhone && (
                  <p className="mt-1 flex items-center gap-1.5 text-[13px] text-slate-600">
                    <Phone className="h-3.5 w-3.5 text-slate-400" /> {invoice.customerPhone}
                  </p>
                )}
                {invoice.customerEmail && <p className="mt-0.5 text-[13px] text-slate-600">{invoice.customerEmail}</p>}
                <p className="mt-1.5 inline-flex items-center gap-1.5 rounded-lg bg-slate-100 px-2.5 py-1 text-xs font-bold text-slate-700">
                  <MapPin className="h-3.5 w-3.5 text-slate-400" /> Table {invoice.tableNumber} · Dine-in
                </p>
              </div>
              <div className="w-full space-y-2 sm:w-[290px]">
                <p className="text-[10px] font-bold uppercase tracking-[0.16em] text-slate-400">Invoice Details</p>
                <div className="rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
                  <SheetRow label="Invoice No." value={invoice.invoiceNumber} strong />
                  <div className="mt-1.5">
                    <SheetRow label="Invoice Date" value={formatDateTime(invoice.issuedAt)} />
                  </div>
                  <div className="mt-1.5">
                    <SheetRow label="Order No." value={invoice.orderNumber} />
                  </div>
                  <div className="mt-1.5">
                    <SheetRow label="Order Time" value={formatTime(invoice.issuedAt)} />
                  </div>
                  <div className="mt-1.5">
                    <SheetRow label="Billed By" value={invoice.createdByName || '—'} />
                  </div>
                  {paid && (
                    <>
                      <div className="my-2.5 border-t border-dashed border-slate-300" />
                      <SheetRow label="Payment Mode" value={PAYMENT_METHODS[invoice.paymentMethod]?.label || invoice.paymentMethod || '—'} strong />
                      {invoice.paymentReference && (
                        <div className="mt-1.5">
                          <SheetRow label="Reference" value={invoice.paymentReference} />
                        </div>
                      )}
                      <div className="mt-1.5">
                        <SheetRow label="Paid On" value={formatDateTime(invoice.paidAt)} />
                      </div>
                    </>
                  )}
                </div>
              </div>
            </div>

            {/* Items */}
            <div className="mt-7 overflow-hidden rounded-2xl border border-slate-200">
              <table className="w-full border-collapse text-left text-[13px]">
                <thead>
                  <tr className="bg-slate-50 text-[10px] font-bold uppercase tracking-[0.1em] text-slate-500" style={{ backgroundColor: '#f8fafc' }}>
                    <th className="w-10 px-4 py-3">#</th>
                    <th className="px-3 py-3">Item Description</th>
                    <th className="w-16 px-3 py-3 text-center">Qty</th>
                    <th className="w-28 px-3 py-3 text-right">Rate</th>
                    <th className="w-32 px-4 py-3 text-right">Amount</th>
                  </tr>
                </thead>
                <tbody>
                  {(invoice.items || []).map((item, index) => (
                    <tr key={`${item.name}-${index}`} className="border-t border-slate-100">
                      <td className="px-4 py-3 align-top text-xs text-slate-400">{String(index + 1).padStart(2, '0')}</td>
                      <td className="px-3 py-3">
                        <div className="flex items-center gap-2">
                          <span
                            className="inline-flex h-3.5 w-3.5 shrink-0 items-center justify-center rounded-[3px] border"
                            style={{ borderColor: item.vegetarian ? '#16a34a' : '#dc2626' }}
                          >
                            <span className="h-1.5 w-1.5 rounded-full" style={{ background: item.vegetarian ? '#16a34a' : '#dc2626' }} />
                          </span>
                          <span className="font-semibold text-slate-900">{item.name}</span>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-center font-semibold text-slate-700">{item.quantity}</td>
                      <td className="px-3 py-3 text-right text-slate-600">{formatCurrency(item.unitPrice)}</td>
                      <td className="px-4 py-3 text-right font-semibold text-slate-900">{formatCurrency(item.lineTotal)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {/* Totals + words */}
            <div className="mt-6 flex flex-col-reverse gap-5 sm:flex-row sm:items-start sm:justify-between">
              <div className="min-w-0 flex-1 space-y-3">
                <div className="rounded-xl bg-slate-50 px-4 py-3" style={{ backgroundColor: '#f8fafc' }}>
                  <p className="text-[10px] font-bold uppercase tracking-[0.14em] text-slate-400">Amount in Words</p>
                  <p className="mt-1 text-[13px] font-semibold capitalize text-slate-800">
                    {currencyCode ? `${currencyCode} ` : ''}
                    {amountInWords(invoice.totalAmount)}
                  </p>
                </div>
                {paid && (
                  <div className="flex items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-3 text-xs leading-relaxed text-emerald-800">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                    <p>
                      <span className="font-bold">Settled in full</span> via {PAYMENT_METHODS[invoice.paymentMethod]?.label || invoice.paymentMethod} on{' '}
                      {formatDateTime(invoice.paidAt)}. Thank you for dining with us!
                    </p>
                  </div>
                )}
                {unpaid && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-3 text-xs leading-relaxed text-amber-800">
                    <span className="font-bold">Payment pending.</span> Please settle {formatCurrency(invoice.totalAmount)} at the counter or via UPI.
                  </div>
                )}
              </div>

              <div className="w-full sm:w-[300px]">
                <div className="space-y-2.5 text-[13px]">
                  <div className="flex justify-between text-slate-600">
                    <span>Subtotal</span>
                    <span className="font-semibold text-slate-900">{formatCurrency(invoice.subtotal)}</span>
                  </div>
                  {Number(invoice.discountAmount) > 0 && (
                    <div className="flex justify-between text-emerald-700">
                      <span>Discount</span>
                      <span className="font-semibold">− {formatCurrency(invoice.discountAmount)}</span>
                    </div>
                  )}
                  <div className="flex justify-between text-slate-600">
                    <span>Taxable Value</span>
                    <span className="font-semibold text-slate-900">
                      {formatCurrency(Number(invoice.subtotal) - Number(invoice.discountAmount))}
                    </span>
                  </div>
                  <div className="flex justify-between text-slate-600">
                    <span>GST @ {Number(invoice.taxRate)}%</span>
                    <span className="font-semibold text-slate-900">{formatCurrency(invoice.taxAmount)}</span>
                  </div>
                  <div
                    className="mt-1 flex items-center justify-between rounded-xl px-4 py-3 text-white"
                    style={{ backgroundColor: '#0b1226' }}
                  >
                    <span className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-300">Total Payable</span>
                    <span className="font-display text-xl font-extrabold">{formatCurrency(invoice.totalAmount)}</span>
                  </div>
                  {paid && (
                    <div className="flex justify-between text-emerald-700">
                      <span className="font-semibold">Amount Paid</span>
                      <span className="font-bold">{formatCurrency(invoice.totalAmount)}</span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Footer */}
            <div className="print-avoid-break mt-8 flex flex-col gap-5 border-t border-dashed border-slate-200 pt-6 sm:flex-row sm:items-end sm:justify-between">
              <div className="max-w-sm">
                <p className="font-display text-sm font-bold text-slate-900">
                  {restaurant.footerNote || 'Thank you for dining with us!'}
                </p>
                <p className="mt-1.5 text-[11px] leading-relaxed text-slate-500">
                  This is a computer-generated invoice and does not require a physical signature. All prices are in{' '}
                  {restaurant.currency || 'INR'} and GST is charged on the discounted taxable value.
                </p>
              </div>
              <div className="text-center sm:text-right">
                <p className="text-xs font-semibold text-slate-700">For {restaurant.name || 'RestroFlow'}</p>
                <div className="mt-8 w-44 border-t border-slate-300 pt-1.5 text-center text-[11px] text-slate-500 sm:ml-auto">
                  Authorised Signatory
                </div>
              </div>
            </div>
          </div>

          {/* Bottom strip */}
          <div
            className="flex flex-col items-center justify-between gap-1 border-t border-slate-200 bg-slate-50 px-6 py-3.5 text-[11px] text-slate-500 sm:flex-row sm:px-9"
            style={{ backgroundColor: '#f8fafc' }}
          >
            <span className="inline-flex items-center gap-1.5 font-medium">
              <ReceiptText className="h-3.5 w-3.5 text-slate-400" />
              {restaurant.name || 'RestroFlow'} · {restaurant.phone || ''} {restaurant.email ? `· ${restaurant.email}` : ''}
            </span>
            <span className="font-semibold text-slate-600">{restaurant.website || 'Powered by RestroFlow'}</span>
          </div>
        </div>
      </div>

      <PaymentModal
        open={payOpen}
        invoice={{
          id: invoice.id,
          invoiceNumber: invoice.invoiceNumber,
          totalAmount: invoice.totalAmount,
          customerName: invoice.customerName,
          tableNumber: invoice.tableNumber,
          orderNumber: invoice.orderNumber,
        }}
        onClose={() => setPayOpen(false)}
        onPaid={() => reload({ silent: true })}
      />
    </div>
  );
}
