import { useId } from 'react';
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { formatChartLabel, formatCurrency, formatCompactNumber, formatNumber } from '../../utils/format';
import { CHART_COLORS } from '../../utils/constants';

function TooltipBox({ active, payload, label, valueFormatter, labelFormatter, showCount = false }) {
  if (!active || !payload || payload.length === 0) return null;
  return (
    <div className="min-w-[140px] rounded-xl border border-slate-200/80 bg-white/95 px-3.5 py-2.5 shadow-elevated backdrop-blur">
      <p className="text-[11px] font-bold uppercase tracking-wide text-slate-400">
        {labelFormatter ? labelFormatter(label) : label}
      </p>
      {payload.map((entry, idx) => {
        const row = entry.payload || {};
        return (
          <div key={idx} className="mt-1.5">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full" style={{ background: entry.color || entry.payload?.fill || '#4f46e5' }} />
              <span className="text-xs font-medium text-slate-500">{entry.name}</span>
              <span className="ml-auto pl-4 font-display text-sm font-bold text-slate-900">
                {valueFormatter ? valueFormatter(entry.value) : formatNumber(entry.value)}
              </span>
            </div>
            {showCount && row.count !== undefined && (
              <p className="mt-0.5 pl-4 text-[11px] text-slate-500">
                {formatNumber(row.count)} order{row.count === 1 ? '' : 's'}
              </p>
            )}
          </div>
        );
      })}
    </div>
  );
}

function ChartEmpty({ height, message = 'No data for the selected period' }) {
  return (
    <div className="flex flex-col items-center justify-center text-center text-sm text-slate-400" style={{ height }}>
      <span className="mb-2 h-10 w-10 rounded-full border-2 border-dashed border-slate-200" />
      {message}
    </div>
  );
}

const AXIS_TICK = { fontSize: 11, fill: '#94a3b8', fontWeight: 500 };

/* ------------------------------------------------------------------ */
/* Area chart — revenue trend                                         */
/* ------------------------------------------------------------------ */
export function RevenueAreaChart({
  data = [],
  height = 280,
  color = '#4f46e5',
  name = 'Revenue',
  xKey = 'label',
  valueKey = 'value',
  xFormatter = (label) => formatChartLabel(label),
  tooltipLabelFormatter,
}) {
  const gradientId = `area-${useId().replace(/:/g, '')}`;
  if (!data || data.length === 0) return <ChartEmpty height={height} />;
  const compact = data.length <= 2;

  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <AreaChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="55%" stopColor={color} stopOpacity={0.1} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
          <XAxis
            dataKey={xKey}
            tickFormatter={xFormatter}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            minTickGap={24}
            dy={8}
          />
          <YAxis
            tickFormatter={(v) => formatCurrency(v, { compact: true })}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={62}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ stroke: '#cbd5e1', strokeWidth: 1, strokeDasharray: '4 4' }}
            content={
              <TooltipBox
                valueFormatter={(v) => formatCurrency(v)}
                labelFormatter={tooltipLabelFormatter || ((l) => (xKey === 'label' ? formatChartLabel(l, { long: true }) : l))}
                showCount
              />
            }
          />
          <Area
            type="monotone"
            dataKey={valueKey}
            name={name}
            stroke={color}
            strokeWidth={2.6}
            fill={`url(#${gradientId})`}
            dot={compact ? { r: 4, strokeWidth: 2, fill: '#fff', stroke: color } : false}
            activeDot={{ r: 5.5, strokeWidth: 3, stroke: '#fff', fill: color }}
          />
        </AreaChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Bar chart                                                           */
