import { useEffect, useState } from 'react';
import { UserPlus, UserCog } from 'lucide-react';
import Modal from './ui/Modal';
import api, { getErrorMessage } from '../api/client';
import { useToast } from '../context/ToastContext';

const EMPTY = { name: '', phone: '', email: '', address: '', notes: '' };

export default function CustomerFormModal({ open, onClose, customer, onSaved }) {
  const toast = useToast();
  const [form, setForm] = useState(EMPTY);
  const [errors, setErrors] = useState({});
  const [submitError, setSubmitError] = useState('');
  const [saving, setSaving] = useState(false);
  const editing = Boolean(customer?.id);

  useEffect(() => {
    if (open) {
      setForm(
        customer
          ? {
              name: customer.name || '',
              phone: customer.phone || '',
              email: customer.email || '',
              address: customer.address || '',
              notes: customer.notes || '',
            }
          : EMPTY
      );
      setErrors({});
      setSubmitError('');
      setSaving(false);
    }
  }, [open, customer]);

  const set = (key) => (e) => {
    setForm((prev) => ({ ...prev, [key]: e.target.value }));
    if (errors[key]) setErrors((prev) => ({ ...prev, [key]: undefined }));
  };

  const validate = () => {
    const next = {};
    if (!form.name.trim()) next.name = 'Customer name is required';
    else if (form.name.trim().length > 120) next.name = 'Name cannot exceed 120 characters';
    if (!form.phone.trim()) next.phone = 'Phone number is required';
    else if (!/^[0-9+\-\s]{7,20}$/.test(form.phone.trim())) next.phone = 'Enter a valid phone number (7–20 digits)';
    if (form.email.trim() && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) next.email = 'Enter a valid email address';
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
        phone: form.phone.trim(),
        email: form.email.trim() || null,
        address: form.address.trim() || null,
        notes: form.notes.trim() || null,
      };
      const { data } = editing
        ? await api.put(`/customers/${customer.id}`, payload)
        : await api.post('/customers', payload);
      toast.success(editing ? `${data.name} was updated.` : `${data.name} was added to your customers.`);
      onSaved?.(data);
      onClose?.();
    } catch (err) {
      const message = getErrorMessage(err, 'Unable to save the customer.');
      setSubmitError(message);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={saving ? undefined : onClose}
      title={editing ? 'Edit Customer' : 'Add New Customer'}
      description={editing ? 'Update contact details for this diner.' : 'Save contact details for faster billing and loyalty tracking.'}
      icon={editing ? UserCog : UserPlus}
      size="lg"
      footer={
        <>
          <button type="button" className="btn-secondary" onClick={onClose} disabled={saving}>
            Cancel
          </button>
          <button type="submit" form="customer-form" className="btn-primary" disabled={saving}>
            {saving ? 'Saving…' : editing ? 'Save Changes' : 'Add Customer'}
          </button>
        </>
      }
    >
      <form id="customer-form" onSubmit={handleSubmit} className="space-y-4" noValidate>
        {submitError && (
          <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-3 text-sm font-medium text-rose-700">{submitError}</div>
        )}
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="label" htmlFor="cf-name">
              Full name <span className="text-rose-500">*</span>
            </label>
            <input
              id="cf-name"
              className={`input ${errors.name ? 'input-error' : ''}`}
              value={form.name}
              onChange={set('name')}
              maxLength={120}
              placeholder="e.g. Rohan Kapoor"
              autoFocus
            />
            {errors.name && <p className="error-text">{errors.name}</p>}
          </div>
          <div>
            <label className="label" htmlFor="cf-phone">
              Phone number <span className="text-rose-500">*</span>
            </label>
            <input
              id="cf-phone"
              className={`input ${errors.phone ? 'input-error' : ''}`}
              value={form.phone}
              onChange={set('phone')}
              maxLength={20}
              placeholder="e.g. +91 98765 43210"
            />
            {errors.phone && <p className="error-text">{errors.phone}</p>}
          </div>
          <div>
            <label className="label" htmlFor="cf-email">
              Email <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="cf-email"
              type="email"
              className={`input ${errors.email ? 'input-error' : ''}`}
              value={form.email}
              onChange={set('email')}
              maxLength={160}
              placeholder="guest@email.com"
            />
            {errors.email && <p className="error-text">{errors.email}</p>}
          </div>
          <div>
            <label className="label" htmlFor="cf-address">
              Address <span className="font-normal text-slate-400">(optional)</span>
            </label>
            <input
              id="cf-address"
              className="input"
              value={form.address}
              onChange={set('address')}
              maxLength={255}
              placeholder="Area, city"
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="cf-notes">
            Notes <span className="font-normal text-slate-400">(optional)</span>
          </label>
          <textarea
            id="cf-notes"
            className="input min-h-[76px] resize-y"
            value={form.notes}
            onChange={set('notes')}
            maxLength={300}
            placeholder="Preferences, allergies, birthday, favourite table…"
          />
        </div>
      </form>
    </Modal>
  );
}
