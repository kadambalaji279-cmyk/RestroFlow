import { AlertTriangle, HelpCircle, Info, LogOut, Trash2 } from 'lucide-react';
import Modal from './Modal';

const TONE_STYLES = {
  danger: { icon: AlertTriangle, iconTone: 'bg-rose-50 text-rose-600', button: 'btn-danger' },
  warning: { icon: AlertTriangle, iconTone: 'bg-amber-50 text-amber-600', button: 'btn-primary' },
  info: { icon: Info, iconTone: 'bg-sky-50 text-sky-600', button: 'btn-primary' },
  primary: { icon: HelpCircle, iconTone: 'bg-brand-50 text-brand-600', button: 'btn-primary' },
};

export default function ConfirmDialog({ open, options, onCancel, onConfirm }) {
  const {
    title = 'Are you sure?',
    message,
    confirmLabel = 'Confirm',
    cancelLabel = 'Cancel',
    tone = 'danger',
    icon,
  } = options || {};
  const style = TONE_STYLES[tone] || TONE_STYLES.danger;
  const Icon = icon || style.icon;

  return (
    <Modal
      open={open}
      onClose={onCancel}
      size="sm"
      hideClose
      bodyClassName="px-6 py-6"
      footer={
        <>
          <button type="button" className="btn-secondary w-full sm:w-auto" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button type="button" className={`${style.button} w-full sm:w-auto`} onClick={onConfirm} autoFocus>
            {tone === 'danger' && !icon ? <Trash2 className="h-4 w-4" /> : null}
            {confirmLabel}
          </button>
        </>
      }
    >
      <div className="flex items-start gap-4">
        <span className={`flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl ${style.iconTone}`}>
          <Icon className="h-6 w-6" />
        </span>
        <div className="min-w-0 pt-0.5">
          <h2 className="font-display text-lg font-bold text-slate-900">{title}</h2>
          {message && <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{message}</p>}
        </div>
      </div>
    </Modal>
  );
}

export { LogOut };
