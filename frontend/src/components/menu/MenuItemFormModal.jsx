import { useRef, useState } from 'react';
import { ImagePlus, Trash2, Upload, UtensilsCrossed } from 'lucide-react';
import Modal from '../ui/Modal';
import api, { getErrorMessage, resolveAssetUrl } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { Toggle } from '../ui/Primitives';
import { formatCurrency } from '../../utils/format';

const EMPTY = {
  name: '',
  description: '',
  price: '',
  categoryId: '',
  imageUrl: '',
  vegetarian: true,
  available: true,
  prepTimeMinutes: 10,
};

export default function MenuItemFormModal({ open, onClose, item, categories, onSaved }) {
  const toast = useToast();
  const fileRef = useRef(null);
  const editing = Boolean(item?.id);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [initializedFor, setInitializedFor] = useState(null);

  const key = open ? item?.id || 'new' : null;
  if (key !== initializedFor) {
    setInitializedFor(key);
    setForm(
      item
        ? {
            name: item.name || '',
            description: item.description || '',
            price: item.price !== undefined && item.price !== null ? String(item.price) : '',
            categoryId: item.categoryId ? String(item.categoryId) : '',
            imageUrl: item.imageUrl || '',
            vegetarian: Boolean(item.vegetarian),
            available: Boolean(item.available),
            prepTimeMinutes: item.prepTimeMinutes || 10,
          }
        : { ...EMPTY, categoryId: categories?.[0]?.id ? String(categories[0].id) : '' }
    );
    setErrors({});
    setSubmitError('');
    setSaving(false);
    setUploading(false);
  }

  const set = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      toast.error('Please choose an image file (PNG, JPG, WEBP or GIF).');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      toast.error('Image is too large. Maximum allowed size is 5 MB.');
      return;
    }
    setUploading(true);
    try {
      const body = new FormData();
      body.append('file', file);
      const { data } = await api.post('/menu-items/upload-image', body, {
        headers: { 'Content-Type': 'multipart/form-data' },
      });
      set('imageUrl', data.url);
      toast.success('Dish image uploaded.');
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to upload the image.'));
    } finally {
      setUploading(false);
    }
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Item name is required';
    else if (form.name.trim().length > 120) next.name = 'Name cannot exceed 120 characters';
    const price = Number(form.price);
    if (form.price === '' || !Number.isFinite(price)) next.price = 'Price is required';
    else if (price <= 0) next.price = 'Price must be greater than zero';
    if (!form.categoryId) next.categoryId = 'Please choose a category';
    const prep = Number(form.prepTimeMinutes);
    if (!Number.isInteger(prep) || prep < 1) next.prepTimeMinutes = 'Prep time must be at least 1 minute';
    else if (prep > 240) next.prepTimeMinutes = 'Prep time cannot exceed 240 minutes';
    if (form.description.length > 500) next.description = 'Description cannot exceed 500 characters';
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
        description: form.description.trim() || null,
        price: Number(Number(form.price).toFixed(2)),
        categoryId: Number(form.categoryId),
        imageUrl: form.imageUrl.trim() || null,
        vegetarian: Boolean(form.vegetarian),
        available: Boolean(form.available),
        prepTimeMinutes: Number(form.prepTimeMinutes),
      };
      const { data } = editing
        ? await api.put(`/menu-items/${item.id}`, payload)
        : await api.post('/menu-items', payload);
      toast.success(editing ? `${data.name} was updated.` : `${data.name} was added to the menu.`);
      onSaved?.(data);
      onClose?.();
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to save the menu item.'));
    } finally {
      setSaving(false);
    }
  };

  const preview = resolveAssetUrl(form.imageUrl);

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={editing ? 'Edit Menu Item' : 'Add Menu Item'}
      description={editing ? 'Update pricing, availability and presentation for this dish.' : 'Create a new dish and optionally link a recipe for automatic stock deduction.'}
      icon={UtensilsCrossed}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="menu-item-form" className="btn-primary" disabled={saving || uploading}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Menu Item'}
          </button>
        </>
      }
    >
      <form id="menu-item-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {submitError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">{submitError}</div>
        )}

        {/* Image */}
        <div className="flex flex-col gap-4 rounded-2xl border border-slate-200 bg-slate-50/60 p-3.5 sm:flex-row">
          <div className="relative h-28 w-full shrink-0 overflow-hidden rounded-xl bg-slate-200 sm:w-44">
            {preview ? (
              <img src={preview} alt="Dish preview" className="h-full w-full object-cover" />
            ) : (
              <div className="flex h-full w-full flex-col items-center justify-center text-slate-400">
                <ImagePlus className="h-6 w-6" />
                <span className="mt-1 text-[11px] font-medium">No image</span>
              </div>
            )}
            {uploading && (
              <div className="absolute inset-0 flex items-center justify-center bg-navy-950/50 text-white">
                <span className="h-5 w-5 animate-spin rounded-full border-2 border-white/40 border-t-white" />
              </div>
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-semibold text-slate-800">Dish photo</p>
            <p className="mt-0.5 text-xs leading-relaxed text-slate-500">
              Upload a JPG, PNG, WEBP or GIF up to 5 MB. A landscape photo (4:3) looks best on menu cards.
            </p>
            <div className="mt-2.5 flex flex-wrap gap-2">
              <button type="button" className="btn-secondary btn-sm" onClick={() => fileRef.current?.click()} disabled={uploading}>
                <Upload className="h-3.5 w-3.5" /> {form.imageUrl ? 'Replace Image' : 'Upload Image'}
              </button>
              {form.imageUrl && (
                <button type="button" className="btn-ghost btn-sm text-rose-600 hover:bg-rose-50" onClick={() => set('imageUrl', '')} disabled={uploading}>
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              )}
            </div>
            <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="hidden" onChange={handleFile} />
          </div>
        </div>

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="label" htmlFor="mi-name">
              Item name <span className="text-rose-500">*</span>
            </label>
            <input
              id="mi-name"
              className={`input ${errors.name ? 'input-error' : ''}`}
              value={form.name}
              onChange={(e) => set('name', e.target.value)}
              maxLength={120}
              placeholder="e.g. Paneer Tikka"
              autoFocus
            />
            {errors.name && <p className="error-text">{errors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="mi-category">
              Category <span className="text-rose-500">*</span>
            </label>
            <select
              id="mi-category"
              className={`input ${errors.categoryId ? 'input-error' : ''}`}
              value={form.categoryId}
              onChange={(e) => set('categoryId', e.target.value)}
            >
              <option value="">Select category</option>
              {(categories || []).map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
            {errors.categoryId && <p className="error-text">{errors.categoryId}</p>}
          </div>
          <div>
            <label className="label" htmlFor="mi-price">
              Selling price <span className="text-rose-500">*</span>
            </label>
            <input
              id="mi-price"
              type="number"
              min="0.01"
              step="0.01"
              inputMode="decimal"
              className={`input ${errors.price ? 'input-error' : ''}`}
              value={form.price}
              onChange={(e) => set('price', e.target.value)}
              placeholder="0.00"
            />
            {errors.price ? (
              <p className="error-text">{errors.price}</p>
            ) : (
              form.price !== '' && Number(form.price) > 0 && <p className="hint">Menu price: {formatCurrency(Number(form.price))} (tax added at billing)</p>
            )}
          </div>
          <div className="sm:col-span-2">
            <label className="label" htmlFor="mi-desc">
              Description <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="mi-desc"
              className={`input min-h-[74px] resize-y ${errors.description ? 'input-error' : ''}`}
              value={form.description}
              onChange={(e) => set('description', e.target.value)}
              maxLength={500}
              placeholder="Short, appetising description shown on the POS and menu cards"
            />
            {errors.description && <p className="error-text">{errors.description}</p>}
          </div>
          <div>
            <label className="label" htmlFor="mi-prep">
              Prep time (minutes) <span className="text-rose-500">*</span>
            </label>
            <input
              id="mi-prep"
              type="number"
              min="1"
              max="240"
              className={`input ${errors.prepTimeMinutes ? 'input-error' : ''}`}
              value={form.prepTimeMinutes}
              onChange={(e) => set('prepTimeMinutes', e.target.value)}
            />
            {errors.prepTimeMinutes && <p className="error-text">{errors.prepTimeMinutes}</p>}
          </div>
          <div className="flex items-end">
            <div className="flex w-full flex-wrap items-center gap-x-6 gap-y-3 rounded-xl border border-slate-200 bg-slate-50/60 px-3.5 py-3">
              <Toggle checked={form.vegetarian} onChange={(v) => set('vegetarian', v)} label="Vegetarian" />
              <Toggle checked={form.available} onChange={(v) => set('available', v)} label="Available" />
            </div>
          </div>
        </div>
        <p className="text-xs text-slate-500">
          Unchecking <span className="font-semibold text-slate-700">Available</span> hides the dish from new orders while keeping it on the
          menu and in historical reports.
        </p>
      </form>
    </Modal>
  );
}
