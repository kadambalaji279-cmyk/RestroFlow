import { useEffect, useState } from 'react';
import { Banknote, CheckCircle2, CreditCard, Info, Landmark, ShieldCheck, Smartphone } from 'lucide-react';
import Modal from './ui/Modal';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';
import { formatCurrency } from '../utils/format';

const METHODS = [
  { value: 'CASH', label: 'Cash', icon: Banknote, hint: 'Counter cash' },
  { value: 'UPI', label: 'UPI', icon: Smartphone, hint: 'GPay / PhonePe / Paytm' },
  { value: 'CREDIT_CARD', label: 'Credit Card', icon: CreditCard, hint: 'Visa / Mastercard' },
  { value: 'DEBIT_CARD', label: 'Debit Card', icon: Landmark, hint: 'Bank debit card' },
];

export default function PaymentModal({ open, onClose, invoice, onPaid }) {
  const toast = useToast();
  const [method, setMethod] = useState('CASH');
  const [reference, setReference] = useState('');
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (open) {
      setMethod('CASH');
      setReference('');
      setNotes('');
      setError('');
      setSubmitting(false);
    }
  }, [open, invoice?.id]);

  if (!invoice) return null;
  const isCash = method === 'CASH';

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError('');
    setSubmitting(true);
    try {
      const payload = {
        method,
        reference: reference.trim() || null,
        notes: notes.trim() || null,
      };
      const { data } = await api.post(`/invoices/${invoice.id}/payment`, payload);
      toast.success(
        `${formatCurrency(invoice.totalAmount)} received via ${METHODS.find((m) => m.value === method)?.label} for ${invoice.invoiceNumber}.`,
        'Payment recorded'
      );
      onPaid?.(data);
      onClose?.();
    } catch (err) {
      const message = getErrorMessage(err, 'Unable to record the payment.');
      setError(message);
      toast.error(message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={submitting ? undefined : onClose}
      title="Record Payment"
      description={invoice.invoiceNumber ? `Settle invoice ${invoice.invoiceNumber}` : 'Collect payment for this invoice'}
      icon={CreditCard}
      iconTone="bg-emerald-50 text-emerald-600"
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </button>
          <button type="submit" form="payment-form" className="btn-accent" disabled={submitting}>
            {submitting ? (
              <>
                <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Recording…
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" /> Collect {formatCurrency(invoice.totalAmount)}
              </>
            )}
          </button>
        </>
      }
    >
      <form id="payment-form" onSubmit={handleSubmit} className="space-y-5">
        {/* Amount summary */}
        <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl bg-gradient-to-r from-navy-950 to-navy-800 px-5 py-4 text-white">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-[0.14em] text-slate-400">Amount due</p>
            <p className="mt-0.5 font-display text-3xl font-extrabold tracking-tight">{formatCurrency(invoice.totalAmount)}</p>
          </div>
          <div className="space-y-1 text-right text-xs text-slate-300">
            {invoice.customerName && (
              <p>
                Customer: <span className="font-semibold text-white">{invoice.customerName}</span>
              </p>
            )}
            {invoice.tableNumber && (
              <p>
                Table: <span className="font-semibold text-white">{invoice.tableNumber}</span>
              </p>
            )}
            {invoice.orderNumber && (
              <p>
                Order: <span className="font-semibold text-white">{invoice.orderNumber}</span>
              </p>
            )}
          </div>
        </div>

        {error && (
          <div className="flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm text-rose-700">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <span className="font-medium">{error}</span>
          </div>
        )}

        {/* Method picker */}
        <div>
          <p className="label">Payment method</p>
          <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
            {METHODS.map((m) => {
              const Icon = m.icon;
              const active = method === m.value;
              return (
                <button
                  key={m.value}
                  type="button"
                  onClick={() => setMethod(m.value)}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-all active:scale-[.98] ${
                    active
                      ? 'border-brand-500 bg-brand-50 ring-2 ring-brand-500/20'
                      : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      active ? 'bg-brand-600 text-white' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className={`text-sm font-bold ${active ? 'text-brand-800' : 'text-slate-800'}`}>{m.label}</span>
                  <span className="text-[10px] leading-tight text-slate-500">{m.hint}</span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="pay-ref">
              Reference / Txn ID {isCash ? '(optional)' : ''}
            </label>
            <input
              id="pay-ref"
              type="text"
              className="input"
              value={reference}
              onChange={(e) => setReference(e.target.value)}
              maxLength={100}
              placeholder={isCash ? 'e.g. Cash drawer #1' : 'e.g. UPI ref 4356XXXXXX / last 4 digits'}
            />
          </div>
          <div>
            <label className="label" htmlFor="pay-notes">
              Notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="pay-notes"
              type="text"
              className="input"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={255}
              placeholder="Any remark for the cashier log"
            />
          </div>
        </div>

        <div className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/70 px-3.5 py-3 text-xs leading-relaxed text-sky-800">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>
            <span className="font-semibold">Simulated payment gateway.</span> No real money is charged. Recording the full
            payment marks this invoice as PAID, completes the linked order and releases its table automatically.
          </p>
        </div>
      </form>
    </Modal>
  );
}
