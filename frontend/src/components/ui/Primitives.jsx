import { ChevronLeft, ChevronRight, Loader2, Search, X, AlertCircle, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { useDebounce } from '../../hooks/useDebounce';
import { useEffect } from 'react';

/* ------------------------------------------------------------------ */
/* Loading                                                             */
/* ------------------------------------------------------------------ */
export function Spinner({ className = 'h-5 w-5' }) {
  return <Loader2 className={`animate-spin ${className}`} aria-hidden="true" />;
}

export function PageLoader({ label = 'Loading…' }) {
  return (
    <div className="flex min-h-[50vh] flex-col items-center justify-center gap-3 text-slate-500">
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-white shadow-card">
        <Spinner className="h-6 w-6 text-brand-600" />
      </span>
      <p className="text-sm font-medium">{label}</p>
    </div>
  );
}

export function ErrorState({ message = 'Unable to load data.', onRetry, className = '' }) {
  return (
    <div className={`card flex flex-col items-center justify-center px-6 py-12 text-center ${className}`}>
      <span className="flex h-12 w-12 items-center justify-center rounded-2xl bg-rose-50 text-rose-600">
        <AlertCircle className="h-6 w-6" />
      </span>
      <h3 className="mt-3 font-display text-base font-bold text-slate-900">Couldn’t load this data</h3>
      <p className="mt-1 max-w-sm text-sm text-slate-500">{message}</p>
      {onRetry && (
        <button type="button" className="btn-secondary btn-sm mt-4" onClick={() => onRetry()}>
          <RefreshCw className="h-3.5 w-3.5" /> Try again
        </button>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Empty state & headers                                               */
/* ------------------------------------------------------------------ */
export function EmptyState({ icon: Icon, title, description, action, className = '', compact = false }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'px-4 py-8' : 'px-6 py-14'} ${className}`}>
      {Icon && (
        <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-slate-100 text-slate-400">
          <Icon className="h-7 w-7" />
        </span>
      )}
      <h3 className="mt-4 font-display text-base font-bold text-slate-900">{title}</h3>
      {description && <p className="mt-1 max-w-sm text-sm leading-relaxed text-slate-500">{description}</p>}
      {action && <div className="mt-5">{action}</div>}
    </div>
  );
}

export function PageHeader({ title, description, children, eyebrow }) {
  return (
    <div className="mb-6 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        {eyebrow && <p className="mb-1 text-[11px] font-bold uppercase tracking-[0.14em] text-brand-600">{eyebrow}</p>}
        <h1 className="font-display text-2xl font-extrabold tracking-tight text-slate-900 sm:text-[28px]">{title}</h1>
        {description && <p className="mt-1 max-w-2xl text-sm text-slate-500">{description}</p>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </div>
  );
}

export function SectionCard({ title, subtitle, action, children, className = '', bodyClassName = 'p-5 sm:p-6', icon: Icon }) {
  return (
    <section className={`card overflow-hidden ${className}`}>
      {(title || action) && (
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-5 py-4 sm:px-6">
          <div className="flex min-w-0 items-center gap-3">
            {Icon && (
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                <Icon className="h-[18px] w-[18px]" />
              </span>
            )}
            <div className="min-w-0">
              {title && <h2 className="font-display text-[15px] font-bold text-slate-900">{title}</h2>}
              {subtitle && <p className="mt-0.5 text-xs text-slate-500">{subtitle}</p>}
            </div>
          </div>
          {action && <div className="flex items-center gap-2">{action}</div>}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* Inputs                                                              */
/* ------------------------------------------------------------------ */
export function SearchInput({ value, onChange, placeholder = 'Search…', className = '', inputClassName = '' }) {
  return (
    <div className={`relative ${className}`}>
      <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" />
      <input
        type="text"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`input pl-9 pr-9 ${inputClassName}`}
      />
      {value ? (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-600"
          aria-label="Clear search"
        >
          <X className="h-3.5 w-3.5" />
        </button>
      ) : null}
    </div>
  );
}

/** Search input that debounces its `onSearch` callback. */
export function DebouncedSearch({ value, onSearch, delay = 350, placeholder, className = '', inputClassName = '' }) {
  const [text, setText] = useState(value || '');
  const debounced = useDebounce(text, delay);
  useEffect(() => {
    if (value !== undefined && value !== text && value !== debounced) setText(value);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);
  useEffect(() => {
    onSearch(debounced);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [debounced]);
  return <SearchInput value={text} onChange={setText} placeholder={placeholder} className={className} inputClassName={inputClassName} />;
}

export function Field({ label, error, hint, required, children, className = '', htmlFor }) {
  return (
    <div className={className}>
      {label && (
        <label className="label" htmlFor={htmlFor}>
          {label}
          {required && <span className="ml-0.5 text-rose-500">*</span>}
        </label>
      )}
      {children}
      {hint && !error && <p className="hint">{hint}</p>}
      {error && <p className="error-text">{error}</p>}
    </div>
  );
}

export function Toggle({ checked, onChange, label, description, disabled = false }) {
  return (
    <label className={`flex items-center gap-3 ${disabled ? 'cursor-not-allowed opacity-60' : 'cursor-pointer'}`}>
      <button
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors ${
          checked ? 'bg-brand-600' : 'bg-slate-300'
        }`}
      >
        <span
          className={`inline-block h-[18px] w-[18px] transform rounded-full bg-white shadow-sm transition-transform ${
            checked ? 'translate-x-[22px]' : 'translate-x-[3px]'
          }`}
        />
      </button>
      {(label || description) && (
        <span className="min-w-0">
          {label && <span className="block text-sm font-semibold text-slate-800">{label}</span>}
          {description && <span className="block text-xs text-slate-500">{description}</span>}
        </span>
      )}
    </label>
  );
}

/* ------------------------------------------------------------------ */
/* Data display                                                        */
/* ------------------------------------------------------------------ */
const AVATAR_GRADIENTS = [
  'from-brand-500 to-violet-500',
  'from-emerald-500 to-teal-500',
  'from-amber-500 to-orange-500',
  'from-sky-500 to-indigo-500',
  'from-rose-500 to-pink-500',
  'from-violet-500 to-fuchsia-500',
];

const AVATAR_SIZES = {
  xs: 'h-7 w-7 text-[10px]',
  sm: 'h-8 w-8 text-[11px]',
  md: 'h-10 w-10 text-xs',
  lg: 'h-12 w-12 text-sm',
  xl: 'h-16 w-16 text-lg',
};

export function Avatar({ name, size = 'md', className = '' }) {
  const label = String(name || '?').trim() || '?';
  const parts = label.split(/\s+/).filter(Boolean);
  const text = parts.length > 1 ? `${parts[0][0]}${parts[parts.length - 1][0]}` : label.slice(0, 2);
  let hash = 0;
  for (let i = 0; i < label.length; i += 1) hash = (hash * 31 + label.charCodeAt(i)) >>> 0;
  const gradient = AVATAR_GRADIENTS[hash % AVATAR_GRADIENTS.length];
  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br font-bold uppercase text-white shadow-sm ${gradient} ${AVATAR_SIZES[size] || AVATAR_SIZES.md} ${className}`}
      aria-hidden="true"
    >
      {text}
    </span>
  );
}

export function Skeleton({ className = 'h-4 w-full' }) {
  return <div className={`skeleton ${className}`} />;
}

export function TableSkeleton({ rows = 5, cols = 5 }) {
  return (
    <div className="divide-y divide-slate-100">
      {Array.from({ length: rows }).map((_, r) => (
        <div key={r} className="flex items-center gap-4 px-5 py-4">
          {Array.from({ length: cols }).map((__, c) => (
            <Skeleton key={c} className={`h-4 ${c === 0 ? 'w-40' : c === cols - 1 ? 'ml-auto w-20' : 'w-24'}`} />
          ))}
        </div>
      ))}
    </div>
  );
}

export function CardsSkeleton({ count = 4, className = 'grid gap-4 sm:grid-cols-2 xl:grid-cols-4' }) {
  return (
    <div className={className}>
      {Array.from({ length: count }).map((_, i) => (
        <div key={i} className="card p-5">
          <Skeleton className="h-11 w-11 rounded-xl" />
          <Skeleton className="mt-4 h-3.5 w-24" />
          <Skeleton className="mt-2.5 h-7 w-32" />
          <Skeleton className="mt-2 h-3 w-36" />
        </div>
      ))}
    </div>
  );
}

const PAGE_WINDOW = 1;

function buildPages(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i);
  const pages = new Set([0, total - 1, current]);
  for (let i = 1; i <= PAGE_WINDOW; i += 1) {
    if (current - i >= 0) pages.add(current - i);
    if (current + i < total) pages.add(current + i);
  }
  if (current <= 2) [1, 2, 3].forEach((p) => p < total && pages.add(p));
  if (current >= total - 3) [total - 2, total - 3, total - 4].forEach((p) => p >= 0 && pages.add(p));
  const sorted = [...pages].sort((a, b) => a - b);
  const out = [];
  sorted.forEach((p, idx) => {
    if (idx > 0 && p - sorted[idx - 1] > 1) out.push('ellipsis');
    out.push(p);
  });
  return out;
}

export function Pagination({ page = 0, totalPages = 0, totalElements, size = 10, onChange, label = 'results' }) {
  if (!totalPages || totalPages <= 0) return null;
  const safePage = Math.min(Math.max(page, 0), totalPages - 1);
  const from = totalElements ? safePage * size + 1 : 0;
  const to = Math.min((safePage + 1) * size, totalElements ?? 0);
  const pages = buildPages(safePage, totalPages);

  return (
    <div className="flex flex-col items-center justify-between gap-3 border-t border-slate-100 px-4 py-3.5 sm:flex-row sm:px-5">
      <p className="text-xs text-slate-500">
        {totalElements !== undefined ? (
          <>
            Showing <span className="font-semibold text-slate-700">{from}</span>–
            <span className="font-semibold text-slate-700">{to}</span> of{' '}
            <span className="font-semibold text-slate-700">{totalElements}</span> {label}
          </>
        ) : (
          <>Page {safePage + 1} of {totalPages}</>
        )}
      </p>
      <div className="flex items-center gap-1">
        <button
          type="button"
          className="btn-icon h-8 w-8"
          disabled={safePage === 0}
          onClick={() => onChange(safePage - 1)}
          aria-label="Previous page"
        >
          <ChevronLeft className="h-4 w-4" />
        </button>
        {pages.map((p, idx) =>
          p === 'ellipsis' ? (
            <span key={`e-${idx}`} className="px-1.5 text-xs text-slate-400">
              …
            </span>
          ) : (
            <button
              key={p}
              type="button"
              onClick={() => onChange(p)}
              aria-current={p === safePage ? 'page' : undefined}
              className={`h-8 min-w-[32px] rounded-lg px-2 text-xs font-semibold transition-colors ${
                p === safePage ? 'bg-navy-950 text-white shadow-sm' : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {p + 1}
            </button>
          )
        )}
        <button
          type="button"
          className="btn-icon h-8 w-8"
          disabled={safePage >= totalPages - 1}
          onClick={() => onChange(safePage + 1)}
          aria-label="Next page"
        >
          <ChevronRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Segmented filter tabs                                               */
/* ------------------------------------------------------------------ */
export function SegmentedTabs({ options, value, onChange, className = '', size = 'md' }) {
  return (
    <div className={`inline-flex flex-wrap items-center gap-1 rounded-xl bg-slate-100 p-1 ${className}`}>
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange(opt.value)}
            className={`inline-flex items-center gap-1.5 rounded-lg font-semibold transition-all ${
              size === 'sm' ? 'px-2.5 py-1.5 text-[11px]' : 'px-3.5 py-2 text-xs'
            } ${active ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-500 hover:text-slate-800'}`}
          >
            {opt.icon ? <opt.icon className="h-3.5 w-3.5" /> : null}
            {opt.label}
            {opt.count !== undefined && (
              <span className={`rounded-full px-1.5 py-0.5 text-[10px] ${active ? 'bg-slate-100 text-slate-600' : 'bg-slate-200/70 text-slate-500'}`}>
                {opt.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}
