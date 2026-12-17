import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Boxes,
  CheckCircle2,
  FilterX,
  History,
  Package,
  PackagePlus,
  Pencil,
  Plus,
  RefreshCw,
  SlidersHorizontal,
  Trash2,
  TrendingDown,
  Truck,
  Wallet,
} from 'lucide-react';
import api, { getErrorMessage } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useConfirm } from '../context/ConfirmContext';
import { useToast } from '../context/ToastContext';
import StatCard from '../components/ui/StatCard';
import StatusBadge from '../components/ui/StatusBadge';
import Modal from '../components/ui/Modal';
import {
  EmptyState,
  ErrorState,
  PageHeader,
  Pagination,
  SearchInput,
  SectionCard,
  SegmentedTabs,
  TableSkeleton,
} from '../components/ui/Primitives';
import { formatCurrency, formatDateTime, formatNumber, formatQty, formatRelative } from '../utils/format';

const UNIT_SUGGESTIONS = ['kg', 'g', 'l', 'ml', 'pcs', 'packet', 'bottle', 'dozen'];
const HISTORY_PAGE_SIZE = 8;

const round3 = (value) => Math.round(Number(value) * 1000) / 1000;
const round2 = (value) => Math.round(Number(value) * 100) / 100;

const EMPTY_INGREDIENT = {
  name: '',
  unit: 'kg',
  quantity: '',
  minimumStock: '',
  purchasePrice: '',
  supplier: '',
};

const ADJUST_TYPES = [
  {
    value: 'PURCHASE',
    label: 'Purchase',
    hint: 'New stock received from a supplier',
    description: 'Adds the quantity you enter to the current stock balance.',
    icon: PackagePlus,
    activeClass: 'border-emerald-400 bg-emerald-50 ring-2 ring-emerald-500/20',
    iconActive: 'bg-emerald-500 text-white',
    textActive: 'text-emerald-800',
  },
  {
    value: 'WASTAGE',
    label: 'Wastage',
    hint: 'Spoiled, spilled or expired stock',
    description: 'Deducts the quantity you enter from the current stock balance.',
    icon: TrendingDown,
    activeClass: 'border-rose-400 bg-rose-50 ring-2 ring-rose-500/20',
    iconActive: 'bg-rose-500 text-white',
    textActive: 'text-rose-800',
  },
  {
    value: 'ADJUSTMENT',
    label: 'Adjustment',
    hint: 'Manual correction after a count',
    description: 'Use a positive number to add stock or a negative number (e.g. -2) to remove it.',
    icon: SlidersHorizontal,
    activeClass: 'border-brand-400 bg-brand-50 ring-2 ring-brand-500/20',
    iconActive: 'bg-brand-600 text-white',
    textActive: 'text-brand-800',
  },
];