/* ------------------------------------------------------------------ */
export function BarTrendChart({
  data = [],
  height = 280,
  color = '#4f46e5',
  name = 'Sales',
  xKey = 'label',
  valueKey = 'value',
  xFormatter = (label) => formatChartLabel(label),
  tooltipLabelFormatter,
  barSize = 30,
}) {
  if (!data || data.length === 0) return <ChartEmpty height={height} />;
  return (
    <div style={{ width: '100%', height }}>
      <ResponsiveContainer width="100%" height="100%">
        <BarChart data={data} margin={{ top: 10, right: 8, left: 0, bottom: 0 }} barCategoryGap="24%">
          <CartesianGrid strokeDasharray="4 4" vertical={false} stroke="#e2e8f0" />
          <XAxis dataKey={xKey} tickFormatter={xFormatter} tick={AXIS_TICK} tickLine={false} axisLine={false} minTickGap={16} dy={8} />
          <YAxis
            tickFormatter={(v) => formatCurrency(v, { compact: true })}
            tick={AXIS_TICK}
            tickLine={false}
            axisLine={false}
            width={62}
            allowDecimals={false}
          />
          <Tooltip
            cursor={{ fill: 'rgba(148, 163, 184, 0.12)', radius: 8 }}
            content={
              <TooltipBox
                valueFormatter={(v) => formatCurrency(v)}
                labelFormatter={tooltipLabelFormatter || ((l) => (xKey === 'label' ? formatChartLabel(l, { long: true }) : l))}
                showCount
              />
            }
          />
          <Bar dataKey={valueKey} name={name} fill={color} radius={[7, 7, 2, 2]} maxBarSize={barSize} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* Donut chart with legend                                             */
/* ------------------------------------------------------------------ */
export function DonutChart({
  data = [],
  colors = CHART_COLORS,
  height = 230,
  valueFormatter = (v) => formatCurrency(v),
  centerTitle = 'Total',
  colorKey,
  legend = true,
  tooltipLabelFormatter,
}) {
  const items = (data || []).filter((d) => Number(d.value) > 0);
  const total = items.reduce((sum, d) => sum + Number(d.value || 0), 0);

  if (items.length === 0) return <ChartEmpty height={height} message="No distribution data yet" />;

  const colorFor = (item, index) => {
    if (colorKey && item[colorKey] && item.color) return item.color;
    return colors[index % colors.length];
  };

  return (
    <div className="flex flex-col items-center gap-5 sm:flex-row sm:items-center">
      <div className="relative shrink-0" style={{ width: height, height }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={items}
              dataKey="value"
              nameKey="label"
              cx="50%"
              cy="50%"
              innerRadius="63%"
              outerRadius="88%"
              paddingAngle={2.5}
              cornerRadius={6}
              stroke="none"
              startAngle={90}
              endAngle={-270}
            >
              {items.map((entry, index) => (
                <Cell key={entry.label || index} fill={colorFor(entry, index)} />
              ))}
            </Pie>
            <Tooltip
              content={
                <TooltipBox
                  valueFormatter={valueFormatter}
                  labelFormatter={tooltipLabelFormatter}
                  showCount
                />
              }
            />
          </PieChart>
        </ResponsiveContainer>
        <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
          <span className="text-[10px] font-bold uppercase tracking-[0.12em] text-slate-400">{centerTitle}</span>
          <span className="mt-0.5 font-display text-lg font-extrabold text-slate-900">
            {valueFormatter === formatCurrency ? formatCurrency(total, { compact: true }) : valueFormatter(total)}
          </span>
        </div>
      </div>

      {legend && (
        <ul className="min-w-0 flex-1 space-y-2.5 self-stretch sm:self-center">
          {items.map((entry, index) => {
            const pct = total > 0 ? (Number(entry.value) / total) * 100 : 0;
            return (
              <li key={entry.label || index} className="flex items-center gap-2.5 text-sm">
                <span className="h-2.5 w-2.5 shrink-0 rounded-full" style={{ background: colorFor(entry, index) }} />
                <span className="min-w-0 flex-1 truncate text-slate-600">{entry.label}</span>
                <span className="shrink-0 font-semibold text-slate-900">{valueFormatter(entry.value)}</span>
                <span className="w-11 shrink-0 text-right text-xs tabular-nums text-slate-400">{pct.toFixed(0)}%</span>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* CSS horizontal bars (rankings / breakdowns)                         */
/* ------------------------------------------------------------------ */
export function HorizontalBars({
  data = [],
  valueFormatter = (v) => formatCurrency(v),
  color = '#4f46e5',
  palette,
  emptyMessage = 'No data available',
  metaFormatter,
  maxItems,
}) {
  const rows = (maxItems ? data.slice(0, maxItems) : data || []).filter((d) => Number(d.value) > 0);
  if (rows.length === 0) {
    return <p className="py-8 text-center text-sm text-slate-400">{emptyMessage}</p>;
  }
  const max = Math.max(...rows.map((d) => Number(d.value) || 0), 1);

  return (
    <ul className="space-y-4">
      {rows.map((row, index) => {
        const pct = Math.max(4, Math.round(((Number(row.value) || 0) / max) * 100));
        const barColor = palette ? palette[index % palette.length] : color;
        return (
          <li key={`${row.label}-${index}`}>
            <div className="mb-1.5 flex items-center justify-between gap-3 text-sm">
              <span className="flex min-w-0 items-center gap-2.5">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md bg-slate-100 text-[10px] font-bold text-slate-500">
                  {index + 1}
                </span>
                <span className="truncate font-medium text-slate-700">{row.label}</span>
              </span>
              <span className="shrink-0 text-right">
                <span className="font-display text-sm font-bold text-slate-900">{valueFormatter(row.value)}</span>
                {metaFormatter && <span className="ml-2 text-xs text-slate-400">{metaFormatter(row)}</span>}
              </span>
            </div>
            <div className="h-2 overflow-hidden rounded-full bg-slate-100">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{ width: `${pct}%`, background: barColor }}
              />
            </div>
          </li>
        );
      })}
    </ul>
  );
}

/** Tiny inline sparkline-ish progress bar used in a few cards. */
export function MiniBar({ value, max = 100, color = '#4f46e5', className = '' }) {
  const pct = Math.max(0, Math.min(100, (Number(value) / (max || 1)) * 100));
  return (
    <div className={`h-1.5 w-full overflow-hidden rounded-full bg-slate-100 ${className}`}>
      <div className="h-full rounded-full" style={{ width: `${pct}%`, background: color }} />
    </div>
  );
}

export { formatCompactNumber };
