import { useEffect, useRef, useState } from 'react';
import {
  Eye,
  Info,
  ReceiptText,
  RotateCcw,
  Save,
  Store,
  Trash2,
  Upload,
} from 'lucide-react';
import api, { getErrorMessage, resolveAssetUrl } from '../api/client';
import { useApi } from '../hooks/useApi';
import { useToast } from '../context/ToastContext';
import { useRestaurant } from '../context/RestaurantContext';
import {
  ErrorState,
  PageHeader,
  SectionCard,
  Skeleton,
} from '../components/ui/Primitives';
import { formatCurrency, formatDate, initials, todayISO } from '../utils/format';

const PAGE_DESCRIPTION =
  'Shape your restaurant identity, GST rate, currency and invoice numbering. Changes apply to new orders, invoices and the whole interface instantly.';

const CURRENCIES = [
  { code: 'INR', label: 'Indian Rupee (INR ₹)' },
  { code: 'USD', label: 'US Dollar (USD $)' },
  { code: 'EUR', label: 'Euro (EUR €)' },
  { code: 'GBP', label: 'British Pound (GBP £)' },
  { code: 'AED', label: 'UAE Dirham (AED)' },
  { code: 'SGD', label: 'Singapore Dollar (SGD)' },
  { code: 'AUD', label: 'Australian Dollar (AUD)' },
  { code: 'CAD', label: 'Canadian Dollar (CAD)' },
];

const INVOICE_PREFIX_PATTERN = /^[A-Za-z0-9\-/]{1,20}$/;

function toForm(settings) {
  return {
    restaurantName: settings.restaurantName || '',
    address: settings.address || '',
    phone: settings.phone || '',
    email: settings.email || '',
    website: settings.website || '',
    gstNumber: settings.gstNumber || '',
    gstPercentage: String(settings.gstPercentage ?? ''),
    currency: settings.currency || 'INR',
    invoicePrefix: settings.invoicePrefix || '',
    logoUrl: settings.logoUrl || '',
    footerNote: settings.footerNote || '',
  };
}

/* ------------------------------------------------------------------ */
/* Logo with monogram fallback                                         */
/* ------------------------------------------------------------------ */
function LogoMark({ logoUrl, name, className = 'h-20 w-20 rounded-2xl', textClass = 'text-2xl' }) {
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    setFailed(false);
  }, [logoUrl]);

  const src = resolveAssetUrl(logoUrl);
  if (src && !failed) {
    return (
      <span
        className={`${className} inline-flex shrink-0 items-center justify-center overflow-hidden bg-white shadow-sm ring-1 ring-slate-200`}
      >
        <img src={src} alt={`${name || 'Restaurant'} logo`} className="h-full w-full object-cover" onError={() => setFailed(true)} />
      </span>
    );
  }
  return (
    <span
      className={`${className} inline-flex shrink-0 items-center justify-center bg-gradient-to-br from-navy-950 via-navy-900 to-brand-700 font-display ${textClass} font-extrabold tracking-tight text-white shadow-sm`}
      aria-label={`${name || 'Restaurant'} monogram`}
    >
      {initials(name || 'RestroFlow')}
    </span>
  );
}

