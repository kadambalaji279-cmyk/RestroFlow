import {
  LayoutDashboard,
  ShoppingCart,
  ClipboardList,
  Receipt,
  CreditCard,
  Users,
  Package,
  BarChart3,
  UserCog,
  Settings,
  LayoutGrid,
  UtensilsCrossed,
} from 'lucide-react';

/* ------------------------------------------------------------------ */
/* Navigation                                                          */
/* ------------------------------------------------------------------ */
export const NAV_SECTIONS = [
  {
    label: 'Operations',
    items: [
      { to: '/dashboard', label: 'Dashboard', icon: LayoutDashboard, roles: ['ADMIN', 'STAFF'] },
      { to: '/pos', label: 'New Order (POS)', icon: ShoppingCart, roles: ['ADMIN', 'STAFF'] },
      { to: '/orders', label: 'Orders', icon: ClipboardList, roles: ['ADMIN', 'STAFF'] },
      { to: '/tables', label: 'Tables', icon: LayoutGrid, roles: ['ADMIN', 'STAFF'] },
      { to: '/menu', label: 'Menu', icon: UtensilsCrossed, roles: ['ADMIN', 'STAFF'] },
    ],
  },
  {
    label: 'Billing',
    items: [
      { to: '/billing', label: 'Invoices', icon: Receipt, roles: ['ADMIN', 'STAFF'] },
      { to: '/payments', label: 'Payments', icon: CreditCard, roles: ['ADMIN', 'STAFF'] },
      { to: '/customers', label: 'Customers', icon: Users, roles: ['ADMIN', 'STAFF'] },
    ],
  },
  {
    label: 'Management',
    items: [
      { to: '/inventory', label: 'Inventory', icon: Package, roles: ['ADMIN'] },
      { to: '/reports', label: 'Reports', icon: BarChart3, roles: ['ADMIN'] },
      { to: '/employees', label: 'Employees', icon: UserCog, roles: ['ADMIN'] },
      { to: '/settings', label: 'Settings', icon: Settings, roles: ['ADMIN'] },
    ],
  },
];

/* ------------------------------------------------------------------ */
/* Status meta                                                         */
/* ------------------------------------------------------------------ */
export const ORDER_STATUS = {
  PENDING: { label: 'Pending', tone: 'bg-slate-100 text-slate-700', dot: 'bg-slate-400' },
  CONFIRMED: { label: 'Confirmed', tone: 'bg-sky-50 text-sky-700', dot: 'bg-sky-500' },
  PREPARING: { label: 'Preparing', tone: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  READY: { label: 'Ready', tone: 'bg-violet-50 text-violet-700', dot: 'bg-violet-500' },
  COMPLETED: { label: 'Completed', tone: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  CANCELLED: { label: 'Cancelled', tone: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500' },
};

export const PAYMENT_STATUS = {
  UNPAID: { label: 'Unpaid', tone: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  PAID: { label: 'Paid', tone: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
};

export const INVOICE_STATUS = {
  UNPAID: { label: 'Unpaid', tone: 'bg-amber-50 text-amber-700', dot: 'bg-amber-500' },
  PAID: { label: 'Paid', tone: 'bg-emerald-50 text-emerald-700', dot: 'bg-emerald-500' },
  CANCELLED: { label: 'Cancelled', tone: 'bg-rose-50 text-rose-700', dot: 'bg-rose-500' },
};

export const TABLE_STATUS = {
  AVAILABLE: {
    label: 'Available',
    tone: 'bg-emerald-50 text-emerald-700',
    dot: 'bg-emerald-500',
    accent: 'border-emerald-200 bg-emerald-50/60',
    ring: 'ring-emerald-500',
  },
  OCCUPIED: {
    label: 'Occupied',
    tone: 'bg-rose-50 text-rose-700',
    dot: 'bg-rose-500',
    accent: 'border-rose-200 bg-rose-50/60',
    ring: 'ring-rose-500',
  },
  RESERVED: {
    label: 'Reserved',
    tone: 'bg-amber-50 text-amber-700',
    dot: 'bg-amber-500',
    accent: 'border-amber-200 bg-amber-50/60',
    ring: 'ring-amber-500',
  },
  CLEANING: {
    label: 'Cleaning',
    tone: 'bg-sky-50 text-sky-700',
    dot: 'bg-sky-500',
    accent: 'border-sky-200 bg-sky-50/60',
    ring: 'ring-sky-500',
  },
};

export const PAYMENT_METHODS = {
  CASH: { label: 'Cash', description: 'Physical cash at the counter' },
  UPI: { label: 'UPI', description: 'GPay, PhonePe, Paytm & more' },
  CREDIT_CARD: { label: 'Credit Card', description: 'Visa, Mastercard, RuPay' },
  DEBIT_CARD: { label: 'Debit Card', description: 'Bank debit cards' },
};

export const PAYMENT_METHOD_LIST = [
  { value: 'CASH', label: 'Cash' },
  { value: 'UPI', label: 'UPI' },
  { value: 'CREDIT_CARD', label: 'Credit Card' },
  { value: 'DEBIT_CARD', label: 'Debit Card' },
];

export const INVENTORY_TXN = {
  PURCHASE: { label: 'Purchase', tone: 'bg-emerald-50 text-emerald-700', sign: '+' },
  USAGE: { label: 'Order Usage', tone: 'bg-brand-50 text-brand-700', sign: '-' },
  ADJUSTMENT: { label: 'Adjustment', tone: 'bg-slate-100 text-slate-700', sign: '' },
  WASTAGE: { label: 'Wastage', tone: 'bg-rose-50 text-rose-700', sign: '-' },
};

export const ROLE_META = {
  ADMIN: { label: 'Admin', tone: 'bg-brand-50 text-brand-700' },
  STAFF: { label: 'Staff', tone: 'bg-sky-50 text-sky-700' },
};

export const ORDER_STATUS_FLOW = ['PENDING', 'CONFIRMED', 'PREPARING', 'READY', 'COMPLETED'];

/** Statuses an order can move to from its current status (mirrors backend rules). */
export const NEXT_ORDER_STATUSES = {
  PENDING: ['CONFIRMED', 'CANCELLED'],
  CONFIRMED: ['PREPARING', 'CANCELLED'],
  PREPARING: ['READY', 'CANCELLED'],
  READY: ['COMPLETED', 'CANCELLED'],
  COMPLETED: [],
  CANCELLED: [],
};

export const ORDER_ACTION_LABEL = {
  CONFIRMED: 'Confirm Order',
  PREPARING: 'Start Preparing',
  READY: 'Mark Ready',
  COMPLETED: 'Complete Order',
  CANCELLED: 'Cancel Order',
};

/* ------------------------------------------------------------------ */
/* Charts                                                              */
/* ------------------------------------------------------------------ */
export const CHART_COLORS = ['#4f46e5', '#10b981', '#f59e0b', '#0ea5e9', '#8b5cf6', '#f43f5e', '#14b8a6', '#64748b'];

export const PAYMENT_CHART_COLORS = {
  CASH: '#10b981',
  UPI: '#4f46e5',
  CREDIT_CARD: '#f59e0b',
  DEBIT_CARD: '#0ea5e9',
};

/* ------------------------------------------------------------------ */
/* Date presets (shared by Dashboard and Reports)                      */
/* ------------------------------------------------------------------ */
export const DATE_PRESETS = [
  { key: 'today', label: 'Today' },
  { key: '7d', label: 'Last 7 days' },
  { key: '30d', label: 'Last 30 days' },
  { key: 'month', label: 'This month' },
  { key: 'custom', label: 'Custom' },
];

export const PAGE_SIZE = 10;