/* ------------------------------------------------------------------ */
/* Add / edit ingredient                                               */
/* ------------------------------------------------------------------ */
function IngredientFormModal({ open, onClose, ingredient, onSaved }) {
  const toast = useToast();
  const editing = Boolean(ingredient?.id);
  const [form, setForm] = useState(EMPTY_INGREDIENT);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setForm(
      ingredient
        ? {
            name: ingredient.name || '',
            unit: ingredient.unit || '',
            quantity: String(ingredient.quantity ?? ''),
            minimumStock: String(ingredient.minimumStock ?? ''),
            purchasePrice: String(ingredient.purchasePrice ?? ''),
            supplier: ingredient.supplier || '',
          }
        : EMPTY_INGREDIENT
    );
    setErrors({});
    setSubmitError('');
    setSaving(false);
  }, [open, ingredient]);

  const set = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Ingredient name is required';
    else if (form.name.trim().length > 100) next.name = 'Name cannot exceed 100 characters';
    if (!form.unit.trim()) next.unit = 'Unit is required (e.g. kg, g, l, pcs)';
    else if (form.unit.trim().length > 20) next.unit = 'Unit cannot exceed 20 characters';
    if (form.quantity === '') next.quantity = 'Quantity is required';
    else if (!Number.isFinite(Number(form.quantity)) || Number(form.quantity) < 0) next.quantity = 'Enter a quantity of 0 or more';
    if (form.minimumStock === '') next.minimumStock = 'Minimum stock is required';
    else if (!Number.isFinite(Number(form.minimumStock)) || Number(form.minimumStock) < 0) next.minimumStock = 'Enter a minimum of 0 or more';
    if (form.purchasePrice === '') next.purchasePrice = 'Purchase price is required';
    else if (!Number.isFinite(Number(form.purchasePrice)) || Number(form.purchasePrice) < 0) next.purchasePrice = 'Enter a price of 0 or more';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!validate() || saving) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        unit: form.unit.trim().toLowerCase(),
        quantity: round3(form.quantity),
        minimumStock: round3(form.minimumStock),
        purchasePrice: round2(form.purchasePrice),
        supplier: form.supplier.trim() || null,
      };
      const { data } = editing
        ? await api.put(`/inventory/ingredients/${ingredient.id}`, payload)
        : await api.post('/inventory/ingredients', payload);
      toast.success(
        editing
          ? `“${data.name}” was updated.`
          : `“${data.name}” was added with ${formatQty(data.quantity)} ${data.unit} of opening stock.`
      );
      onSaved?.(data, editing);
      onClose?.();
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to save the ingredient.'));
    } finally {
      setSaving(false);
    }
  };

  const unitPreview = form.unit.trim().toLowerCase() || 'unit';
  const quantityChanged = editing && Number(form.quantity) !== Number(ingredient?.quantity);

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={editing ? `Edit ${ingredient?.name || 'Ingredient'}` : 'Add Ingredient'}
      description={
        editing
          ? 'Update supplier, pricing, minimum level or stock count for this ingredient.'
          : 'Add a raw material or stock item you track in the kitchen.'
      }
      icon={editing ? Pencil : PackagePlus}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="ingredient-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Ingredient'}
          </button>
        </>
      }
    >
      <form id="ingredient-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {submitError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">
            {submitError}
          </div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="ing-name">
              Ingredient name <span className="text-rose-500">*</span>
            </label>
            <input
              id="ing-name"
              className={`input ${errors.name ? 'input-error' : ''}`}
              value={form.name}
              onChange={set('name')}
              maxLength={100}
              placeholder="e.g. Paneer, Basmati Rice"
              autoFocus
            />
            {errors.name && <p className="error-text">{errors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="ing-supplier">
              Supplier <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="ing-supplier"
              className="input"
              value={form.supplier}
              onChange={set('supplier')}
              maxLength={120}
              placeholder="e.g. Nandini Dairy Fresh"
            />
          </div>
          <div>
            <label className="label" htmlFor="ing-unit">
              Unit of measure <span className="text-rose-500">*</span>
            </label>
            <input
              id="ing-unit"
              className={`input ${errors.unit ? 'input-error' : ''}`}
              value={form.unit}
              onChange={set('unit')}
              maxLength={20}
              list="ingredient-unit-options"
              placeholder="kg, g, l, ml, pcs…"
            />
            <datalist id="ingredient-unit-options">
              {UNIT_SUGGESTIONS.map((u) => (
                <option key={u} value={u} />
              ))}
            </datalist>
            {errors.unit ? (
              <p className="error-text">{errors.unit}</p>
            ) : (
              <p className="hint">Pick a suggestion or type your own (stored in lowercase).</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="ing-price">
              Purchase price per {unitPreview} <span className="text-rose-500">*</span>
            </label>
            <input
              id="ing-price"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.01"
              className={`input ${errors.purchasePrice ? 'input-error' : ''}`}
              value={form.purchasePrice}
              onChange={set('purchasePrice')}
              placeholder="0.00"
            />
            {errors.purchasePrice ? (
              <p className="error-text">{errors.purchasePrice}</p>
            ) : (
              <p className="hint">Used to value your stock and recipe costs.</p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="ing-qty">
              {editing ? 'Current stock quantity' : 'Opening stock quantity'} <span className="text-rose-500">*</span>
            </label>
            <input
              id="ing-qty"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.001"
              className={`input ${errors.quantity ? 'input-error' : ''}`}
              value={form.quantity}
              onChange={set('quantity')}
              placeholder="0.000"
            />
            {errors.quantity ? (
              <p className="error-text">{errors.quantity}</p>
            ) : quantityChanged ? (
              <p className="hint text-amber-700">
                Stock changed by {round3(Number(form.quantity) - Number(ingredient?.quantity)) > 0 ? '+' : ''}
                {formatQty(round3(Number(form.quantity) - Number(ingredient?.quantity)))} {unitPreview} — this is logged as a
                manual adjustment.
              </p>
            ) : (
              <p className="hint">
                {editing
                  ? 'Editing this records an ADJUSTMENT in stock history. Use Adjust Stock for purchases or wastage.'
                  : 'Logged as opening stock (PURCHASE) in stock history.'}
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="ing-min">
              Minimum stock level <span className="text-rose-500">*</span>
            </label>
            <input
              id="ing-min"
              type="number"
              inputMode="decimal"
              min="0"
              step="0.001"
              className={`input ${errors.minimumStock ? 'input-error' : ''}`}
              value={form.minimumStock}
              onChange={set('minimumStock')}
              placeholder="0.000"
            />
            {errors.minimumStock ? (
              <p className="error-text">{errors.minimumStock}</p>
            ) : (
              <p className="hint">A low-stock alert is raised when stock falls to or below this level.</p>
            )}
          </div>
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Adjust stock (purchase / wastage / adjustment)                      */
/* ------------------------------------------------------------------ */
function AdjustStockModal({ open, onClose, ingredient, onAdjusted }) {
  const toast = useToast();
  const [type, setType] = useState('PURCHASE');
  const [qty, setQty] = useState('');
  const [note, setNote] = useState('');
  const [error, setError] = useState('');
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    setType('PURCHASE');
    setQty('');
    setNote('');
    setError('');
    setSubmitError('');
    setSaving(false);
  }, [open, ingredient]);

  if (!ingredient) return null;

  const unit = ingredient.unit || 'unit';
  const current = Number(ingredient.quantity || 0);
  const activeType = ADJUST_TYPES.find((t) => t.value === type) || ADJUST_TYPES[0];

  const computeChange = () => {
    if (qty.trim() === '') return { change: 0, message: '' };
    const parsed = Number(qty);
    if (!Number.isFinite(parsed)) return { change: 0, message: 'Enter a valid quantity.' };
    const rounded = round3(parsed);
    if (type !== 'ADJUSTMENT' && rounded <= 0) return { change: 0, message: 'Enter a quantity greater than zero.' };
    if (rounded === 0) return { change: 0, message: 'Quantity change cannot be zero.' };
    const change = type === 'PURCHASE' ? rounded : type === 'WASTAGE' ? -rounded : rounded;
    const next = round3(current + change);
    if (next < 0) {
      return {
        change,
        next,
        message: `Insufficient stock — only ${formatQty(current)} ${unit} of ${ingredient.name} is available. Stock cannot go negative.`,
      };
    }
    return { change, next, message: '' };
  };

  const preview = computeChange();
  const hasQty = qty.trim() !== '';
  const liveError = preview.message;
  const nextQty = preview.next !== undefined ? preview.next : current;
  const willBeLow = nextQty <= Number(ingredient.minimumStock || 0);
  const qtyLabel = type === 'ADJUSTMENT' ? `Quantity change (+ or −)` : `Quantity (${unit})`;

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitError('');
    if (!hasQty) {
      setError('Quantity is required.');
      return;
    }
    if (liveError) {
      setError(liveError);
      return;
    }
    setError('');
    setSaving(true);
    try {
      const { data } = await api.post(`/inventory/ingredients/${ingredient.id}/adjust`, {
        type,
        quantityChange: preview.change,
        note: note.trim() || null,
      });
      toast.success(
        `${activeType.label} recorded for ${data.name}: ${preview.change > 0 ? '+' : ''}${formatQty(preview.change)} ${unit}. New balance is ${formatQty(data.quantity)} ${unit}.`
      );
      onAdjusted?.(data);
      onClose?.();
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to adjust stock.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={`Adjust Stock · ${ingredient.name}`}
      description={`Current balance: ${formatQty(current)} ${unit} (minimum ${formatQty(ingredient.minimumStock)} ${unit})`}
      icon={SlidersHorizontal}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button
            type="submit"
            form="adjust-stock-form"
            className="btn-primary"
            disabled={saving || !hasQty || Boolean(liveError)}
          >
            {saving ? 'Recording…' : `Record ${activeType.label}`}
          </button>
        </>
      }
    >
      <form id="adjust-stock-form" onSubmit={handleSubmit} className="space-y-5" noValidate>
        {submitError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">
            {submitError}
          </div>
        )}

        <div>
          <p className="label">Movement type</p>
          <div className="grid gap-2.5 sm:grid-cols-3">
            {ADJUST_TYPES.map((t) => {
              const Icon = t.icon;
              const active = type === t.value;
              return (
                <button
                  key={t.value}
                  type="button"
                  onClick={() => {
                    setType(t.value);
                    setError('');
                    setSubmitError('');
                  }}
                  className={`flex flex-col items-start gap-1.5 rounded-xl border p-3 text-left transition-all active:scale-[.98] ${
                    active ? t.activeClass : 'border-slate-200 bg-white hover:border-slate-300 hover:bg-slate-50'
                  }`}
                >
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${
                      active ? t.iconActive : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    <Icon className="h-4 w-4" />
                  </span>
                  <span className={`text-sm font-bold ${active ? t.textActive : 'text-slate-800'}`}>{t.label}</span>
                  <span className="text-[11px] leading-snug text-slate-500">{t.hint}</span>
                </button>
              );
            })}
          </div>
          <p className="hint">{activeType.description}</p>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="adjust-qty">
              {qtyLabel} <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="adjust-qty"
                type="number"
                inputMode="decimal"
                step="0.001"
                className={`input pr-12 ${error || (hasQty && liveError) ? 'input-error' : ''}`}
                value={qty}
                onChange={(e) => {
                  setQty(e.target.value);
                  setError('');
                }}
                placeholder={type === 'ADJUSTMENT' ? 'e.g. 5 or -2.5' : '0.000'}
                autoFocus
              />
              <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-xs font-semibold text-slate-400">
                {unit}
              </span>
            </div>
            {error ? (
              <p className="error-text">{error}</p>
            ) : hasQty && liveError ? (
              <p className="error-text">{liveError}</p>
            ) : (
              <p className="hint">
                {type === 'PURCHASE'
                  ? 'Stock added will be recorded as a PURCHASE movement.'
                  : type === 'WASTAGE'
                  ? 'Stock removed will be recorded as a WASTAGE movement.'
                  : 'Signed value: + adds stock, − removes stock.'}
              </p>
            )}
          </div>
          <div>
            <label className="label" htmlFor="adjust-note">
              Note / reference <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="adjust-note"
              className="input"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={255}
              placeholder={
                type === 'PURCHASE'
                  ? 'e.g. Supplier invoice #1042'
                  : type === 'WASTAGE'
                  ? 'e.g. Spoiled in storage'
                  : 'e.g. Physical count correction'
              }
            />
            <p className="hint">Shown in stock movement history for audits.</p>
          </div>
        </div>

        {/* Live balance preview */}
        <div
          className={`rounded-2xl border px-4 py-3.5 ${
            hasQty && liveError ? 'border-rose-200 bg-rose-50/70' : 'border-slate-200 bg-slate-50/70'
          }`}
        >
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Current</p>
              <p className="font-display text-lg font-extrabold text-slate-900">
                {formatQty(current)} <span className="text-xs font-semibold text-slate-500">{unit}</span>
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
            <div>
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">Change</p>
              <p
                className={`font-display text-lg font-extrabold ${
                  !hasQty || liveError || preview.change === 0
                    ? 'text-slate-400'
                    : preview.change > 0
                    ? 'text-emerald-600'
                    : 'text-rose-600'
                }`}
              >
                {hasQty && !liveError && preview.change !== 0
                  ? `${preview.change > 0 ? '+' : ''}${formatQty(preview.change)}`
                  : '—'}{' '}
                {hasQty && !liveError && preview.change !== 0 ? <span className="text-xs font-semibold">{unit}</span> : null}
              </p>
            </div>
            <ArrowRight className="h-4 w-4 shrink-0 text-slate-400" />
            <div className="min-w-0">
              <p className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">New balance</p>
              <p
                className={`font-display text-lg font-extrabold ${
                  hasQty && liveError
                    ? 'text-rose-600'
                    : hasQty && preview.change !== 0
                    ? willBeLow
                      ? 'text-amber-600'
                      : 'text-emerald-600'
                    : 'text-slate-900'
                }`}
              >
                {hasQty && liveError ? 'Blocked' : `${formatQty(nextQty)} ${unit}`}
              </p>
            </div>
            {hasQty && !liveError && preview.change !== 0 && (
              <span
                className={`ml-auto inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-[11px] font-semibold ${
                  willBeLow ? 'bg-amber-100 text-amber-800' : 'bg-emerald-100 text-emerald-800'
                }`}
              >
                {willBeLow ? <AlertTriangle className="h-3 w-3" /> : <CheckCircle2 className="h-3 w-3" />}
                {willBeLow ? 'At or below minimum stock' : 'Healthy stock level'}
              </span>
            )}
          </div>
          {hasQty && liveError && <p className="mt-2 text-xs font-medium text-rose-700">{liveError}</p>}
        </div>
      </form>
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Stock movement history                                              */
/* ------------------------------------------------------------------ */
function StockHistoryModal({ open, ingredient, onClose }) {
  const [page, setPage] = useState(0);
  const url = ingredient ? `/inventory/ingredients/${ingredient.id}/transactions` : '/inventory/transactions';
  const { data, loading, error, errorMessage, reload } = useApi(
    () => api.get(url, { params: { page, size: HISTORY_PAGE_SIZE } }).then((r) => r.data),
    [url, page]
  );
  const rows = data?.content || [];
  const initialLoading = loading && !data;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={ingredient ? `${ingredient.name} · Stock History` : 'All Stock Movements'}
      description={
        ingredient
          ? `Every purchase, wastage, adjustment and automatic order deduction for ${ingredient.name}.`
          : 'Every stock movement across all ingredients, newest first.'
      }
      icon={History}
      iconTone="bg-brand-50 text-brand-600"
      size="2xl"
      bodyClassName="p-0"
      footer={
        <button type="button" className="btn-secondary" onClick={onClose}>
          Close
        </button>
      }
    >
      {initialLoading ? (
        <div className="flex items-center justify-center py-16 text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
        </div>
      ) : error && !data ? (
        <div className="p-5">
          <ErrorState message={errorMessage} onRetry={() => reload()} className="border-0 shadow-none" />
        </div>
      ) : rows.length === 0 ? (
        <div className="px-6 py-12 text-center">
          <span className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
            <History className="h-6 w-6" />
          </span>
          <p className="mt-3 font-display text-base font-bold text-slate-900">No stock movements yet</p>
          <p className="mt-1 text-sm text-slate-500">
            Purchases, wastage, adjustments and confirmed orders will appear here.
          </p>
        </div>
      ) : (
        <div className={loading ? 'opacity-60 transition-opacity' : ''}>
          <div className="overflow-x-auto">
            <table className="table-shell min-w-[820px]">
              <thead>
                <tr>
                  <th>Date</th>
                  {!ingredient && <th>Ingredient</th>}
                  <th>Type</th>
                  <th className="text-right">Change</th>
                  <th className="text-right">Balance After</th>
                  <th>Note</th>
                  <th>Recorded By</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((tx) => {
                  const change = Number(tx.quantityChange || 0);
                  return (
                    <tr key={tx.id}>
                      <td className="whitespace-nowrap">
                        <p className="text-sm font-medium text-slate-800">{formatDateTime(tx.createdAt)}</p>
                        <p className="text-[11px] text-slate-400">{formatRelative(tx.createdAt)}</p>
                      </td>
                      {!ingredient && (
                        <td>
                          <p className="font-semibold text-slate-900">{tx.ingredientName}</p>
                          <p className="text-[11px] text-slate-400">per {tx.unit}</p>
                        </td>
                      )}
                      <td>
                        <StatusBadge status={tx.type} map="inventory" size="sm" />
                      </td>
                      <td
                        className={`text-right font-display text-sm font-extrabold tabular-nums ${
                          change > 0 ? 'text-emerald-600' : change < 0 ? 'text-rose-600' : 'text-slate-500'
                        }`}
                      >
                        {change > 0 ? '+' : ''}
                        {formatQty(change)} <span className="text-[11px] font-semibold">{tx.unit}</span>
                      </td>
                      <td className="text-right text-sm font-semibold tabular-nums text-slate-700">
                        {formatQty(tx.balanceAfter)} <span className="text-[11px] font-medium text-slate-400">{tx.unit}</span>
                      </td>
                      <td className="max-w-[220px] text-xs text-slate-500">
                        <span className="line-clamp-2" title={tx.note || ''}>
                          {tx.note || '—'}
                        </span>
                      </td>
                      <td className="whitespace-nowrap text-xs text-slate-500">{tx.createdByName || 'System'}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <Pagination
            page={data?.page ?? 0}
            totalPages={data?.totalPages ?? 0}
            totalElements={data?.totalElements}
            size={data?.size ?? HISTORY_PAGE_SIZE}
            onChange={setPage}
            label="movements"
          />
        </div>
      )}
    </Modal>
  );
}

/* ------------------------------------------------------------------ */
/* Stock level bar                                                     */
/* ------------------------------------------------------------------ */
function StockBar({ quantity, minimumStock, lowStock }) {
  const qty = Number(quantity || 0);
  const min = Number(minimumStock || 0);
  let ratio;
  if (min > 0) ratio = Math.min(1, qty / (min * 2));
  else ratio = qty > 0 ? 1 : 0;
  const pct = Math.max(qty > 0 ? 6 : 0, Math.round(ratio * 100));
  const color = qty <= 0 ? 'bg-rose-500' : lowStock ? 'bg-amber-500' : 'bg-emerald-500';
  return (
    <div className="mt-2 h-1.5 w-full max-w-[150px] overflow-hidden rounded-full bg-slate-100">
      <div className={`h-full rounded-full transition-all duration-500 ${color}`} style={{ width: `${pct}%` }} />
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function InventoryPage() {
  const toast = useToast();
  const confirm = useConfirm();

  const [search, setSearch] = useState('');
  const [lowOnly, setLowOnly] = useState(false);
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState(null);
  const [adjusting, setAdjusting] = useState(null);
  const [history, setHistory] = useState(null);
  const [deletingId, setDeletingId] = useState(null);

  const { data, setData, loading, error, errorMessage, reload } = useApi(
    () => api.get('/inventory/ingredients').then((r) => r.data || []),
    []
  );

  const ingredients = data || [];
  const initialLoading = loading && !data;

  const stats = useMemo(() => {
    const lowStockCount = ingredients.filter((i) => i.lowStock).length;
    const stockValue = ingredients.reduce((sum, i) => sum + Number(i.stockValue || 0), 0);
    const suppliers = new Set(
      ingredients.map((i) => (i.supplier || '').trim().toLowerCase()).filter(Boolean)
    );
    return { total: ingredients.length, lowStockCount, stockValue, suppliers: suppliers.size };
  }, [ingredients]);

  const lowItems = useMemo(() => ingredients.filter((i) => i.lowStock), [ingredients]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ingredients.filter((i) => {
      if (lowOnly && !i.lowStock) return false;
      if (!q) return true;
      return `${i.name} ${i.supplier || ''} ${i.unit || ''}`.toLowerCase().includes(q);
    });
  }, [ingredients, search, lowOnly]);

  const hasFilters = Boolean(search.trim() || lowOnly);

  const resetFilters = () => {
    setSearch('');
    setLowOnly(false);
  };

  const openAdd = () => {
    setEditing(null);
    setFormOpen(true);
  };

  const openEdit = (ingredient) => {
    setEditing(ingredient);
    setFormOpen(true);
  };

  const handleSaved = () => {
    reload({ silent: true });
  };

  const handleAdjusted = (updated) => {
    setData((prev) => (prev || []).map((i) => (i.id === updated.id ? updated : i)));
  };

  const handleDelete = async (ingredient) => {
    const ok = await confirm({
      title: `Delete “${ingredient.name}”?`,
      message:
        'This removes the ingredient and its stock movement history permanently. Ingredients used in a menu recipe cannot be deleted — remove them from the recipe first.',
      confirmLabel: 'Delete Ingredient',
      tone: 'danger',
    });
    if (!ok) return;
    setDeletingId(ingredient.id);
    try {
      await api.delete(`/inventory/ingredients/${ingredient.id}`);
      setData((prev) => (prev || []).filter((i) => i.id !== ingredient.id));
      toast.success(`“${ingredient.name}” was deleted from inventory.`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to delete this ingredient.'));
      reload({ silent: true });
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <div className="animate-fade-in">
      <PageHeader
        eyebrow="Management"
        title="Inventory"
        description="Track raw materials, stock levels and suppliers. Confirmed orders automatically deduct recipe ingredients and low-stock items are flagged instantly."
      >
        <button type="button" className="btn-secondary" onClick={() => reload({ silent: true })} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} /> Refresh
        </button>
        <button type="button" className="btn-secondary" onClick={() => setHistory({ ingredient: null })}>
          <History className="h-4 w-4" /> All Stock Movements
        </button>
        <button type="button" className="btn-primary" onClick={openAdd}>
          <Plus className="h-4 w-4" /> Add Ingredient
        </button>
      </PageHeader>

      {error && !data ? (
        <ErrorState message={errorMessage} onRetry={() => reload()} />
      ) : (
        <>
          {/* KPI cards */}
          <div className="mb-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <StatCard
              label="Total Ingredients"
              value={formatNumber(stats.total)}
              icon={Boxes}
              tone="brand"
              loading={initialLoading}
              hint="Raw materials & stock items tracked"
            />
            <StatCard
              label="Low Stock Alerts"
              value={formatNumber(stats.lowStockCount)}
              icon={AlertTriangle}
              tone={stats.lowStockCount > 0 ? 'amber' : 'emerald'}
              loading={initialLoading}
              hint={
                stats.lowStockCount > 0
                  ? `${stats.lowStockCount} at or below minimum — restock soon`
                  : 'All ingredients are above minimum levels'
              }
            />
            <StatCard
              label="Stock Value"
              value={formatCurrency(stats.stockValue)}
              icon={Wallet}
              tone="emerald"
              loading={initialLoading}
              hint="Current quantity × purchase price"
            />
            <StatCard
              label="Suppliers"
              value={formatNumber(stats.suppliers)}
              icon={Truck}
              tone="violet"
              loading={initialLoading}
              hint="Distinct vendors supplying your kitchen"
            />
          </div>

          {/* Low-stock banner */}
          {lowItems.length > 0 && (
            <div className="mb-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-gradient-to-r from-amber-50 via-amber-50/70 to-white p-4 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-start gap-3">
                <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-100 text-amber-600">
                  <AlertTriangle className="h-5 w-5" />
                </span>
                <div className="min-w-0">
                  <p className="font-display text-sm font-bold text-amber-900">
                    {lowItems.length === 1
                      ? '1 ingredient is at or below minimum stock'
                      : `${lowItems.length} ingredients are at or below minimum stock`}
                  </p>
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {lowItems.slice(0, 5).map((i) => (
                      <span
                        key={i.id}
                        className="inline-flex items-center gap-1.5 rounded-full bg-white px-2.5 py-1 text-[11px] font-semibold text-amber-800 ring-1 ring-amber-200"
                      >
                        {i.name}
                        <span className="font-normal text-amber-600">
                          {formatQty(i.quantity)} / {formatQty(i.minimumStock)} {i.unit}
                        </span>
                      </span>
                    ))}
                    {lowItems.length > 5 && (
                      <span className="px-1 py-1 text-[11px] font-semibold text-amber-700">
                        +{lowItems.length - 5} more
                      </span>
                    )}
                  </div>
                </div>
              </div>
              {!lowOnly && (
                <button
                  type="button"
                  className="btn btn-sm shrink-0 self-start rounded-lg bg-amber-500 px-3 py-1.5 text-xs text-white shadow-sm hover:bg-amber-600 sm:self-center"
                  onClick={() => {
                    setSearch('');
                    setLowOnly(true);
                  }}
                >
                  Show low stock only
                </button>
              )}
            </div>
          )}

          {/* Filter bar */}
          <div className="card mb-5 p-4">
            <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
              <SearchInput
                value={search}
                onChange={setSearch}
                placeholder="Search ingredient, supplier or unit…"
                className="lg:w-[360px]"
              />
              <div className="flex flex-wrap items-center gap-2">
                <SegmentedTabs
                  value={lowOnly ? 'low' : 'all'}
                  onChange={(v) => setLowOnly(v === 'low')}
                  options={[
                    { value: 'all', label: 'All Ingredients', count: ingredients.length },
                    { value: 'low', label: 'Low Stock', count: stats.lowStockCount, icon: AlertTriangle },
                  ]}
                />
                {hasFilters && (
                  <button
                    type="button"
                    className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                    onClick={resetFilters}
                  >
                    <FilterX className="h-3.5 w-3.5" /> Reset
                  </button>
                )}
              </div>
            </div>
            {data && (
              <p className="mt-2.5 text-xs text-slate-500">
                Showing <span className="font-semibold text-slate-700">{filtered.length}</span> of{' '}
                <span className="font-semibold text-slate-700">{ingredients.length}</span>{' '}
                {ingredients.length === 1 ? 'ingredient' : 'ingredients'}
              </p>
            )}
          </div>

          <SectionCard bodyClassName="p-0">
            {initialLoading ? (
              <TableSkeleton rows={7} cols={7} />
            ) : filtered.length === 0 ? (
              <EmptyState
                icon={hasFilters ? Package : Boxes}
                title={hasFilters ? 'No ingredients match these filters' : 'No ingredients yet'}
                description={
                  hasFilters
                    ? lowOnly
                      ? 'Good news — no ingredients are at or below their minimum stock, or your search is too narrow.'
                      : 'Try a different ingredient name, supplier or unit.'
                    : 'Add the raw materials and stock items your kitchen uses to start tracking them.'
                }
                action={
                  hasFilters ? (
                    <button type="button" className="btn-secondary" onClick={resetFilters}>
                      Clear filters
                    </button>
                  ) : (
                    <button type="button" className="btn-primary" onClick={openAdd}>
                      <Plus className="h-4 w-4" /> Add Ingredient
                    </button>
                  )
                }
              />
            ) : (
              <div className="overflow-x-auto">
                <table className="table-shell min-w-[1080px]">
                  <thead>
                    <tr>
                      <th>Ingredient</th>
                      <th>Stock Level</th>
                      <th className="text-right">Minimum</th>
                      <th className="text-right">Unit Cost</th>
                      <th className="text-right">Stock Value</th>
                      <th>Status</th>
                      <th>Last Updated</th>
                      <th className="text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filtered.map((i) => {
                      const low = Boolean(i.lowStock);
                      return (
                        <tr key={i.id}>
                          <td>
                            <div className="flex items-center gap-3">
                              <span
                                className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-xs font-extrabold uppercase ${
                                  low ? 'bg-amber-50 text-amber-600' : 'bg-brand-50 text-brand-600'
                                }`}
                              >
                                {String(i.name || '?').trim().slice(0, 2)}
                              </span>
                              <div className="min-w-0">
                                <p className="font-semibold text-slate-900">{i.name}</p>
                                <p className="max-w-[190px] truncate text-xs text-slate-500">
                                  {i.supplier || <span className="text-slate-400">No supplier</span>}
                                </p>
                              </div>
                            </div>
                          </td>
                          <td>
                            <p
                              className={`font-display text-[15px] font-extrabold tabular-nums ${
                                low ? 'text-amber-700' : 'text-slate-900'
                              }`}
                            >
                              {formatQty(i.quantity)}{' '}
                              <span className="text-xs font-semibold text-slate-500">{i.unit}</span>
                            </p>
                            <StockBar quantity={i.quantity} minimumStock={i.minimumStock} lowStock={low} />
                          </td>
                          <td className="text-right text-sm tabular-nums text-slate-600">
                            {formatQty(i.minimumStock)} <span className="text-xs text-slate-400">{i.unit}</span>
                          </td>
                          <td className="text-right text-sm tabular-nums text-slate-600">
                            {formatCurrency(i.purchasePrice)}
                            <span className="text-xs text-slate-400"> / {i.unit}</span>
                          </td>
                          <td className="text-right font-display text-sm font-bold tabular-nums text-slate-900">
                            {formatCurrency(i.stockValue)}
                          </td>
                          <td>
                            {low ? (
                              <span className="badge bg-amber-50 text-amber-700">
                                <AlertTriangle className="h-3 w-3" /> Low stock
                              </span>
                            ) : (
                              <span className="badge bg-emerald-50 text-emerald-700">
                                <CheckCircle2 className="h-3 w-3" /> In stock
                              </span>
                            )}
                          </td>
                          <td className="whitespace-nowrap text-xs text-slate-500" title={formatDateTime(i.updatedAt)}>
                            {formatRelative(i.updatedAt)}
                          </td>
                          <td>
                            <div className="flex items-center justify-end gap-1">
                              <button
                                type="button"
                                className="btn-secondary btn-sm"
                                onClick={() => setAdjusting(i)}
                              >
                                <SlidersHorizontal className="h-3.5 w-3.5" /> Adjust
                              </button>
                              <button
                                type="button"
                                className="btn-icon h-8 w-8"
                                onClick={() => setHistory({ ingredient: i })}
                                title="View stock history"
                                aria-label={`View stock history for ${i.name}`}
                              >
                                <History className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon h-8 w-8"
                                onClick={() => openEdit(i)}
                                title="Edit ingredient"
                                aria-label={`Edit ${i.name}`}
                              >
                                <Pencil className="h-3.5 w-3.5" />
                              </button>
                              <button
                                type="button"
                                className="btn-icon h-8 w-8 hover:bg-rose-50 hover:text-rose-600"
                                onClick={() => handleDelete(i)}
                                disabled={deletingId === i.id}
                                title="Delete ingredient"
                                aria-label={`Delete ${i.name}`}
                              >
                                {deletingId === i.id ? (
                                  <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-rose-200 border-t-rose-600" />
                                ) : (
                                  <Trash2 className="h-3.5 w-3.5" />
                                )}
                              </button>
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

      <IngredientFormModal
        open={formOpen}
        ingredient={editing}
        onClose={() => {
          setFormOpen(false);
          setEditing(null);
        }}
        onSaved={handleSaved}
      />

      <AdjustStockModal
        open={Boolean(adjusting)}
        ingredient={adjusting}
        onClose={() => setAdjusting(null)}
        onAdjusted={handleAdjusted}
      />

      {history && (
        <StockHistoryModal
          key={history.ingredient?.id ?? 'all'}
          open
          ingredient={history.ingredient}
          onClose={() => setHistory(null)}
        />
      )}
    </div>
  );
}
