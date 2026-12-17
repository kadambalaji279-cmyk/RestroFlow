import { ORDER_STATUS, PAYMENT_STATUS, INVOICE_STATUS, TABLE_STATUS, ROLE_META, INVENTORY_TXN } from '../../utils/constants';

const MAPS = {
  order: ORDER_STATUS,
  payment: PAYMENT_STATUS,
  invoice: INVOICE_STATUS,
  table: TABLE_STATUS,
  role: ROLE_META,
  inventory: INVENTORY_TXN,
};

export default function StatusBadge({ status, map = 'order', size = 'md', dot = true }) {
  const table = typeof map === 'string' ? MAPS[map] : map;
  const meta = table?.[status] || { label: status || '—', tone: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' };
  return (
    <span className={`badge ${meta.tone} ${size === 'sm' ? 'px-2 py-0.5 text-[10px]' : ''}`}>
      {dot && <span className={`badge-dot ${meta.dot || 'bg-current'}`} />}
      {meta.label}
    </span>
  );
}
