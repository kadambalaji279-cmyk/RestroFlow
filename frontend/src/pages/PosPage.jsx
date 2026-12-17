import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  ChefHat,
  ClipboardList,
  LayoutGrid,
  Leaf,
  Minus,
  Plus,
  ReceiptText,
  RefreshCw,
  ShoppingCart,
  Timer,
  Trash2,
  UserPlus,
  Users,
  X,
  AlertCircle,
} from 'lucide-react';
import api, { getErrorMessage, resolveAssetUrl } from '../api/client';
import { useDebounce } from '../hooks/useDebounce';
import { useAuth } from '../context/AuthContext';
import { useConfirm } from '../context/ConfirmContext';
import { useRestaurant } from '../context/RestaurantContext';
import { useToast } from '../context/ToastContext';
import { EmptyState, ErrorState, PageHeader, SearchInput, SectionCard, Spinner } from '../components/ui/Primitives';
import Modal from '../components/ui/Modal';
import CustomerFormModal from '../components/CustomerFormModal';
import { formatCurrency } from '../utils/format';

const DISCOUNT_OPTIONS = [
  { key: 'none', label: 'None' },
  { key: '5p', label: '5%' },
  { key: '10p', label: '10%' },
  { key: '15p', label: '15%' },
  { key: '50', label: '50' },
  { key: '100', label: '100' },
  { key: 'custom', label: 'Custom' },
];

function VegMark({ vegetarian, className = '' }) {
  return (
    <span
      className={`inline-flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-[4px] border-2 bg-white ${className}`}
      style={{ borderColor: vegetarian ? '#16a34a' : '#dc2626' }}
      title={vegetarian ? 'Vegetarian' : 'Non-vegetarian'}
    >
      <span className="h-2 w-2 rounded-full" style={{ background: vegetarian ? '#16a34a' : '#dc2626' }} />
    </span>
  );
}

function MenuImage({ item }) {
  const [failed, setFailed] = useState(false);
  const src = resolveAssetUrl(item.imageUrl);
  if (!src || failed) {
    return (
      <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-slate-100 to-slate-200 text-slate-400">
        <ChefHat className="h-10 w-10" />
      </div>
    );
  }
  return (
    <img
      src={src}
      alt={item.name}
      loading="lazy"
      onError={() => setFailed(true)}
      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.04]"
    />
  );
}

