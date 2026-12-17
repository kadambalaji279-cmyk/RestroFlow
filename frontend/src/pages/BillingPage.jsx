import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowUpRight,
  CreditCard,
  Download,
  FileText,
  FilterX,
  ReceiptText,
  RefreshCw,
} from 'lucide-react';
import api, { downloadFile, getErrorMessage } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useDebounce } from '../hooks/useDebounce';
import { useToast } from '../context/ToastContext';
import PaymentModal from '../components/PaymentModal';
import UnpaidPickerModal from '../components/UnpaidPickerModal';
import StatusBadge from '../components/ui/StatusBadge';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  SectionCard,
  TableSkeleton,
} from '../components/ui/Primitives';
import { PAGE_SIZE, PAYMENT_METHODS } from '../utils/constants';
import { formatCurrency, formatDateTime } from '../utils/format';

export default function BillingPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const [status, setStatus] = useState('');
  const [search, setSearch] = useState('');
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [page, setPage] = useState(0);
  const [downloadingId, setDownloadingId] = useState(null);
  const [payInvoice, setPayInvoice] = useState(null);
  const [pickerOpen, setPickerOpen] = useState(false);
  const debouncedSearch = useDebounce(search, 350);

  useEffect(() => {
    setPage(0);
  }, [debouncedSearch, status, from, to]);

  const params = useMemo(
    () => ({
      page,
      size: PAGE_SIZE,
      ...(status ? { status } : {}),
      ...(from ? { from } : {}),
      ...(to ? { to } : {}),
      ...(debouncedSearch.trim() ? { search: debouncedSearch.trim() } : {}),
    }),
    [page, status, from, to, debouncedSearch]
  );

  const { data, loading, error, errorMessage, reload } = useApi(
    () => api.get('/invoices', { params }).then((r) => r.data),
    [JSON.stringify(params)]
  );

  const hasFilters = Boolean(search || status || from || to);
  const resetFilters = () => {
    setSearch('');
    setStatus('');
    setFrom('');
    setTo('');
  };

  const handleDownload = async (invoice) => {
    if (downloadingId) return;
    setDownloadingId(invoice.id);
    try {
      await downloadFile(`/invoices/${invoice.id}/pdf`, `${invoice.invoiceNumber}.pdf`);
      toast.success(`${invoice.invoiceNumber}.pdf downloaded.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to download the PDF.'));
    } finally {
      setDownloadingId(null);
    }
  };

  const rows = data?.content || [];

  const tabs = [
    { value: '', label: 'All Invoices' },
    { value: 'UNPAID', label: 'Unpaid' },
    { value: 'PAID', label: 'Paid' },
    { value: 'CANCELLED', label: 'Cancelled' },
  ];

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Billing & Invoices"
        title="Invoices"
        description="Generate GST-compliant invoices, download PDFs and collect payments. Every settled invoice updates revenue and reports instantly."
      >
        <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button type="button" className="btn-accent" onClick={() => setPickerOpen(true)}>
          <CreditCard className="h-4 w-4" /> Record Payment
        </button>
      </PageHeader>

      {/* Tabs + filters */}
      <div className="card mb-5 p-4">
        <div className="flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1">
            {tabs.map((tab) => (
              <button
                key={tab.value}
                type="button"
                onClick={() => setStatus(tab.value)}
                className={`rounded-lg px-3.5 py-2 text-xs font-semibold transition-all ${
                  status === tab.value ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>
          <div className="grid gap-2 sm:grid-cols-[1fr_auto] xl:flex xl:items-center">
            <SearchInput value={search} onChange={setSearch} placeholder="Search invoice #, order, customer…" className="sm:w-64" />
            <div className="flex items-center gap-2">
              <input type="date" className="input input-sm min-w-0 flex-1 xl:w-[145px]" value={from} max={to || undefined} onChange={(e) => setFrom(e.target.value)} aria-label="From date" />
              <span className="text-xs text-slate-400">to</span>
              <input type="date" className="input input-sm min-w-0 flex-1 xl:w-[145px]" value={to} min={from || undefined} onChange={(e) => setTo(e.target.value)} aria-label="To date" />
            </div>
          </div>
        </div>
        {hasFilters && (
          <div className="mt-3 flex justify-end border-t border-slate-100 pt-3">
            <button type="button" className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700" onClick={resetFilters}>
              <FilterX className="h-3.5 w-3.5" /> Reset filters
            </button>
          </div>
        )}
      </div>

      {error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : (
        <SectionCard bodyClassName="p-0">
          {loading && !data ? (
            <TableSkeleton rows={6} cols={6} />
          ) : rows.length === 0 ? (
            <EmptyState
              icon={ReceiptText}
              title={hasFilters ? 'No invoices match these filters' : 'No invoices yet'}
              description={
                hasFilters
                  ? 'Try a different status, wider date range or clear the search.'
                  : 'Invoices are generated from confirmed orders — open an order and choose “Generate Invoice”.'
              }
              action={
                hasFilters ? (
                  <button type="button" className="btn-secondary" onClick={resetFilters}>
                    Clear filters
                  </button>
                ) : (
                  <Link to="/orders" className="btn-primary">
                    <FileText className="h-4 w-4" /> Go to Orders
                  </Link>
                )
              }
            />
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="table-shell min-w-[980px]">
                  <thead>
                    <tr>
                      <th>Invoice</th>
                      <th>Order / Table</th>
                      <th>Customer</th>
                      <th className="text-right">Subtotal</th>
                      <th className="text-right">GST</th>
                      <th className="text-right">Total</th>
                      <th>Status</th>
                      <th>Settlement</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.map((inv) => (
                      <tr key={inv.id} className="cursor-pointer" onClick={() => navigate(`/billing/${inv.id}`)}>
                        <td>
                          <p className="font-semibold text-slate-900">{inv.invoiceNumber}</p>
                          <p className="mt-0.5 text-xs text-slate-400">Issued {formatDateTime(inv.issuedAt)}</p>
                        </td>
                        <td>
                          <p className="text-sm font-medium text-slate-700">{inv.orderNumber}</p>
                          <span className="mt-0.5 inline-flex rounded-md bg-slate-100 px-1.5 py-0.5 text-[11px] font-bold text-slate-600">
                            Table {inv.tableNumber}
                          </span>
                        </td>
                        <td className="max-w-[160px] truncate text-slate-600">{inv.customerName || 'Walk-in Customer'}</td>
                        <td className="text-right text-slate-600">{formatCurrency(inv.subtotal)}</td>
                        <td className="text-right text-slate-600">{formatCurrency(inv.taxAmount)}</td>
                        <td className="text-right font-display font-bold text-slate-900">{formatCurrency(inv.totalAmount)}</td>
                        <td>
                          <StatusBadge status={inv.status} map="invoice" />
                        </td>
                        <td>
                          {inv.status === 'PAID' ? (
                            <>
                              <p className="text-xs font-semibold text-slate-700">{PAYMENT_METHODS[inv.paymentMethod]?.label || inv.paymentMethod || 'Paid'}</p>
                              <p className="text-[11px] text-slate-400">{inv.paidAt ? formatDateTime(inv.paidAt) : ''}</p>
                            </>
                          ) : (
                            <span className="text-xs text-slate-400">—</span>
                          )}
                        </td>
                        <td>
                          <div className="flex items-center justify-end gap-1" onClick={(e) => e.stopPropagation()}>
                            {inv.status === 'UNPAID' && (
                              <button
                                type="button"
                                className="btn-accent btn-sm"
                                onClick={() =>
                                  setPayInvoice({
                                    id: inv.id,
                                    invoiceNumber: inv.invoiceNumber,
                                    totalAmount: inv.totalAmount,
                                    customerName: inv.customerName,
                                    tableNumber: inv.tableNumber,
                                    orderNumber: inv.orderNumber,
                                  })
                                }
                              >
                                <CreditCard className="h-3.5 w-3.5" /> Collect
                              </button>
                            )}
                            <button
                              type="button"
                              className="btn-icon h-8 w-8"
                              onClick={() => handleDownload(inv)}
                              disabled={downloadingId === inv.id}
                              title="Download PDF"
                              aria-label={`Download PDF for ${inv.invoiceNumber}`}
                            >
                              {downloadingId === inv.id ? (
                                <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
                              ) : (
                                <Download className="h-4 w-4" />
                              )}
                            </button>
                            <button
                              type="button"
                              className="btn-ghost btn-sm"
                              onClick={() => navigate(`/billing/${inv.id}`)}
                            >
                              View <ArrowUpRight className="h-3.5 w-3.5" />
                            </button>
                          </div>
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
                label="invoices"
              />
            </>
          )}
        </SectionCard>
      )}

      <UnpaidPickerModal
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onPick={(inv) => {
          setPickerOpen(false);
          setPayInvoice({
            id: inv.id,
            invoiceNumber: inv.invoiceNumber,
            totalAmount: inv.totalAmount,
            customerName: inv.customerName,
            tableNumber: inv.tableNumber,
            orderNumber: inv.orderNumber,
          });
        }}
      />

      <PaymentModal
        open={Boolean(payInvoice)}
        invoice={payInvoice}
        onClose={() => setPayInvoice(null)}
        onPaid={() => reload({ silent: true })}
      />
    </div>
  );
}
