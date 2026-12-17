/* ------------------------------------------------------------------ */
/* Currency                                                            */
/* ------------------------------------------------------------------ */
let activeCurrency = 'INR';
const currencyCache = new Map();

function normalizeCurrency(code) {
  const value = String(code || 'INR').trim().toUpperCase();
  return /^[A-Z]{3}$/.test(value) ? value : 'INR';
}

export function setCurrency(code) {
  activeCurrency = normalizeCurrency(code);
}

export function getCurrency() {
  return activeCurrency;
}

function getCurrencyFormatter(code, variant) {
  const key = `${code}:${variant}`;
  if (currencyCache.has(key)) return currencyCache.get(key);
  const locale = code === 'INR' ? 'en-IN' : 'en-US';
  let formatter;
  try {
    const options = {
      style: 'currency',
      currency: code,
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    };
    if (variant === 'compact') {
      options.notation = 'compact';
      options.minimumFractionDigits = 0;
      options.maximumFractionDigits = 1;
    } else if (variant === 'zero') {
      options.minimumFractionDigits = 0;
      options.maximumFractionDigits = 0;
    }
    formatter = new Intl.NumberFormat(locale, options);
  } catch {
    formatter = null;
  }
  currencyCache.set(key, formatter);
  return formatter;
}

/** Format a monetary value using the restaurant's configured currency (set from settings). */
export function formatCurrency(value, { compact = false, whole = false, currency } = {}) {
  const code = currency ? normalizeCurrency(currency) : activeCurrency;
  const num = Number(value ?? 0);
  const safe = Number.isFinite(num) ? num : 0;
  const variant = compact ? 'compact' : whole ? 'zero' : 'full';
  const formatter = getCurrencyFormatter(code, variant);
  if (formatter) return formatter.format(safe);
  return `${code} ${safe.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`;
}

/** Compact form without the currency symbol, useful for chart axes. */
export function formatCompactNumber(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('en-IN', { notation: 'compact', maximumFractionDigits: 1 }).format(num);
}

export function formatNumber(value, options = {}) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return new Intl.NumberFormat('en-IN', options).format(num);
}

/** Formats stock quantities (up to 3 decimals, trailing zeros trimmed). */
export function formatQty(value) {
  const num = Number(value ?? 0);
  if (!Number.isFinite(num)) return '0';
  return num.toLocaleString('en-IN', { maximumFractionDigits: 3 });
}

/* ------------------------------------------------------------------ */
/* Dates                                                               */
/* ------------------------------------------------------------------ */
const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const pad = (n) => String(n).padStart(2, '0');