export default function PosPage() {
  const navigate = useNavigate();
  const toast = useToast();
  const confirm = useConfirm();
  const { user } = useAuth();
  const { settings } = useRestaurant();

  /* ----------------------------- reference data ----------------------------- */
  const [tables, setTables] = useState([]);
  const [menu, setMenu] = useState([]);
  const [categories, setCategories] = useState([]);
  const [customers, setCustomers] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');
  const [refreshingTables, setRefreshingTables] = useState(false);

  const loadTables = useCallback(async (silent = false) => {
    if (silent) setRefreshingTables(true);
    try {
      const { data } = await api.get('/tables');
      setTables(data || []);
      return data || [];
    } catch (err) {
      if (!silent) throw err;
      toast.error(getErrorMessage(err, 'Unable to refresh tables.'));
      return null;
    } finally {
      if (silent) setRefreshingTables(false);
    }
  }, [toast]);

  const loadAll = useCallback(async () => {
    setLoading(true);
    setLoadError('');
    try {
      const [tablesRes, categoriesRes, menuRes, customersRes] = await Promise.all([
        api.get('/tables'),
        api.get('/categories'),
        api.get('/menu-items'),
        api.get('/customers'),
      ]);
      setTables(tablesRes.data || []);
      setCategories(categoriesRes.data || []);
      setMenu(menuRes.data || []);
      setCustomers(customersRes.data || []);
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Unable to load POS data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAll();
  }, [loadAll]);

  const availableTables = useMemo(() => (tables || []).filter((t) => t.status === 'AVAILABLE'), [tables]);

  /* ----------------------------- filters ----------------------------- */
  const [search, setSearch] = useState('');
  const [categoryId, setCategoryId] = useState('all');
  const [vegOnly, setVegOnly] = useState(false);
  const debouncedSearch = useDebounce(search, 250);

  const filteredMenu = useMemo(() => {
    const q = debouncedSearch.trim().toLowerCase();
    return (menu || []).filter((item) => {
      if (categoryId !== 'all' && String(item.categoryId) !== String(categoryId)) return false;
      if (vegOnly && !item.vegetarian) return false;
      if (q) {
        const hay = `${item.name} ${item.description || ''} ${item.categoryName || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [menu, categoryId, vegOnly, debouncedSearch]);

  /* ----------------------------- order draft ----------------------------- */
  const [selectedTableId, setSelectedTableId] = useState('');
  const [customerId, setCustomerId] = useState('');
  const [walkInName, setWalkInName] = useState('');
  const [orderNotes, setOrderNotes] = useState('');
  const [cart, setCart] = useState([]);
  const [discountPreset, setDiscountPreset] = useState('none');
  const [customDiscount, setCustomDiscount] = useState('');
  const [cartOpen, setCartOpen] = useState(false);
  const [customerModalOpen, setCustomerModalOpen] = useState(false);
  const [confirmOpen, setConfirmOpen] = useState(false);
  const [placing, setPlacing] = useState(false);
  const [placeError, setPlaceError] = useState('');
  const [successOrder, setSuccessOrder] = useState(null);
  const [invoiceLoading, setInvoiceLoading] = useState(false);

  const selectedTable = useMemo(
    () => availableTables.find((t) => String(t.id) === String(selectedTableId)) || null,
    [availableTables, selectedTableId]
  );

  // If a selected table stops being available (e.g. after refresh), clear selection.
  useEffect(() => {
    if (selectedTableId && !loading && !selectedTable) setSelectedTableId('');
  }, [selectedTableId, selectedTable, loading]);

  useEffect(() => {
    document.body.style.overflow = cartOpen ? 'hidden' : '';
    return () => {
      document.body.style.overflow = '';
    };
  }, [cartOpen]);

  /* ----------------------------- cart ops ----------------------------- */
  const qtyInCart = useCallback(
    (menuItemId) => cart.find((c) => c.menuItemId === menuItemId)?.quantity || 0,
    [cart]
  );

  const addToCart = (item) => {
    if (!item.available) return;
    setCart((prev) => {
      const existing = prev.find((c) => c.menuItemId === item.id);
      if (existing) {
        if (existing.quantity >= 99) {
          toast.warning('Maximum quantity per item is 99.');
          return prev;
        }
        return prev.map((c) => (c.menuItemId === item.id ? { ...c, quantity: c.quantity + 1 } : c));
      }
      return [
        ...prev,
        {
          menuItemId: item.id,
          name: item.name,
          price: Number(item.price),
          vegetarian: item.vegetarian,
          imageUrl: item.imageUrl,
          quantity: 1,
          specialInstructions: '',
        },
      ];
    });
  };

  const changeQty = (menuItemId, delta) => {
    setCart((prev) =>
      prev
        .map((c) => (c.menuItemId === menuItemId ? { ...c, quantity: Math.min(99, Math.max(0, c.quantity + delta)) } : c))
        .filter((c) => c.quantity > 0)
    );
  };

  const removeFromCart = (menuItemId) => setCart((prev) => prev.filter((c) => c.menuItemId !== menuItemId));

  const setInstruction = (menuItemId, value) =>
    setCart((prev) => prev.map((c) => (c.menuItemId === menuItemId ? { ...c, specialInstructions: value.slice(0, 300) } : c)));

  const clearCart = async () => {
    if (cart.length === 0) return;
    const ok = await confirm({
      title: 'Clear the current cart?',
      message: 'All items, quantities and notes in this order draft will be removed.',
      confirmLabel: 'Clear Cart',
      tone: 'danger',
    });
    if (ok) {
      setCart([]);
      setDiscountPreset('none');
      setCustomDiscount('');
      setOrderNotes('');
    }
  };

  const resetDraft = () => {
    setCart([]);
    setDiscountPreset('none');
    setCustomDiscount('');
    setOrderNotes('');
    setWalkInName('');
    setCustomerId('');
    setSelectedTableId('');
  };

  /* ----------------------------- totals & quote ----------------------------- */
  const subtotalLocal = useMemo(() => cart.reduce((sum, c) => sum + c.price * c.quantity, 0), [cart]);

  const discountAmount = useMemo(() => {
    if (discountPreset === 'none' || cart.length === 0) return 0;
    if (discountPreset === 'custom') {
      const value = Number(customDiscount);
      if (!Number.isFinite(value) || value <= 0) return 0;
      return Math.round(value * 100) / 100;
    }
    const raw = discountPreset.endsWith('p')
      ? (subtotalLocal * parseFloat(discountPreset)) / 100
      : Number(discountPreset);
    return Math.min(subtotalLocal, Math.round(raw * 100) / 100);
  }, [discountPreset, customDiscount, subtotalLocal, cart.length]);

  const quoteKey = useMemo(
    () => `${cart.map((c) => `${c.menuItemId}x${c.quantity}`).join(',')}|${discountAmount.toFixed(2)}`,
    [cart, discountAmount]
  );

  const [quote, setQuote] = useState(null);
  const [quoteLoading, setQuoteLoading] = useState(false);
  const [quoteError, setQuoteError] = useState('');
  const quoteSeq = useRef(0);

  useEffect(() => {
    const seq = ++quoteSeq.current;
    if (cart.length === 0) {
      setQuote(null);
      setQuoteLoading(false);
      setQuoteError('');
      return undefined;
    }
    setQuote(null);
    setQuoteError('');
    setQuoteLoading(true);
    const timer = setTimeout(async () => {
      try {
        const { data } = await api.post('/orders/quote', {
          items: cart.map((c) => ({
            menuItemId: c.menuItemId,
            quantity: c.quantity,
            specialInstructions: c.specialInstructions?.trim() || null,
          })),
          discountAmount,
        });
        if (seq === quoteSeq.current) {
          setQuote(data);
          setQuoteLoading(false);
        }
      } catch (err) {
        if (seq === quoteSeq.current) {
          setQuote(null);
          setQuoteError(getErrorMessage(err, 'Unable to calculate totals.'));
          setQuoteLoading(false);
        }
      }
    }, 280);
    return () => clearTimeout(timer);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [quoteKey]);

  const gstPct = Number(quote?.taxRate ?? settings.gstPercentage ?? 0);
  const estimatedTaxable = Math.max(0, subtotalLocal - Math.min(discountAmount, subtotalLocal));
  const estimatedTax = Math.round(estimatedTaxable * (Number(settings.gstPercentage ?? 0) / 100) * 100) / 100;
  const totals = quote
    ? {
        subtotal: Number(quote.subtotal),
        discount: Number(quote.discountAmount),
        taxRate: Number(quote.taxRate),
        tax: Number(quote.taxAmount),
        total: Number(quote.totalAmount),
      }
    : {
        subtotal: subtotalLocal,
        discount: Math.min(discountAmount, subtotalLocal),
        taxRate: gstPct,
        tax: estimatedTax,
        total: estimatedTaxable + estimatedTax,
      };

  const totalItems = cart.reduce((sum, c) => sum + c.quantity, 0);
  const selectedCustomer = customers.find((c) => String(c.id) === String(customerId)) || null;
  const canPlace = Boolean(selectedTableId) && cart.length > 0 && !quoteError && !quoteLoading && !placing;

  const openConfirm = () => {
    if (!selectedTableId) {
      toast.warning('Select an available table first.');
      return;
    }
    if (cart.length === 0) {
      toast.warning('Add at least one dish to the order.');
      return;
    }
    if (quoteError) {
      toast.error(quoteError);
      return;
    }
    setPlaceError('');
    setConfirmOpen(true);
    setCartOpen(false);
  };

  const handlePlaceOrder = async () => {
    if (placing) return;
    setPlaceError('');
    setPlacing(true);
    try {
      const payload = {
        tableId: Number(selectedTableId),
        customerId: customerId ? Number(customerId) : null,
        customerName: customerId ? null : walkInName.trim() || null,
        notes: orderNotes.trim() || null,
        discountAmount,
        items: cart.map((c) => ({
          menuItemId: c.menuItemId,
          quantity: c.quantity,
          specialInstructions: c.specialInstructions?.trim() || null,
        })),
      };
      const { data } = await api.post('/orders', payload);
      setConfirmOpen(false);
      setSuccessOrder(data);
      resetDraft();
      toast.success(`${data.orderNumber} confirmed for Table ${data.tableNumber}.`, 'Order placed');
      loadTables(true);
      // Refresh menu silently so recipe/availability flags stay in sync
      api.get('/menu-items').then((r) => setMenu(r.data || [])).catch(() => {});
    } catch (err) {
      const message = getErrorMessage(err, 'Unable to place the order.');
      setPlaceError(message);
      if (err?.response?.status === 409) loadTables(true);
    } finally {
      setPlacing(false);
    }
  };

  const handleGenerateInvoice = async () => {
    if (!successOrder || invoiceLoading) return;
    setInvoiceLoading(true);
    try {
      const { data } = await api.post('/invoices', { orderId: successOrder.id });
      navigate(`/billing/${data.id}`);
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to generate the invoice.'));
      setInvoiceLoading(false);
    }
  };

  /* ----------------------------- cart body (shared desktop / mobile) ----------------------------- */
  const cartBody = (
    <div className="flex min-h-0 flex-1 flex-col">
      {/* Header */}
      <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
        <div className="flex min-w-0 items-center gap-3">
          <span className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-brand-50 text-brand-600">
            <ShoppingCart className="h-5 w-5" />
            {totalItems > 0 && (
              <span className="absolute -right-1.5 -top-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-emerald-500 px-1 text-[10px] font-bold text-white">
                {totalItems}
              </span>
            )}
          </span>
          <div className="min-w-0">
            <h2 className="font-display text-base font-bold text-slate-900">Current Order</h2>
            <p className="truncate text-xs text-slate-500">
              {selectedTable ? (
                <>
                  Table <span className="font-semibold text-slate-700">{selectedTable.number}</span> ·{' '}
                  {selectedCustomer ? selectedCustomer.name : walkInName.trim() || 'Walk-in Customer'}
                </>
              ) : (
                'Select a table to begin'
              )}
            </p>
          </div>
        </div>
        {cart.length > 0 && (
          <button type="button" onClick={clearCart} className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700">
            <Trash2 className="h-3.5 w-3.5" /> Clear
          </button>
        )}
      </div>

      {/* Items */}
      <div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
        {cart.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center py-10 text-center">
            <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
              <ShoppingCart className="h-7 w-7" />
            </span>
            <p className="mt-4 font-display text-sm font-bold text-slate-800">Your cart is empty</p>
            <p className="mt-1 max-w-[230px] text-xs leading-relaxed text-slate-500">
              Pick a table above and tap dishes from the menu to build the order.
            </p>
          </div>
        ) : (
          <ul className="space-y-3">
            {cart.map((c) => (
              <li key={c.menuItemId} className="rounded-2xl border border-slate-200/80 bg-white p-3">
                <div className="flex items-start gap-2.5">
                  <VegMark vegetarian={c.vegetarian} className="mt-0.5" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-sm font-bold text-slate-900">{c.name}</p>
                    <p className="text-xs text-slate-500">
                      {formatCurrency(c.price)} × {c.quantity} ={' '}
                      <span className="font-semibold text-slate-700">{formatCurrency(c.price * c.quantity)}</span>
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => removeFromCart(c.menuItemId)}
                    className="rounded-lg p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                    aria-label={`Remove ${c.name}`}
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
                <div className="mt-2.5 flex items-center justify-between gap-3">
                  <div className="inline-flex items-center rounded-xl border border-slate-200 bg-slate-50 p-0.5">
                    <button
                      type="button"
                      onClick={() => changeQty(c.menuItemId, -1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-sm"
                      aria-label={`Decrease ${c.name}`}
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-bold text-slate-900">{c.quantity}</span>
                    <button
                      type="button"
                      onClick={() => changeQty(c.menuItemId, 1)}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-600 transition hover:bg-white hover:text-slate-900 hover:shadow-sm"
                      aria-label={`Increase ${c.name}`}
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <span className="font-display text-sm font-extrabold text-slate-900">{formatCurrency(c.price * c.quantity)}</span>
                </div>
                <input
                  type="text"
                  value={c.specialInstructions}
                  onChange={(e) => setInstruction(c.menuItemId, e.target.value)}
                  placeholder="Special instructions (optional)"
                  aria-label={`Instructions for ${c.name}`}
                  className="input input-sm mt-2.5 w-full bg-slate-50/70 text-xs"
                />
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Footer / totals */}
      <div className="border-t border-slate-100 bg-slate-50/60 px-5 py-4">
        {/* Discount */}
        <div>
          <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wide text-slate-500">Discount</p>
          <div className="flex flex-wrap gap-1.5">
            {DISCOUNT_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                disabled={cart.length === 0}
                onClick={() => setDiscountPreset(opt.key)}
                className={`rounded-lg px-2.5 py-1.5 text-[11px] font-bold transition-colors disabled:opacity-40 ${
                  discountPreset === opt.key
                    ? 'bg-navy-950 text-white shadow-sm'
                    : 'border border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900'
                }`}
              >
                {opt.key === '50' || opt.key === '100' ? formatCurrency(Number(opt.label), { whole: true }) : opt.label}
              </button>
            ))}
          </div>
          {discountPreset === 'custom' && (
            <div className="mt-2">
              <input
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={customDiscount}
                onChange={(e) => setCustomDiscount(e.target.value)}
                placeholder={`Custom discount amount (max ${formatCurrency(subtotalLocal)})`}
                aria-label="Custom discount amount"
                className={`input input-sm ${quoteError ? 'input-error' : ''}`}
              />
            </div>
          )}
        </div>

        <div className="mt-3">
          <textarea
            rows={2}
            value={orderNotes}
            onChange={(e) => setOrderNotes(e.target.value)}
            maxLength={500}
            placeholder="Order / kitchen notes (optional)"
            aria-label="Order notes"
            className="input input-sm resize-none"
          />
        </div>

        <div className="mt-4 space-y-1.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-800">{formatCurrency(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Discount</span>
            <span className={`font-semibold ${totals.discount > 0 ? 'text-emerald-600' : 'text-slate-400'}`}>
              − {formatCurrency(totals.discount)}
            </span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span className="inline-flex items-center gap-1.5">
              GST ({Number(totals.taxRate).toFixed(Number(totals.taxRate) % 1 === 0 ? 0 : 2)}%)
              {quoteLoading && <Spinner className="h-3 w-3 text-brand-500" />}
            </span>
            <span className="font-semibold text-slate-800">{formatCurrency(totals.tax)}</span>
          </div>
          <div className="mt-2 flex items-center justify-between border-t border-dashed border-slate-200 pt-2.5">
            <span className="font-display text-base font-bold text-slate-900">Total Payable</span>
            <span className="font-display text-xl font-extrabold text-slate-900">{formatCurrency(totals.total)}</span>
          </div>
        </div>

        {quoteError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2.5 text-xs font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            <span>{quoteError}</span>
          </div>
        )}

        <button
          type="button"
          onClick={openConfirm}
          disabled={!canPlace && !quoteError}
          className="btn-accent btn-lg mt-4 w-full"
        >
          {quoteLoading && cart.length > 0 ? (
            <>
              <Spinner className="h-4 w-4" /> Calculating…
            </>
          ) : (
            <>
              Place Order <ArrowRight className="h-4 w-4" />
            </>
          )}
        </button>
        {!selectedTableId && cart.length > 0 && (
          <p className="mt-2 text-center text-[11px] font-medium text-amber-600">Select an available table to place this order.</p>
        )}
        {selectedTableId && cart.length === 0 && (
          <p className="mt-2 text-center text-[11px] text-slate-500">Add dishes from the menu to continue.</p>
        )}
      </div>
    </div>
  );

  /* ----------------------------- render ----------------------------- */
  if (loading) {
    return (
      <div>
        <PageHeader eyebrow="Point of Sale" title="New Order" description="Loading tables, menu and guests…" />
        <div className="flex items-center justify-center py-24 text-slate-500">
          <Spinner className="h-7 w-7 text-brand-600" />
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div>
        <PageHeader eyebrow="Point of Sale" title="New Order" />
        <ErrorState message={loadError} onRetry={loadAll} />
      </div>
    );
  }

  return (
    <div className="animate-fade-in pb-24 xl:pb-0">
      <PageHeader
        eyebrow="Point of Sale"
        title="New Order"
        description="Pick an available table, build the order and send it to the kitchen. Recipe-linked stock is deducted automatically."
      >
        <Link to="/orders" className="btn-secondary">
          <ClipboardList className="h-4 w-4" /> Order History
        </Link>
      </PageHeader>

      <div className="flex items-start gap-5">
        <div className="min-w-0 flex-1 space-y-5">
          {/* Table picker */}
          <SectionCard
            title="1 · Select Table"
            subtitle={`${availableTables.length} of ${tables.length} tables available right now`}
            icon={LayoutGrid}
            action={
              <button
                type="button"
                onClick={() => loadTables(true)}
                className="btn-ghost btn-sm"
                disabled={refreshingTables}
                title="Refresh table availability"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${refreshingTables ? 'animate-spin' : ''}`} /> Refresh
              </button>
            }
          >
            {availableTables.length === 0 ? (
              <div className="flex flex-col items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-4 text-sm text-amber-800 sm:flex-row">
                <span className="font-medium">All tables are currently occupied, reserved or being cleaned.</span>
                <Link to="/tables" className="btn-secondary btn-sm shrink-0">
                  Manage Tables
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4 2xl:grid-cols-6">
                {availableTables.map((t) => {
                  const active = String(selectedTableId) === String(t.id);
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSelectedTableId(active ? '' : String(t.id))}
                      className={`group rounded-2xl border p-3 text-left transition-all active:scale-[.97] ${
                        active
                          ? 'border-navy-950 bg-navy-950 text-white shadow-md shadow-navy-950/20'
                          : 'border-slate-200 bg-white hover:border-emerald-400 hover:bg-emerald-50/50'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <span className={`font-display text-lg font-extrabold ${active ? 'text-white' : 'text-slate-900'}`}>
                          {t.number}
                        </span>
                        <span
                          className={`h-2 w-2 rounded-full ${active ? 'bg-emerald-400' : 'bg-emerald-500'} ${
                            active ? '' : 'ring-4 ring-emerald-500/15'
                          }`}
                        />
                      </div>
                      <p className={`mt-1 flex items-center gap-1 text-[11px] font-medium ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                        <Users className="h-3 w-3" /> {t.capacity} seats
                      </p>
                      {t.location && (
                        <p className={`truncate text-[10px] ${active ? 'text-slate-400' : 'text-slate-400'}`}>{t.location}</p>
                      )}
                    </button>
                  );
                })}
              </div>
            )}
          </SectionCard>

          {/* Customer */}
          <SectionCard title="2 · Guest Details" subtitle="Link the order to a saved customer or keep it as a walk-in" icon={Users}>
            <div className="grid gap-3 sm:grid-cols-2">
              <div>
                <label className="label" htmlFor="pos-customer">
                  Customer
                </label>
                <div className="flex gap-2">
                  <select
                    id="pos-customer"
                    className="input min-w-0 flex-1"
                    value={customerId}
                    onChange={(e) => setCustomerId(e.target.value)}
                  >
                    <option value="">Walk-in Customer</option>
                    {customers.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name} · {c.phone}
                      </option>
                    ))}
                  </select>
                  <button type="button" className="btn-secondary shrink-0 px-3" onClick={() => setCustomerModalOpen(true)}>
                    <UserPlus className="h-4 w-4" /> <span className="hidden sm:inline">New</span>
                  </button>
                </div>
                {selectedCustomer && (
                  <p className="hint">
                    {selectedCustomer.totalOrders} previous orders · lifetime spend {formatCurrency(selectedCustomer.totalSpend)}
                  </p>
                )}
              </div>
              <div>
                <label className="label" htmlFor="pos-walkin">
                  {customerId ? 'Walk-in name' : 'Name for this order (optional)'}
                </label>
                <input
                  id="pos-walkin"
                  type="text"
                  className="input disabled:bg-slate-50"
                  value={customerId ? '' : walkInName}
                  disabled={Boolean(customerId)}
                  onChange={(e) => setWalkInName(e.target.value)}
                  maxLength={120}
                  placeholder={customerId ? 'Using saved customer profile' : 'e.g. Mr. Sharma (defaults to Walk-in Customer)'}
                />
              </div>
            </div>
          </SectionCard>

          {/* Menu */}
          <section className="card overflow-hidden">
            <div className="border-b border-slate-100 px-5 pb-4 pt-5 sm:px-6">
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div>
                  <h2 className="font-display text-[15px] font-bold text-slate-900">3 · Choose Dishes</h2>
                  <p className="mt-0.5 text-xs text-slate-500">
                    {filteredMenu.length} of {menu.length} items shown · {cart.length} in cart
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <SearchInput value={search} onChange={setSearch} placeholder="Search dishes…" className="w-full sm:w-60" />
                  <button
                    type="button"
                    onClick={() => setVegOnly((v) => !v)}
                    className={`inline-flex h-[42px] shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-bold transition-colors ${
                      vegOnly
                        ? 'border-emerald-500 bg-emerald-50 text-emerald-700 ring-2 ring-emerald-500/15'
                        : 'border-slate-200 bg-white text-slate-600 hover:border-slate-300'
                    }`}
                    aria-pressed={vegOnly}
                    title="Show vegetarian dishes only"
                  >
                    <Leaf className="h-4 w-4" /> Veg only
                  </button>
                </div>
              </div>

              {/* Category pills */}
              <div className="no-scrollbar mt-4 flex gap-1.5 overflow-x-auto pb-0.5">
                <button
                  type="button"
                  onClick={() => setCategoryId('all')}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                    categoryId === 'all' ? 'bg-navy-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                  }`}
                >
                  All Items
                </button>
                {categories.map((cat) => {
                  const active = String(categoryId) === String(cat.id);
                  return (
                    <button
                      key={cat.id}
                      type="button"
                      onClick={() => setCategoryId(String(cat.id))}
                      className={`shrink-0 rounded-full px-3.5 py-1.5 text-xs font-semibold transition-colors ${
                        active ? 'bg-navy-950 text-white' : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                      }`}
                    >
                      {cat.name}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="p-4 sm:p-5">
              {filteredMenu.length === 0 ? (
                <EmptyState
                  compact
                  icon={ChefHat}
                  title="No dishes match your filters"
                  description="Try clearing the search, switching the category or turning off the veg-only filter."
                  action={
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => {
                        setSearch('');
                        setCategoryId('all');
                        setVegOnly(false);
                      }}
                    >
                      Clear filters
                    </button>
                  }
                />
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 2xl:grid-cols-3">
                  {filteredMenu.map((item) => {
                    const qty = qtyInCart(item.id);
                    return (
                      <article
                        key={item.id}
                        className={`group flex flex-col overflow-hidden rounded-2xl border bg-white transition-all ${
                          item.available
                            ? 'border-slate-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-soft'
                            : 'border-slate-200 opacity-80'
                        }`}
                      >
                        <div className="relative h-36 overflow-hidden bg-slate-100">
                          <MenuImage item={item} />
                          <span className="absolute left-2.5 top-2.5 rounded-md bg-white/95 p-1 shadow-sm backdrop-blur">
                            <VegMark vegetarian={item.vegetarian} />
                          </span>
                          <span className="absolute right-2.5 top-2.5 inline-flex items-center gap-1 rounded-full bg-navy-950/75 px-2 py-1 text-[10px] font-bold text-white backdrop-blur">
                            <Timer className="h-3 w-3" /> {item.prepTimeMinutes || 10} min
                          </span>
                          {!item.available && (
                            <div className="absolute inset-0 flex items-center justify-center bg-navy-950/55 backdrop-blur-[1px]">
                              <span className="rounded-full bg-white/95 px-3 py-1 text-[11px] font-bold uppercase tracking-wide text-rose-600">
                                Currently unavailable
                              </span>
                            </div>
                          )}
                        </div>
                        <div className="flex flex-1 flex-col p-3.5">
                          <div className="flex items-start justify-between gap-2">
                            <h3 className="font-display text-[15px] font-bold leading-snug text-slate-900">{item.name}</h3>
                          </div>
                          <p className="mt-0.5 text-[11px] font-semibold uppercase tracking-wide text-slate-400">
                            {item.categoryName}
                          </p>
                          {item.description && (
                            <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-slate-500">{item.description}</p>
                          )}
                          <div className="mt-3 flex items-center justify-between gap-2 pt-1">
                            <span className="font-display text-base font-extrabold text-slate-900">
                              {formatCurrency(item.price)}
                            </span>
                            {item.available ? (
                              qty > 0 ? (
                                <div className="inline-flex items-center rounded-xl bg-brand-600 p-0.5 text-white shadow-sm shadow-brand-600/25">
                                  <button
                                    type="button"
                                    onClick={() => changeQty(item.id, -1)}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-white/15"
                                    aria-label={`Remove one ${item.name}`}
                                  >
                                    <Minus className="h-3.5 w-3.5" />
                                  </button>
                                  <span className="w-7 text-center text-xs font-bold">{qty}</span>
                                  <button
                                    type="button"
                                    onClick={() => addToCart(item)}
                                    className="flex h-7 w-7 items-center justify-center rounded-lg transition hover:bg-white/15"
                                    aria-label={`Add one more ${item.name}`}
                                  >
                                    <Plus className="h-3.5 w-3.5" />
                                  </button>
                                </div>
                              ) : (
                                <button type="button" onClick={() => addToCart(item)} className="btn-primary btn-sm">
                                  <Plus className="h-3.5 w-3.5" /> Add
                                </button>
                              )
                            ) : (
                              <span className="text-[11px] font-semibold text-slate-400">Sold out</span>
                            )}
                          </div>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </section>
        </div>

        {/* Desktop cart */}
        <aside className="sticky top-24 hidden max-h-[calc(100vh-7.5rem)] w-[390px] shrink-0 flex-col overflow-hidden rounded-2xl border border-slate-200/80 bg-white shadow-card xl:flex">
          {cartBody}
        </aside>
      </div>

      {/* Mobile cart bar */}
      <div className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-slate-200 bg-white/95 px-4 py-3 shadow-[0_-8px_30px_-12px_rgb(15_23_42/0.25)] backdrop-blur-xl xl:hidden safe-bottom">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[11px] font-semibold text-slate-500">
              {selectedTable ? `Table ${selectedTable.number}` : 'No table selected'} · {totalItems} item{totalItems === 1 ? '' : 's'}
            </p>
            <p className="font-display text-lg font-extrabold leading-tight text-slate-900">{formatCurrency(totals.total)}</p>
          </div>
          <button type="button" onClick={() => setCartOpen(true)} className="btn-primary shrink-0">
            <ShoppingCart className="h-4 w-4" /> View Cart
          </button>
        </div>
      </div>

      {/* Mobile cart drawer */}
      {cartOpen && (
        <div className="no-print fixed inset-0 z-[70] xl:hidden">
          <div className="absolute inset-0 bg-navy-950/50 backdrop-blur-sm animate-fade-in" onClick={() => setCartOpen(false)} />
          <div className="absolute inset-y-0 right-0 flex w-full max-w-md flex-col bg-white shadow-elevated animate-slide-in-right">
            <div className="flex items-center justify-between border-b border-slate-100 px-4 py-3">
              <p className="font-display text-base font-bold text-slate-900">Your Order</p>
              <button type="button" className="btn-icon" onClick={() => setCartOpen(false)} aria-label="Close cart">
                <X className="h-5 w-5" />
              </button>
            </div>
            {cartBody}
          </div>
        </div>
      )}

      {/* Quick add customer */}
      <CustomerFormModal
        open={customerModalOpen}
        onClose={() => setCustomerModalOpen(false)}
        onSaved={(created) => {
          setCustomers((prev) => [created, ...prev]);
          setCustomerId(String(created.id));
        }}
      />

      {/* Confirm order modal */}
      <Modal
        open={confirmOpen}
        onClose={placing ? undefined : () => setConfirmOpen(false)}
        title="Confirm Order"
        description="Review the order before sending it to the kitchen."
        icon={ClipboardList}
        iconTone="bg-emerald-50 text-emerald-600"
        size="lg"
        footer={
          <>
            <button type="button" className="btn-secondary" onClick={() => setConfirmOpen(false)} disabled={placing}>
              Back to Edit
            </button>
            <button type="button" className="btn-accent" onClick={handlePlaceOrder} disabled={placing}>
              {placing ? (
                <>
                  <Spinner className="h-4 w-4" /> Placing Order…
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-4 w-4" /> Confirm &amp; Send to Kitchen
                </>
              )}
            </button>
          </>
        }
      >
        <div className="grid gap-3 sm:grid-cols-3">
          <div className="rounded-xl bg-slate-50 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Table</p>
            <p className="mt-0.5 font-display text-lg font-extrabold text-slate-900">{selectedTable?.number || '—'}</p>
            <p className="text-xs text-slate-500">{selectedTable?.capacity} seats · {selectedTable?.location || 'Dining'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guest</p>
            <p className="mt-0.5 truncate text-sm font-bold text-slate-900">
              {selectedCustomer ? selectedCustomer.name : walkInName.trim() || 'Walk-in Customer'}
            </p>
            <p className="truncate text-xs text-slate-500">{selectedCustomer?.phone || 'Not linked to a profile'}</p>
          </div>
          <div className="rounded-xl bg-slate-50 px-3.5 py-3">
            <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Cashier</p>
            <p className="mt-0.5 truncate text-sm font-bold text-slate-900">{user?.name}</p>
            <p className="text-xs text-slate-500">{cart.reduce((s, c) => s + c.quantity, 0)} items</p>
          </div>
        </div>

        <ul className="mt-4 divide-y divide-slate-100 rounded-2xl border border-slate-200">
          {cart.map((c) => (
            <li key={c.menuItemId} className="flex items-start gap-3 px-4 py-3">
              <span className="mt-0.5 flex h-6 min-w-[24px] items-center justify-center rounded-lg bg-slate-100 px-1 text-xs font-bold text-slate-700">
                {c.quantity}×
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-slate-900">{c.name}</p>
                <p className="text-xs text-slate-500">{formatCurrency(c.price)} each</p>
                {c.specialInstructions?.trim() && (
                  <p className="mt-1 rounded-lg bg-amber-50 px-2 py-1 text-[11px] font-medium text-amber-800">
                    Note: {c.specialInstructions.trim()}
                  </p>
                )}
              </div>
              <span className="font-display text-sm font-bold text-slate-900">{formatCurrency(c.price * c.quantity)}</span>
            </li>
          ))}
        </ul>

        {orderNotes.trim() && (
          <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-800">
            <span className="font-bold">Order note:</span> {orderNotes.trim()}
          </p>
        )}

        <div className="mt-4 space-y-1.5 rounded-2xl bg-slate-50 px-4 py-3.5 text-sm">
          <div className="flex justify-between text-slate-600">
            <span>Subtotal</span>
            <span className="font-semibold text-slate-800">{formatCurrency(totals.subtotal)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>Discount</span>
            <span className="font-semibold text-emerald-600">− {formatCurrency(totals.discount)}</span>
          </div>
          <div className="flex justify-between text-slate-600">
            <span>GST ({Number(totals.taxRate).toFixed(Number(totals.taxRate) % 1 === 0 ? 0 : 2)}%)</span>
            <span className="font-semibold text-slate-800">{formatCurrency(totals.tax)}</span>
          </div>
          <div className="flex justify-between border-t border-dashed border-slate-200 pt-2">
            <span className="font-display text-base font-bold text-slate-900">Total</span>
            <span className="font-display text-lg font-extrabold text-slate-900">{formatCurrency(totals.total)}</span>
          </div>
        </div>

        {placeError && (
          <div className="mt-3 flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{placeError}</span>
          </div>
        )}

        <p className="mt-3 text-center text-[11px] text-slate-500">
          Confirming occupies the table, deducts recipe-linked inventory and marks the order as confirmed.
        </p>
      </Modal>

      {/* Success modal */}
      <Modal
        open={Boolean(successOrder)}
        onClose={() => {
          if (!invoiceLoading) setSuccessOrder(null);
        }}
        hideClose
        size="md"
        bodyClassName="px-6 py-7"
        footer={
          <>
            <button type="button" className="btn-ghost sm:mr-auto" onClick={() => setSuccessOrder(null)} disabled={invoiceLoading}>
              <Plus className="h-4 w-4" /> Start New Order
            </button>
            <button
              type="button"
              className="btn-secondary"
              onClick={() => navigate(`/orders/${successOrder?.id}`)}
              disabled={invoiceLoading}
            >
              View Order
            </button>
            <button type="button" className="btn-accent" onClick={handleGenerateInvoice} disabled={invoiceLoading}>
              {invoiceLoading ? <Spinner className="h-4 w-4" /> : <ReceiptText className="h-4 w-4" />}
              Generate Invoice &amp; Collect
            </button>
          </>
        }
      >
        <div className="text-center">
          <span className="mx-auto flex h-16 w-16 items-center justify-center rounded-full bg-emerald-50 text-emerald-600 ring-8 ring-emerald-50/60">
            <CheckCircle2 className="h-9 w-9" />
          </span>
          <h2 className="mt-4 font-display text-xl font-extrabold text-slate-900">Order sent to the kitchen!</h2>
          <p className="mt-1 text-sm text-slate-500">
            <span className="font-semibold text-slate-700">{successOrder?.orderNumber}</span> is confirmed for Table{' '}
            <span className="font-semibold text-slate-700">{successOrder?.tableNumber}</span>.
          </p>
          <div className="mx-auto mt-5 grid max-w-sm grid-cols-2 gap-3">
            <div className="rounded-xl bg-slate-50 px-3 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Order total</p>
              <p className="mt-0.5 font-display text-lg font-extrabold text-slate-900">
                {formatCurrency(successOrder?.totalAmount)}
              </p>
            </div>
            <div className="rounded-xl bg-slate-50 px-3 py-3">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Guest</p>
              <p className="mt-0.5 truncate text-sm font-bold text-slate-900">{successOrder?.customerName || 'Walk-in Customer'}</p>
            </div>
          </div>
          <p className="mx-auto mt-4 max-w-sm text-xs leading-relaxed text-slate-500">
            Recipe-linked ingredients have been deducted from inventory and the table is now occupied. Generate the GST
            invoice whenever the guest is ready to pay.
          </p>
        </div>
      </Modal>
    </div>
  );
}
