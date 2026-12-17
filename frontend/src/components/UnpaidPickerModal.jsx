import { useEffect, useMemo, useState } from 'react';
import { CheckCircle2, CreditCard, Wallet } from 'lucide-react';
import Modal from './ui/Modal';
import { SearchInput } from './ui/Primitives';
import api, { getErrorMessage } from '../api/client';
import { formatCurrency, formatDate } from '../utils/format';

/** Modal that lists unpaid invoices so the cashier can pick one to collect. */
export default function UnpaidPickerModal({ open, onClose, onPick }) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [invoices, setInvoices] = useState([]);
  const [query, setQuery] = useState('');

  useEffect(() => {
    if (!open) return undefined;
    let active = true;
    setLoading(true);
    setError('');
    setQuery('');
    api
      .get('/invoices', { params: { status: 'UNPAID', page: 0, size: 50 } })
      .then((r) => {
        if (active) setInvoices(r.data?.content || []);
      })
      .catch((err) => {
        if (active) setError(getErrorMessage(err, 'Unable to load unpaid invoices.'));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return invoices;
    return invoices.filter((inv) =>
      `${inv.invoiceNumber} ${inv.orderNumber} ${inv.customerName || ''} ${inv.tableNumber || ''}`.toLowerCase().includes(q)
    );
  }, [invoices, query]);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Record a Payment"
      description="Choose an unpaid invoice to collect payment against."
      icon={Wallet}
      iconTone="bg-emerald-50 text-emerald-600"
      size="xl"
      footer={
        <button type="button" className="btn-secondary" onClick={onClose}>
          Close
        </button>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-14 text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
        </div>
      ) : error ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm font-medium text-rose-700">{error}</div>
      ) : invoices.length === 0 ? (
        <div className="flex flex-col items-center py-10 text-center">
          <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <CheckCircle2 className="h-6 w-6" />
          </span>
          <p className="mt-3 font-display text-base font-bold text-slate-900">All invoices are settled</p>
          <p className="mt-1 text-sm text-slate-500">There are no unpaid invoices waiting for payment right now.</p>
        </div>
      ) : (
        <div>
          <SearchInput value={query} onChange={setQuery} placeholder="Filter by invoice, order, customer or table…" className="mb-3" />
          {filtered.length === 0 ? (
            <p className="py-8 text-center text-sm text-slate-500">No unpaid invoices match “{query}”.</p>
          ) : (
            <ul className="space-y-2">
              {filtered.map((inv) => (
                <li key={inv.id} className="flex flex-wrap items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-slate-900">{inv.invoiceNumber}</p>
                    <p className="mt-0.5 truncate text-xs text-slate-500">
                      Order {inv.orderNumber} · Table {inv.tableNumber} · {inv.customerName || 'Walk-in Customer'}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="font-display text-base font-extrabold text-slate-900">{formatCurrency(inv.totalAmount)}</p>
                    <p className="text-[11px] text-slate-500">Issued {formatDate(inv.issuedAt, { short: true })}</p>
                  </div>
                  <button type="button" className="btn-accent btn-sm shrink-0" onClick={() => onPick(inv)}>
                    <CreditCard className="h-3.5 w-3.5" /> Collect
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </Modal>
  );
}
