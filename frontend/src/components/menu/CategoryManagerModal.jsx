import { useState } from 'react';
import { ArrowLeft, Pencil, Plus, Tags, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal';
import { Toggle } from '../ui/Primitives';
import api, { getErrorMessage } from '../../api/client';
import { useConfirm } from '../../context/ConfirmContext';
import { useToast } from '../../context/ToastContext';

const SWATCHES = ['#F97316', '#4F46E5', '#EF4444', '#0EA5E9', '#EC4899', '#10B981', '#F59E0B', '#8B5CF6', '#14B8A6', '#64748B'];

const EMPTY = { name: '', description: '', icon: '', color: '#4F46E5', sortOrder: 1, active: true };

export default function CategoryManagerModal({ open, onClose, categories, onChanged }) {
  const toast = useToast();
  const confirm = useConfirm();
  const [mode, setMode] = useState('list'); // 'list' | 'form'
  const [editing, setEditing] = useState(null);
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [initializedFor, setInitializedFor] = useState(false);

  if (open !== initializedFor) {
    setInitializedFor(open);
    if (open) {
      setMode('list');
      setEditing(null);
      setSubmitError('');
      setErrors({});
    }
  }

  const openCreate = () => {
    setEditing(null);
    setForm({ ...EMPTY, sortOrder: (categories?.length || 0) + 1 });
    setErrors({});
    setSubmitError('');
    setMode('form');
  };

  const openEdit = (cat) => {
    setEditing(cat);
    setForm({
      name: cat.name || '',
      description: cat.description || '',
      icon: cat.icon || '',
      color: /^#[0-9a-fA-F]{6}$/.test(cat.color || '') ? cat.color : '#4F46E5',
      sortOrder: cat.sortOrder ?? 1,
      active: cat.active !== false,
    });
    setErrors({});
    setSubmitError('');
    setMode('form');
  };

  const set = (field, value) => {
    setForm((prev) => ({ ...prev, [field]: value }));
    if (errors[field]) setErrors((prev) => ({ ...prev, [field]: undefined }));
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSubmitError('');
    const next = {};
    if (!form.name.trim()) next.name = 'Category name is required';
    else if (form.name.trim().length > 80) next.name = 'Name cannot exceed 80 characters';
    const order = Number(form.sortOrder);
    if (!Number.isInteger(order) || order < 0) next.sortOrder = 'Sort order must be 0 or greater';
    setErrors(next);
    if (Object.keys(next).length > 0 || saving) return;
    setSaving(true);
    try {
      const payload = {
        name: form.name.trim(),
        description: form.description.trim() || null,
        icon: form.icon.trim() || null,
        color: form.color || null,
        sortOrder: order,
        active: Boolean(form.active),
      };
      const { data } = editing ? await api.put(`/categories/${editing.id}`, payload) : await api.post('/categories', payload);
      toast.success(editing ? `Category “${data.name}” updated.` : `Category “${data.name}” created.`);
      setMode('list');
      setEditing(null);
      await onChanged?.();
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to save the category.'));
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (cat) => {
    const ok = await confirm({
      title: `Delete “${cat.name}”?`,
      message:
        cat.itemCount > 0
          ? `This category still has ${cat.itemCount} menu item${cat.itemCount === 1 ? '' : 's'}. Move or delete those items first — the server will block deletion.`
          : 'This category is empty and will be permanently removed.',
      confirmLabel: 'Delete Category',
      tone: 'danger',
    });
    if (!ok) return;
    setDeletingId(cat.id);
    try {
      await api.delete(`/categories/${cat.id}`);
      toast.success(`Category “${cat.name}” deleted.`);
      await onChanged?.();
    } catch (err) {
      toast.error(getErrorMessage(err, 'Unable to delete the category.'));
    } finally {
      setDeletingId(null);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={mode === 'form' ? (editing ? 'Edit Category' : 'New Category') : 'Menu Categories'}
      description={
        mode === 'form'
          ? 'Categories group dishes on the POS and drive category sales reports.'
          : 'Organise your menu into sections. Categories with items cannot be deleted.'
      }
      icon={Tags}
      size="lg"
      footer={
        mode === 'form' ? (
          <>
            <button type="button" className="btn-secondary" onClick={() => setMode('list')} disabled={saving}>
              <ArrowLeft className="h-4 w-4" /> Back to List
            </button>
            <button type="submit" form="category-form" className="btn-primary" disabled={saving}>
              {saving ? 'Saving…' : editing ? 'Save Changes' : 'Create Category'}
            </button>
          </>
        ) : (
          <>
            <button type="button" className="btn-secondary" onClick={onClose}>
              Close
            </button>
            <button type="button" className="btn-primary" onClick={openCreate}>
              <Plus className="h-4 w-4" /> New Category
            </button>
          </>
        )
      }
    >
      {mode === 'list' ? (
        (categories || []).length === 0 ? (
          <div className="py-10 text-center text-sm text-slate-500">No categories yet. Create your first one to start adding dishes.</div>
        ) : (
          <ul className="space-y-2.5">
            {(categories || []).map((cat) => (
              <li key={cat.id} className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-4 py-3">
                <span
                  className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-lg font-bold"
                  style={{ backgroundColor: `${cat.color || '#4F46E5'}1A`, color: cat.color || '#4F46E5' }}
                >
                  {cat.icon || cat.name?.slice(0, 1)?.toUpperCase()}
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="truncate text-sm font-bold text-slate-900">{cat.name}</p>
                    {!cat.active && <span className="badge bg-slate-100 text-slate-500">Inactive</span>}
                    <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] font-bold text-slate-500">
                      {cat.itemCount} item{cat.itemCount === 1 ? '' : 's'}
                    </span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-500">{cat.description || 'No description'}</p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <button type="button" className="btn-icon h-8 w-8" onClick={() => openEdit(cat)} aria-label={`Edit ${cat.name}`} title="Edit">
                    <Pencil className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    className="btn-icon h-8 w-8 hover:bg-rose-50 hover:text-rose-600"
                    onClick={() => handleDelete(cat)}
                    disabled={deletingId === cat.id}
                    aria-label={`Delete ${cat.name}`}
                    title="Delete"
                  >
                    {deletingId === cat.id ? (
                      <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-slate-300 border-t-rose-600" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>
              </li>
            ))}
          </ul>
        )
      ) : (
        <form id="category-form" onSubmit={handleSave} className="space-y-4" noValidate>
          {submitError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">{submitError}</div>
          )}
          <div className="grid gap-4 sm:grid-cols-2">
            <div>
              <label className="label" htmlFor="cat-name">
                Category name <span className="text-rose-500">*</span>
              </label>
              <input
                id="cat-name"
                className={`input ${errors.name ? 'input-error' : ''}`}
                value={form.name}
                onChange={(e) => set('name', e.target.value)}
                maxLength={80}
                placeholder="e.g. Desserts"
                autoFocus
              />
              {errors.name && <p className="error-text">{errors.name}</p>}
            </div>
            <div>
              <label className="label" htmlFor="cat-icon">
                Icon <span className="font-normal text-slate-400">(emoji or 1–2 letters)</span>
              </label>
              <input
                id="cat-icon"
                className="input"
                value={form.icon}
                onChange={(e) => set('icon', e.target.value)}
                maxLength={20}
                placeholder="🍰"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="label" htmlFor="cat-desc">
                Description <span className="font-normal text-slate-400">(optional)</span>
              </label>
              <textarea
                id="cat-desc"
                className="input min-h-[70px] resize-y"
                value={form.description}
                onChange={(e) => set('description', e.target.value)}
                maxLength={255}
                placeholder="Shown as helper text in category management"
              />
            </div>
            <div>
              <label className="label">Accent colour</label>
              <div className="flex flex-wrap items-center gap-1.5">
                {SWATCHES.map((swatch) => (
                  <button
                    key={swatch}
                    type="button"
                    onClick={() => set('color', swatch)}
                    className={`h-7 w-7 rounded-lg transition-transform hover:scale-110 ${
                      form.color?.toLowerCase() === swatch.toLowerCase() ? 'ring-2 ring-slate-900 ring-offset-2' : ''
                    }`}
                    style={{ background: swatch }}
                    aria-label={`Choose colour ${swatch}`}
                  />
                ))}
                <label className="relative ml-1 inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-semibold text-slate-600 hover:bg-slate-50">
                  <span className="h-4 w-4 rounded" style={{ background: form.color }} />
                  {form.color}
                  <input type="color" value={form.color} onChange={(e) => set('color', e.target.value.toUpperCase())} className="absolute inset-0 cursor-pointer opacity-0" aria-label="Custom colour" />
                </label>
              </div>
            </div>
            <div className="grid grid-cols-2 items-end gap-4">
              <div>
                <label className="label" htmlFor="cat-order">
                  Sort order
                </label>
                <input
                  id="cat-order"
                  type="number"
                  min="0"
                  className={`input ${errors.sortOrder ? 'input-error' : ''}`}
                  value={form.sortOrder}
                  onChange={(e) => set('sortOrder', e.target.value)}
                />
                {errors.sortOrder && <p className="error-text">{errors.sortOrder}</p>}
              </div>
              <div className="pb-1">
                <Toggle checked={form.active} onChange={(v) => set('active', v)} label="Active" description="Visible on POS" />
              </div>
            </div>
          </div>
        </form>
      )}
    </Modal>
  );
}