function FormSkeleton() {
  return (
    <div className="space-y-4">
      <div className="flex items-center gap-4">
        <Skeleton className="h-20 w-20 rounded-2xl" />
        <div className="flex-1 space-y-2">
          <Skeleton className="h-4 w-36" />
          <Skeleton className="h-3 w-56" />
          <Skeleton className="h-8 w-40 rounded-lg" />
        </div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className={i === 0 ? 'space-y-2 sm:col-span-2' : 'space-y-2'}>
            <Skeleton className="h-3.5 w-24" />
            <Skeleton className="h-10 w-full rounded-xl" />
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */
export default function SettingsPage() {
  const toast = useToast();
  const { applySettings } = useRestaurant();
  const settingsApi = useApi(() => api.get('/settings').then((r) => r.data), []);

  const [form, setForm] = useState(null);
  const [baseline, setBaseline] = useState(null);
  const [initialized, setInitialized] = useState(false);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [logoError, setLogoError] = useState('');
  const fileInputRef = useRef(null);

  useEffect(() => {
    if (settingsApi.data && !initialized) {
      const next = toForm(settingsApi.data);
      setForm(next);
      setBaseline(next);
      setInitialized(true);
    }
  }, [settingsApi.data, initialized]);

  /* ---------- Loading / error states (all hooks are above) ---------- */
  if (!form) {
    return (
      <div className="animate-fade-in">
        <PageHeader eyebrow="Management" title="Settings" description={PAGE_DESCRIPTION} />
        {settingsApi.error && !settingsApi.data ? (
          <ErrorState message={settingsApi.errorMessage} onRetry={() => settingsApi.reload()} />
        ) : (
          <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="space-y-5">
              <div className="card p-5 sm:p-6">
                <FormSkeleton />
              </div>
              <div className="card p-5 sm:p-6">
                <FormSkeleton />
              </div>
            </div>
            <div className="card h-fit p-5">
              <Skeleton className="h-4 w-36" />
              <Skeleton className="mt-4 h-64 w-full rounded-2xl" />
            </div>
          </div>
        )}
      </div>
    );
  }

  const dirty = Boolean(baseline && JSON.stringify(form) !== JSON.stringify(baseline));

  const set = (key) => (e) => {
    const { value } = e.target;
    setForm((prev) => ({ ...prev, [key]: value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
    if (submitError) setSubmitError('');
  };

  const validate = () => {
    const next = {};
    if (!form.restaurantName.trim()) next.restaurantName = 'Restaurant name is required';
    else if (form.restaurantName.trim().length > 120) next.restaurantName = 'Name cannot exceed 120 characters';
    if (!form.address.trim()) next.address = 'Address is required';
    else if (form.address.trim().length > 255) next.address = 'Address cannot exceed 255 characters';
    if (!form.phone.trim()) next.phone = 'Phone number is required';
    else if (form.phone.trim().length > 30) next.phone = 'Phone cannot exceed 30 characters';
    if (!form.email.trim()) next.email = 'Email address is required';
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address';
    else if (form.email.trim().length > 160) next.email = 'Email cannot exceed 160 characters';
    if (form.website.trim().length > 160) next.website = 'Website cannot exceed 160 characters';
    if (form.gstNumber.trim().length > 30) next.gstNumber = 'GSTIN cannot exceed 30 characters';
    const gst = Number(form.gstPercentage);
    if (form.gstPercentage === '') next.gstPercentage = 'GST percentage is required';
    else if (!Number.isFinite(gst)) next.gstPercentage = 'Enter a valid GST percentage';
    else if (gst < 0 || gst > 50) next.gstPercentage = 'GST must be between 0% and 50%';
    if (!form.currency) next.currency = 'Choose a currency';
    if (!form.invoicePrefix.trim()) next.invoicePrefix = 'Invoice prefix is required';
    else if (!INVOICE_PREFIX_PATTERN.test(form.invoicePrefix.trim())) {
      next.invoicePrefix = 'Use 1–20 letters, numbers, hyphens or slashes only';
    }
    if (form.footerNote.length > 300) next.footerNote = 'Footer note cannot exceed 300 characters';
    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const handleSave = async (e) => {
    e?.preventDefault();
    setSubmitError('');
    if (saving || uploading) return;
    if (!validate()) {
      setSubmitError('Please fix the highlighted fields before saving.');
      return;
    }
    setSaving(true);
    try {
      const payload = {
        restaurantName: form.restaurantName.trim(),
        address: form.address.trim(),
        phone: form.phone.trim(),
        email: form.email.trim(),
        website: form.website.trim() || null,
        gstNumber: form.gstNumber.trim() || null,
        gstPercentage: Math.round(Number(form.gstPercentage) * 100) / 100,
        currency: form.currency,
        invoicePrefix: form.invoicePrefix.trim(),
        logoUrl: form.logoUrl.trim() || null,
        footerNote: form.footerNote.trim() || null,
      };
      const { data: updated } = await api.put('/settings', payload);
      const next = toForm(updated);
      setForm(next);
      setBaseline(next);
      setErrors({});
      settingsApi.setData(updated);
      toast.success('Restaurant settings were saved successfully.', 'Settings updated');
      // Updates the public restaurant context (and switches the app currency if changed).
      applySettings(updated);
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to save settings. Please try again.'));
    } finally {
      setSaving(false);
    }
  };

  const handleReset = () => {
    if (!dirty || !baseline) return;
    setForm(baseline);
    setErrors({});
    setSubmitError('');
    setLogoError('');
    toast.info('Unsaved changes were discarded.');
  };

  const handleLogoSelect = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file || uploading) return;
    setLogoError('');
    const ext = (file.name.split('.').pop() || '').toLowerCase();
    if (!['png', 'jpg', 'jpeg', 'webp'].includes(ext)) {
      setLogoError('Only PNG, JPG, JPEG and WEBP images are allowed.');
      return;
    }
    if (file.type && !file.type.startsWith('image/')) {
      setLogoError('The selected file is not a valid image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setLogoError('Logo image must be 5 MB or smaller.');
      return;
    }
    setUploading(true);
    try {
      const fd = new FormData();
      fd.append('file', file);
      const { data: updated } = await api.post('/settings/logo', fd);
      applySettings(updated);
      setForm((prev) => ({ ...prev, logoUrl: updated.logoUrl || '' }));
      setBaseline((prev) => ({ ...prev, logoUrl: updated.logoUrl || '' }));
      settingsApi.setData(updated);
      toast.success('Restaurant logo uploaded. It now appears across the app and on invoices.');
    } catch (err) {
      setLogoError(getErrorMessage(err, 'Unable to upload the logo.'));
    } finally {
      setUploading(false);
    }
  };

  const handleRemoveLogo = () => {
    if (!form.logoUrl) return;
    setForm((prev) => ({ ...prev, logoUrl: '' }));
    setLogoError('');
  };

  /* ---------- Live preview derived values ---------- */
  const rawGst = Number(form.gstPercentage);
  const previewGst = Number.isFinite(rawGst) ? Math.min(Math.max(rawGst, 0), 50) : 0;
  const gstLabel = previewGst % 1 === 0 ? previewGst.toFixed(0) : previewGst.toFixed(2);
  const sampleSubtotal = 1000;
  const sampleTax = Math.round(sampleSubtotal * previewGst) / 100;
  const sampleTotal = sampleSubtotal + sampleTax;
  const previewCurrency = form.currency || 'INR';
  const money = (value) => formatCurrency(value, { currency: previewCurrency });
  const prefixPreview = (form.invoicePrefix.trim() || 'RF-INV').toUpperCase();
  const dateStamp = todayISO().replace(/-/g, '');
  const previewInvoiceNo = `${prefixPreview}-${dateStamp}-0001`;
  const logoPendingRemoval = Boolean(baseline?.logoUrl) && !form.logoUrl;

  return (
    <div className="animate-fade-in">
      <PageHeader eyebrow="Management" title="Settings" description={PAGE_DESCRIPTION}>
        <button
          type="button"
          className="btn-secondary"
          onClick={handleReset}
          disabled={!dirty || saving || uploading}
        >
          <RotateCcw className="h-4 w-4" /> Reset
        </button>
        <button
          type="submit"
          form="settings-form"
          className="btn-primary"
          disabled={!dirty || saving || uploading}
        >
          {saving ? (
            <>
              <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/40 border-t-white" /> Saving…
            </>
          ) : (
            <>
              <Save className="h-4 w-4" /> Save Changes
            </>
          )}
        </button>
      </PageHeader>

      {dirty && (
        <div className="mb-5 flex items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs font-medium text-amber-800">
          <span className="h-1.5 w-1.5 shrink-0 rounded-full bg-amber-500" />
          You have unsaved changes. Choose <span className="font-bold">Save Changes</span> to apply them, or{' '}
          <span className="font-bold">Reset</span> to discard.
        </div>
      )}

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <form id="settings-form" onSubmit={handleSave} className="min-w-0 space-y-5" noValidate>
          {submitError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
              {submitError}
            </div>
          )}

          {/* ------------------------- Restaurant Profile ------------------------- */}
          <SectionCard
            title="Restaurant Profile"
            subtitle="Shown on the sidebar, invoices, PDFs and printed bills."
            icon={Store}
          >
            <div className="space-y-5">
              {/* Logo */}
              <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-4 sm:flex-row sm:items-center">
                <LogoMark logoUrl={form.logoUrl} name={form.restaurantName} />
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900">Restaurant logo</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
                    PNG, JPG, JPEG or WEBP up to 5 MB. Leave empty to use a monogram of your restaurant name.
                  </p>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
                      className="hidden"
                      onChange={handleLogoSelect}
                    />
                    <button
                      type="button"
                      className="btn-secondary btn-sm"
                      onClick={() => fileInputRef.current?.click()}
                      disabled={uploading || saving}
                    >
                      {uploading ? (
                        <>
                          <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />{' '}
                          Uploading…
                        </>
                      ) : (
                        <>
                          <Upload className="h-3.5 w-3.5" /> {form.logoUrl ? 'Replace Logo' : 'Upload Logo'}
                        </>
                      )}
                    </button>
                    <button
                      type="button"
                      className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50 hover:text-rose-700"
                      onClick={handleRemoveLogo}
                      disabled={!form.logoUrl || uploading || saving}
                    >
                      <Trash2 className="h-3.5 w-3.5" /> Remove
                    </button>
                  </div>
                  {logoError && <p className="error-text">{logoError}</p>}
                  {logoPendingRemoval && !logoError && (
                    <p className="mt-1.5 text-xs font-medium text-amber-700">
                      Logo will be removed from invoices once you save your changes.
                    </p>
                  )}
                </div>
              </div>

              <div className="grid gap-4 sm:grid-cols-2">
                <div className="sm:col-span-2">
                  <label className="label" htmlFor="set-name">
                    Restaurant name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="set-name"
                    className={`input ${errors.restaurantName ? 'input-error' : ''}`}
                    value={form.restaurantName}
                    onChange={set('restaurantName')}
                    maxLength={120}
                    placeholder="e.g. RestroFlow Kitchen & Bar"
                  />
                  {errors.restaurantName && <p className="error-text">{errors.restaurantName}</p>}
                </div>

                <div>
                  <label className="label" htmlFor="set-phone">
                    Phone number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="set-phone"
                    className={`input ${errors.phone ? 'input-error' : ''}`}
                    value={form.phone}
                    onChange={set('phone')}
                    maxLength={30}
                    placeholder="+91 80 4567 8900"
                  />
                  {errors.phone && <p className="error-text">{errors.phone}</p>}
                </div>

                <div>
                  <label className="label" htmlFor="set-email">
                    Email address <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="set-email"
                    type="email"
                    className={`input ${errors.email ? 'input-error' : ''}`}
                    value={form.email}
                    onChange={set('email')}
                    maxLength={160}
                    placeholder="hello@restroflow.com"
                  />
                  {errors.email && <p className="error-text">{errors.email}</p>}
                </div>

                <div>
                  <label className="label" htmlFor="set-website">
                    Website <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="set-website"
                    className={`input ${errors.website ? 'input-error' : ''}`}
                    value={form.website}
                    onChange={set('website')}
                    maxLength={160}
                    placeholder="www.restroflow.com"
                  />
                  {errors.website && <p className="error-text">{errors.website}</p>}
                </div>

                <div>
                  <label className="label" htmlFor="set-gstin">
                    GSTIN <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <input
                    id="set-gstin"
                    className={`input ${errors.gstNumber ? 'input-error' : ''}`}
                    value={form.gstNumber}
                    onChange={set('gstNumber')}
                    maxLength={30}
                    placeholder="e.g. 29ABCDE1234F1Z5"
                  />
                  {errors.gstNumber ? (
                    <p className="error-text">{errors.gstNumber}</p>
                  ) : (
                    <p className="hint">Printed on every tax invoice. Shown in uppercase.</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="label" htmlFor="set-address">
                    Restaurant address <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    id="set-address"
                    className={`input min-h-[76px] resize-y ${errors.address ? 'input-error' : ''}`}
                    value={form.address}
                    onChange={set('address')}
                    maxLength={255}
                    placeholder="Street, area, city, state, PIN code"
                    rows={2}
                  />
                  {errors.address && <p className="error-text">{errors.address}</p>}
                </div>
              </div>
            </div>
          </SectionCard>

          {/* ------------------------- Billing & Tax ------------------------- */}
          <SectionCard
            title="Billing & Tax"
            subtitle="Applied to every new bill, invoice PDF and dashboard metric."
            icon={ReceiptText}
          >
            <div className="space-y-5">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="label" htmlFor="set-gst">
                    GST percentage <span className="text-rose-500">*</span>
                  </label>
                  <div className="relative">
                    <input
                      id="set-gst"
                      type="number"
                      inputMode="decimal"
                      min="0"
                      max="50"
                      step="0.01"
                      className={`input pr-9 ${errors.gstPercentage ? 'input-error' : ''}`}
                      value={form.gstPercentage}
                      onChange={set('gstPercentage')}
                      placeholder="5"
                    />
                    <span className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-sm font-semibold text-slate-400">
                      %
                    </span>
                  </div>
                  {errors.gstPercentage ? (
                    <p className="error-text">{errors.gstPercentage}</p>
                  ) : (
                    <p className="hint">Between 0% and 50%. Use 0 for tax-free billing.</p>
                  )}
                </div>

                <div>
                  <label className="label" htmlFor="set-currency">
                    Currency <span className="text-rose-500">*</span>
                  </label>
                  <select
                    id="set-currency"
                    className={`input ${errors.currency ? 'input-error' : ''}`}
                    value={form.currency}
                    onChange={set('currency')}
                  >
                    {CURRENCIES.map((c) => (
                      <option key={c.code} value={c.code}>
                        {c.label}
                      </option>
                    ))}
                    {!CURRENCIES.some((c) => c.code === form.currency) && (
                      <option value={form.currency}>{form.currency}</option>
                    )}
                  </select>
                  {errors.currency ? (
                    <p className="error-text">{errors.currency}</p>
                  ) : (
                    <p className="hint">Updates every amount, invoice and chart in the app after saving.</p>
                  )}
                </div>

                <div>
                  <label className="label" htmlFor="set-prefix">
                    Invoice prefix <span className="text-rose-500">*</span>
                  </label>
                  <input
                    id="set-prefix"
                    className={`input font-mono uppercase ${errors.invoicePrefix ? 'input-error' : ''}`}
                    value={form.invoicePrefix}
                    onChange={set('invoicePrefix')}
                    maxLength={20}
                    placeholder="RF-INV"
                  />
                  {errors.invoicePrefix ? (
                    <p className="error-text">{errors.invoicePrefix}</p>
                  ) : (
                    <p className="hint">
                      Next invoice number:{' '}
                      <span className="font-mono font-semibold text-slate-700">{prefixPreview}-{dateStamp}-0001</span>
                    </p>
                  )}
                </div>

                <div>
                  <label className="label" htmlFor="set-footer">
                    Invoice footer note <span className="font-normal text-slate-400">(optional)</span>
                  </label>
                  <textarea
                    id="set-footer"
                    className={`input min-h-[76px] resize-y ${errors.footerNote ? 'input-error' : ''}`}
                    value={form.footerNote}
                    onChange={set('footerNote')}
                    maxLength={300}
                    placeholder="Thank you for dining with us. Visit again soon!"
                    rows={2}
                  />
                  {errors.footerNote ? (
                    <p className="error-text">{errors.footerNote}</p>
                  ) : (
                    <p className="hint">Printed at the bottom of invoices and PDFs · {form.footerNote.length}/300</p>
                  )}
                </div>
              </div>

              <div className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/70 px-3.5 py-3 text-xs leading-relaxed text-sky-800">
                <Info className="mt-0.5 h-4 w-4 shrink-0" />
                <p>
                  <span className="font-semibold">Single GST, no double tax.</span> Tax is calculated once on the
                  discounted taxable amount: (subtotal − discount) × GST%. Orders and invoices that already exist keep
                  the rate they were created with.
                </p>
              </div>
            </div>
          </SectionCard>
        </form>

        {/* ------------------------- Live preview ------------------------- */}
        <aside className="h-fit xl:sticky xl:top-24">
          <div className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-slate-100 px-5 py-4">
              <div className="flex items-center gap-2.5">
                <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  <Eye className="h-[18px] w-[18px]" />
                </span>
                <div>
                  <h2 className="font-display text-[15px] font-bold text-slate-900">Live Invoice Preview</h2>
                  <p className="text-xs text-slate-500">Updates as you type</p>
                </div>
              </div>
              <span className="rounded-full bg-emerald-50 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-emerald-700">
                Live
              </span>
            </div>

            <div className="p-4">
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
                {/* Invoice header */}
                <div className="relative overflow-hidden bg-gradient-to-br from-navy-950 via-navy-900 to-brand-800 px-4 py-4 text-white">
                  <div className="pointer-events-none absolute -right-8 -top-10 h-28 w-28 rounded-full bg-emerald-400/20 blur-2xl" />
                  <div className="relative flex items-start gap-3">
                    <LogoMark
                      logoUrl={form.logoUrl}
                      name={form.restaurantName}
                      className="h-11 w-11 rounded-xl"
                      textClass="text-sm"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="truncate font-display text-sm font-extrabold tracking-tight">
                        {form.restaurantName.trim() || 'Your Restaurant'}
                      </p>
                      <p className="mt-0.5 line-clamp-2 text-[10px] leading-snug text-slate-300">
                        {form.address.trim() || 'Restaurant address'}
                      </p>
                      <p className="mt-1 truncate text-[10px] text-slate-300">
                        {form.phone.trim() || 'Phone'}
                        {form.gstNumber.trim() ? ` · GSTIN ${form.gstNumber.trim().toUpperCase()}` : ''}
                      </p>
                    </div>
                  </div>
                  <div className="relative mt-3 flex items-end justify-between gap-2 border-t border-white/10 pt-2.5">
                    <span className="text-[10px] font-bold uppercase tracking-[0.14em] text-emerald-300">
                      Tax Invoice
                    </span>
                    <span className="truncate font-mono text-[10px] font-semibold text-slate-200" title={previewInvoiceNo}>
                      {previewInvoiceNo}
                    </span>
                  </div>
                </div>

                {/* Invoice body */}
                <div className="space-y-2.5 px-4 py-3.5 text-[11px]">
                  <div className="flex items-center justify-between gap-2 text-slate-500">
                    <span>
                      Billed to <span className="font-semibold text-slate-800">Sample Customer</span>
                    </span>
                    <span className="whitespace-nowrap">{formatDate(new Date())}</span>
                  </div>
                  <div className="rounded-lg bg-slate-50 px-2.5 py-2">
                    <div className="flex items-center justify-between gap-2">
                      <span className="font-medium text-slate-700">Sample Order Item × 1</span>
                      <span className="font-semibold tabular-nums text-slate-900">{money(sampleSubtotal)}</span>
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-slate-500">
                      <span>Subtotal</span>
                      <span className="tabular-nums text-slate-700">{money(sampleSubtotal)}</span>
                    </div>
                    <div className="flex justify-between text-slate-500">
                      <span>GST ({gstLabel}%)</span>
                      <span className="tabular-nums text-slate-700">{money(sampleTax)}</span>
                    </div>
                    <div className="flex items-center justify-between border-t border-dashed border-slate-200 pt-2">
                      <span className="text-xs font-bold text-slate-900">Total</span>
                      <span className="font-display text-base font-extrabold tabular-nums text-slate-900">
                        {money(sampleTotal)}
                      </span>
                    </div>
                  </div>
                  <p className="border-t border-slate-100 pt-2 text-center text-[10px] italic leading-snug text-slate-400">
                    {form.footerNote.trim() || 'Thank you for dining with us!'}
                  </p>
                </div>
              </div>

              <p className="mt-3 flex items-start gap-2 text-[11px] leading-relaxed text-slate-500">
                <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-slate-400" />
                Preview uses a sample {money(sampleSubtotal)} bill. Logo, currency, GST, prefix and footer are applied to
                real invoices and PDFs once you save.
              </p>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}
