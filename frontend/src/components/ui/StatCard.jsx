import { ArrowDownRight, ArrowUpRight } from 'lucide-react';

const TONES = {
  brand: { icon: 'bg-brand-50 text-brand-600', blob: 'from-brand-500/10' },
  emerald: { icon: 'bg-emerald-50 text-emerald-600', blob: 'from-emerald-500/10' },
  amber: { icon: 'bg-amber-50 text-amber-600', blob: 'from-amber-500/10' },
  rose: { icon: 'bg-rose-50 text-rose-600', blob: 'from-rose-500/10' },
  sky: { icon: 'bg-sky-50 text-sky-600', blob: 'from-sky-500/10' },
  violet: { icon: 'bg-violet-50 text-violet-600', blob: 'from-violet-500/10' },
  navy: { icon: 'bg-navy-950 text-white', blob: 'from-navy-900/10' },
  slate: { icon: 'bg-slate-100 text-slate-600', blob: 'from-slate-500/10' },
};

export default function StatCard({ label, value, icon: Icon, hint, tone = 'brand', trend, loading = false, className = '' }) {
  const t = TONES[tone] || TONES.brand;
  const showTrend = trend !== undefined && trend !== null && Number.isFinite(Number(trend));
  const positive = showTrend && Number(trend) >= 0;

  return (
    <div className={`card relative overflow-hidden p-5 ${className}`}>
      <div className={`pointer-events-none absolute -right-10 -top-12 h-32 w-32 rounded-full bg-gradient-to-br ${t.blob} to-transparent blur-2xl`} />
      <div className="relative flex items-start justify-between gap-3">
        <span className={`flex h-11 w-11 items-center justify-center rounded-xl ${t.icon}`}>
          {Icon ? <Icon className="h-[21px] w-[21px]" /> : null}
        </span>
        {showTrend && (
          <span
            className={`inline-flex items-center gap-0.5 rounded-full px-2 py-1 text-[11px] font-bold ${
              positive ? 'bg-emerald-50 text-emerald-700' : 'bg-rose-50 text-rose-700'
            }`}
          >
            {positive ? <ArrowUpRight className="h-3.5 w-3.5" /> : <ArrowDownRight className="h-3.5 w-3.5" />}
            {Math.abs(Number(trend)).toFixed(0)}%
          </span>
        )}
      </div>
      <p className="relative mt-4 text-[13px] font-medium text-slate-500">{label}</p>
      {loading ? (
        <div className="skeleton mt-1.5 h-8 w-28" />
      ) : (
        <p className="relative mt-0.5 font-display text-[26px] font-extrabold leading-tight tracking-tight text-slate-900">{value}</p>
      )}
      {hint && <p className="relative mt-1.5 text-xs text-slate-500">{hint}</p>}
    </div>
  );
}