/** Parse backend date-time strings (LocalDateTime without offset) in local time. */
export function parseDate(value) {
  if (!value) return null;
  if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
  if (typeof value === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(value)) {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
  }
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

export function toISODate(date) {
  const d = date instanceof Date ? date : new Date(date);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

export function todayISO() {
  return toISODate(new Date());
}

export function addDaysISO(isoDate, days) {
  const d = parseDate(isoDate) || new Date();
  d.setDate(d.getDate() + Number(days || 0));
  return toISODate(d);
}

export function startOfMonthISO(base = new Date()) {
  const d = base instanceof Date ? new Date(base) : parseDate(base) || new Date();
  d.setDate(1);
  return toISODate(d);
}

export function formatDate(value, { short = false, withYear = true } = {}) {
  const d = parseDate(value);
  if (!d) return '—';
  const base = `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  return withYear ? `${base} ${d.getFullYear()}` : base;
}

export function formatTime(value) {
  const d = parseDate(value);
  if (!d) return '—';
  const hours = d.getHours();
  const h12 = hours % 12 || 12;
  const minutes = pad(d.getMinutes());
  return `${h12}:${minutes} ${hours >= 12 ? 'PM' : 'AM'}`;
}

export function formatDateTime(value, options = {}) {
  const d = parseDate(value);
  if (!d) return '—';
  return `${formatDate(d, options)}, ${formatTime(d)}`;
}

export function formatRelative(value) {
  const d = parseDate(value);
  if (!d) return '—';
  const diffMs = Date.now() - d.getTime();
  const future = diffMs < 0;
  const mins = Math.floor(Math.abs(diffMs) / 60000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return future ? `in ${mins}m` : `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return future ? `in ${hours}h` : `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days === 1) return future ? 'Tomorrow' : 'Yesterday';
  if (days < 7) return future ? `in ${days}d` : `${days}d ago`;
  return formatDate(d, { short: true });
}

export function weekdayShort(isoDate) {
  const d = parseDate(isoDate);
  if (!d) return '';
  return ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][d.getDay()];
}

/** Convert a chart bucket label (ISO date, month name, etc.) into a friendly axis label. */
export function formatChartLabel(label, { long = false } = {}) {
  if (label === null || label === undefined) return '';
  const str = String(label);
  if (/^\d{4}-\d{2}-\d{2}$/.test(str)) {
    const d = parseDate(str);
    return long ? formatDate(d, { short: true }) : `${d.getDate()} ${MONTHS_SHORT[d.getMonth()]}`;
  }
  if (/^\d{4}-\d{2}$/.test(str)) {
    const [y, m] = str.split('-').map(Number);
    const d = new Date(y, m - 1, 1);
    return `${MONTHS_SHORT[d.getMonth()]} ${String(y).slice(2)}`;
  }
  return str.length > 14 ? `${str.slice(0, 13)}…` : str;
}

/* ------------------------------------------------------------------ */
/* Misc                                                                */
/* ------------------------------------------------------------------ */
export function initials(name) {
  if (!name) return '?';
  const parts = String(name).trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

export function titleCase(value) {
  if (!value) return '';
  return String(value)
    .toLowerCase()
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

export function pluralize(count, singular, plural) {
  return Number(count) === 1 ? singular : plural || `${singular}s`;
}

/** Convert a number to Indian-system words (used for invoice "amount in words"). */
export function amountInWords(amount) {
  const num = Math.round(Number(amount || 0) * 100) / 100;
  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);
  const ones = ['', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen'];
  const tens = ['', '', 'Twenty', 'Thirty', 'Forty', 'Fifty', 'Sixty', 'Seventy', 'Eighty', 'Ninety'];
  const two = (n) => (n < 20 ? ones[n] : `${tens[Math.floor(n / 10)]}${n % 10 ? ` ${ones[n % 10]}` : ''}`);
  const three = (n) => {
    const h = Math.floor(n / 100);
    const rest = n % 100;
    return `${h ? `${ones[h]} Hundred${rest ? ' ' : ''}` : ''}${rest ? two(rest) : ''}`;
  };
  const words = (n) => {
    if (n === 0) return 'Zero';
    const crore = Math.floor(n / 10000000);
    const lakh = Math.floor((n % 10000000) / 100000);
    const thousand = Math.floor((n % 100000) / 1000);
    const rest = n % 1000;
    return [
      crore ? `${words(crore)} Crore` : '',
      lakh ? `${two(lakh)} Lakh` : '',
      thousand ? `${two(thousand)} Thousand` : '',
      rest ? three(rest) : '',
    ]
      .filter(Boolean)
      .join(' ');
  };
  const paiseWords = paise ? ` and ${two(paise)} Paise` : '';
  return `${words(rupees)}${paiseWords} Only`;
}

/** Join truthy class names. */
export function cx(...values) {
  return values.flat(Infinity).filter(Boolean).join(' ');
}

/** Human friendly "2h 15m" duration from minutes. */
export function formatMinutes(mins) {
  const n = Number(mins || 0);
  if (n < 60) return `${n} min`;
  const h = Math.floor(n / 60);
  const m = n % 60;
  return m ? `${h}h ${m}m` : `${h}h`;
}
