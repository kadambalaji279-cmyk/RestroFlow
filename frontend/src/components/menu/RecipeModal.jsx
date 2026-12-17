import { useCallback, useEffect, useState } from 'react';
import { ChefHat, Info, Plus, Trash2 } from 'lucide-react';
import Modal from '../ui/Modal';
import api, { getErrorMessage } from '../../api/client';
import { useToast } from '../../context/ToastContext';
import { formatQty } from '../../utils/format';

export default function RecipeModal({ open, onClose, item, onSaved }) {
  const toast = useToast();
  const [loading, setLoading] = useState(false);
  const [loadError, setLoadError] = useState('');
  const [ingredients, setIngredients] = useState([]);
  const [rows, setRows] = useState([]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [submitError, setSubmitError] = useState('');
  const [rowErrors, setRowErrors] = useState([]);

  const load = useCallback(async () => {
    if (!item?.id) return;
    setLoading(true);
    setLoadError('');
    setSubmitError('');
    setRowErrors([]);
    try {
      const [recipeRes, ingRes] = await Promise.all([
        api.get(`/menu-items/${item.id}/recipe`),
        api.get('/inventory/ingredients'),
      ]);
      const recipe = recipeRes.data;
      setIngredients(ingRes.data || []);
      setRows(
        (recipe.ingredients || []).map((ing) => ({
          ingredientId: String(ing.ingredientId),
          quantity: String(ing.quantity),
        }))
      );
      setNotes(recipe.notes || '');
    } catch (err) {
      setLoadError(getErrorMessage(err, 'Unable to load the recipe.'));
    } finally {
      setLoading(false);
    }
  }, [item?.id]);

  useEffect(() => {
    if (open && item?.id) load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, item?.id]);

  const usedIds = new Set(rows.map((r) => String(r.ingredientId)).filter(Boolean));

  const addRow = () => setRows((prev) => [...prev, { ingredientId: '', quantity: '' }]);
  const removeRow = (index) => setRows((prev) => prev.filter((_, i) => i !== index));
  const updateRow = (index, field, value) => {
    setRows((prev) => prev.map((r, i) => (i === index ? { ...r, [field]: value } : r)));
    setRowErrors((prev) => prev.map((err, i) => (i === index ? { ...err, [field]: undefined, general: undefined } : err)));
  };

  const handleSave = async () => {
    if (saving) return;
    const errs = rows.map((r) => {
      const e = {};
      if (!r.ingredientId) e.ingredientId = 'Select an ingredient';
      const qty = Number(r.quantity);
      if (r.quantity === '' || !Number.isFinite(qty) || qty <= 0) e.quantity = 'Enter a quantity above 0';
      return e;
    });
    const seen = new Set();
    rows.forEach((r, i) => {
      if (r.ingredientId) {
        if (seen.has(String(r.ingredientId))) errs[i].ingredientId = 'Duplicate ingredient';
        seen.add(String(r.ingredientId));
      }
    });
    setRowErrors(errs);
    if (errs.some((e) => Object.keys(e).length > 0)) return;

    setSaving(true);
    setSubmitError('');
    try {
      const payload = {
        notes: notes.trim() || null,
        ingredients: rows.map((r) => ({ ingredientId: Number(r.ingredientId), quantity: Number(r.quantity) })),
      };
      const { data } = await api.put(`/menu-items/${item.id}/recipe`, payload);
      toast.success(
        data.ingredients.length > 0
          ? `Recipe for ${item.name} saved — ${data.ingredients.length} ingredient${data.ingredients.length === 1 ? '' : 's'} linked.`
          : `Recipe cleared for ${item.name}. Stock will no longer be deducted for this dish.`
      );
      onSaved?.(data);
      onClose?.();
    } catch (err) {
      setSubmitError(getErrorMessage(err, 'Unable to save the recipe.'));
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={`Recipe · ${item?.name || ''}`}
      description="Map the ingredients used per single portion. Stock is deducted automatically on every confirmed order."
      icon={ChefHat}
      iconTone="bg-emerald-50 text-emerald-600"
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="button" className="btn-primary" onClick={handleSave} disabled={saving || loading || Boolean(loadError)}>
            {saving ? 'Saving…' : 'Save Recipe'}
          </button>
        </>
      }
    >
      {loading ? (
        <div className="flex items-center justify-center py-14 text-slate-400">
          <span className="h-6 w-6 animate-spin rounded-full border-2 border-slate-300 border-t-brand-600" />
        </div>
      ) : loadError ? (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3.5 text-sm font-medium text-rose-700">
          {loadError}
          <button type="button" className="btn-secondary btn-sm ml-3" onClick={load}>
            Retry
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="flex items-start gap-2.5 rounded-xl border border-sky-100 bg-sky-50/70 px-3.5 py-3 text-xs leading-relaxed text-sky-800">
            <Info className="mt-0.5 h-4 w-4 shrink-0" />
            <p>
              When an order containing <span className="font-semibold">{item?.name}</span> is confirmed, each ingredient below is deducted as{' '}
              <span className="font-semibold">quantity × ordered portions</span>. Orders are rejected if stock is insufficient. Changes apply
              to future orders only.
            </p>
          </div>

          {submitError && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">{submitError}</div>
          )}

          {rows.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-slate-50/60 px-5 py-8 text-center">
              <p className="text-sm font-semibold text-slate-700">No recipe linked yet</p>
              <p className="mx-auto mt-1 max-w-sm text-xs leading-relaxed text-slate-500">
                Without a recipe, confirming orders for this dish will not deduct any inventory. Add ingredients below to enable automatic
                stock tracking.
              </p>
              <button type="button" className="btn-secondary btn-sm mt-4" onClick={addRow}>
                <Plus className="h-3.5 w-3.5" /> Add First Ingredient
              </button>
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="hidden grid-cols-[1fr_160px_36px] gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-slate-400 sm:grid">
                <span>Ingredient</span>
                <span>Quantity per portion</span>
                <span />
              </div>
              {rows.map((row, index) => {
                const selected = ingredients.find((ing) => String(ing.id) === String(row.ingredientId));
                const err = rowErrors[index] || {};
                return (
                  <div key={index} className="rounded-xl border border-slate-200 bg-white p-2.5 sm:border-0 sm:bg-transparent sm:p-0">
                    <div className="grid gap-2 sm:grid-cols-[1fr_160px_36px] sm:items-start">
                      <div>
                        <select
                          className={`input input-sm w-full ${err.ingredientId ? 'input-error' : ''}`}
                          value={row.ingredientId}
                          onChange={(e) => updateRow(index, 'ingredientId', e.target.value)}
                          aria-label={`Ingredient for row ${index + 1}`}
                        >
                          <option value="">Select ingredient…</option>
                          {ingredients
                            .filter((ing) => String(ing.id) === String(row.ingredientId) || !usedIds.has(String(ing.id)))
                            .map((ing) => (
                              <option key={ing.id} value={ing.id}>
                                {ing.name} ({ing.unit}) · {formatQty(ing.quantity)} in stock
                              </option>
                            ))}
                        </select>
                        {err.ingredientId && <p className="error-text">{err.ingredientId}</p>}
                      </div>
                      <div>
                        <div className="relative">
                          <input
                            type="number"
                            min="0.001"
                            step="0.001"
                            inputMode="decimal"
                            className={`input input-sm w-full pr-12 ${err.quantity ? 'input-error' : ''}`}
                            value={row.quantity}
                            onChange={(e) => updateRow(index, 'quantity', e.target.value)}
                            placeholder="0.000"
                            aria-label={`Quantity for row ${index + 1}`}
                          />
                          <span className="pointer-events-none absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-400">
                            {selected?.unit || 'unit'}
                          </span>
                        </div>
                        {err.quantity && <p className="error-text">{err.quantity}</p>}
                      </div>
                      <button
                        type="button"
                        onClick={() => removeRow(index)}
                        className="btn-icon h-9 w-9 justify-self-end hover:bg-rose-50 hover:text-rose-600 sm:justify-self-auto"
                        aria-label={`Remove ingredient row ${index + 1}`}
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
              <button type="button" className="btn-secondary btn-sm" onClick={addRow} disabled={usedIds.size >= ingredients.length}>
                <Plus className="h-3.5 w-3.5" /> Add Ingredient
              </button>
            </div>
          )}

          <div>
            <label className="label" htmlFor="recipe-notes">
              Preparation notes <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <textarea
              id="recipe-notes"
              className="input min-h-[70px] resize-y"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              maxLength={300}
              placeholder="e.g. Marinate paneer for 30 minutes, grill on high heat"
            />
          </div>
        </div>
      )}
    </Modal>
  );
}
