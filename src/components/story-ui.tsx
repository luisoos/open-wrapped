import type { CSSProperties, ReactNode } from 'react';
import { motion } from 'framer-motion';
import type { RankedItem } from '../analytics/engine';
import { formatNumber, rankValue, safePercent } from '../lib/format';
import { CountUp } from './CountUp';

export function BrandMark({
  size = 16,
  accent = '#FAFAFA',
  className = '',
}: {
  size?: number;
  accent?: string;
  className?: string;
}) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 20 20"
      fill="none"
      aria-hidden="true"
      className={className}
    >
      <rect x="1.25" y="1.25" width="17.5" height="17.5" rx="5.25" stroke="currentColor" strokeOpacity="0.3" />
      <rect x="6" y="5.6" width="2.5" height="8.8" rx="1.25" fill={accent} />
      <rect x="11.5" y="5.6" width="2.5" height="5.4" rx="1.25" fill="currentColor" fillOpacity="0.55" />
    </svg>
  );
}

export const staggerContainer = {
  hidden: {},
  show: { transition: { staggerChildren: 0.065, delayChildren: 0.14 } },
};

export const riseIn = {
  hidden: { opacity: 0, y: 22, scale: 0.985 },
  show: {
    opacity: 1,
    y: 0,
    scale: 1,
    transition: { type: 'spring' as const, stiffness: 190, damping: 19, mass: 0.7 },
  },
};

export function Reveal({ children, className, style }: { children: ReactNode; className?: string; style?: CSSProperties }) {
  return (
    <motion.div variants={riseIn} className={className} style={style}>
      {children}
    </motion.div>
  );
}

export function Pill({
  children,
  accent = '#f0abfc',
  className = '',
  compact = false,
}: {
  children: ReactNode;
  accent?: string;
  className?: string;
  compact?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full border font-bold uppercase ${
        compact ? 'px-2 py-0.5 text-[8px] tracking-[0.1em]' : 'px-2.5 py-1 text-[10px] tracking-[0.16em]'
      } ${className}`}
      style={{ borderColor: `${accent}45`, backgroundColor: `${accent}16`, color: accent }}
    >
      {children}
    </span>
  );
}

export function BigMetric({
  label,
  value,
  decimals = 0,
  suffix,
  accent,
  size = 'text-[clamp(2.6rem,11vw,4.2rem)]',
}: {
  label: string;
  value: number;
  decimals?: number;
  suffix?: string;
  accent: string;
  size?: string;
}) {
  return (
    <Reveal>
      <p className="text-[10px] font-bold uppercase tracking-[0.24em] text-[var(--lw-text)]/50">{label}</p>
      <div className={`font-display mt-1 flex items-baseline gap-1.5 font-black leading-none ${size}`} style={{ color: accent }}>
        <CountUpInline value={value} decimals={decimals} />
        {suffix ? <span className="text-[0.34em] font-bold uppercase tracking-[0.12em] text-[var(--lw-text)]/45">{suffix}</span> : null}
      </div>
    </Reveal>
  );
}

function CountUpInline({ value, decimals }: { value: number; decimals: number }) {
  return <CountUp value={value} decimals={decimals} />;
}

export function StatTile({
  label,
  value,
  detail,
  accent,
  className = '',
}: {
  label: string;
  value: ReactNode;
  detail?: string;
  accent?: string;
  className?: string;
}) {
  return (
    <Reveal className={`rounded-2xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-3 py-3 ${className}`}>
      <p className="text-[9px] font-bold uppercase tracking-[0.18em] text-[var(--lw-text)]/40">{label}</p>
      <p className="mt-1.5 text-xl font-black leading-none" style={accent ? { color: accent } : undefined}>
        {value}
      </p>
      {detail ? <p className="mt-1.5 text-[10px] leading-tight text-[var(--lw-text)]/50">{detail}</p> : null}
    </Reveal>
  );
}

export function RankList({
  items,
  accent,
  unit,
  compact = false,
}: {
  items: RankedItem[];
  accent: string;
  unit?: string;
  compact?: boolean;
}) {
  const max = Math.max(...items.map((item) => item.value), 1);
  return (
    <div className={compact ? 'space-y-1.5' : 'space-y-2'}>
      {items.map((item, index) => (
        <Reveal
          key={`${item.label}-${index}`}
          className="flex items-center gap-2.5 rounded-xl border border-[var(--lw-border)] bg-[var(--lw-surface-strong)] px-2.5 py-2"
        >
          <span
            className="flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[9px] font-black tabular-nums"
            style={{ backgroundColor: index === 0 ? accent : 'var(--lw-surface-strong)', color: index === 0 ? '#09090B' : 'var(--lw-text-soft)' }}
          >
            {String(index + 1).padStart(2, '0')}
          </span>
          <div className="min-w-0 flex-1">
            <p className={`truncate font-semibold text-[var(--lw-text)]/90 ${compact ? 'text-[11px]' : 'text-xs'}`}>{item.label}</p>
            <div className="mt-1 h-1 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
              <motion.div
                initial={{ width: 0 }}
                animate={{ width: `${safePercent((item.value / max) * 100)}%` }}
                transition={{ duration: 0.8, delay: 0.18 + index * 0.05, ease: [0.16, 1, 0.3, 1] }}
                className="h-full rounded-full"
                style={{ backgroundColor: accent }}
              />
            </div>
          </div>
          <span className="shrink-0 text-[9px] font-semibold tabular-nums text-[var(--lw-text)]/45">{rankValue(item.value, item.unit ?? unit)}</span>
        </Reveal>
      ))}
    </div>
  );
}

export function CircadianChart({ values, accent }: { values: number[]; accent: string }) {
  const max = Math.max(...values, 1);
  return (
    <Reveal>
      <div className="flex h-24 items-end gap-[3px]">
        {values.map((value, hour) => (
          <div key={hour} className="group flex h-full flex-1 flex-col justify-end">
            <motion.div
              initial={{ height: 0 }}
              animate={{ height: `${Math.max(4, (value / max) * 100)}%` }}
              transition={{ duration: 0.65, delay: 0.08 + hour * 0.012, ease: [0.16, 1, 0.3, 1] }}
              className="w-full rounded-t-[3px]"
              style={{
                background: `linear-gradient(to top, ${accent}bb, ${accent})`,
                opacity: value === 0 ? 0.18 : 0.45 + (value / max) * 0.55,
              }}
            />
          </div>
        ))}
      </div>
      <div className="mt-1.5 flex justify-between text-[8px] font-bold uppercase tracking-[0.12em] text-[var(--lw-text)]/35">
        <span>12a</span>
        <span>6a</span>
        <span>12p</span>
        <span>6p</span>
        <span>11p</span>
      </div>
    </Reveal>
  );
}

export function WeekBars({ values, accent }: { values: number[]; accent: string }) {
  const max = Math.max(...values, 1);
  const labels = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
  return (
    <Reveal>
      <div className="flex items-end gap-1.5">
        {values.map((value, index) => (
          <div key={`${labels[index]}-${index}`} className="flex flex-1 flex-col items-center gap-1">
            <div className="flex h-12 w-full items-end overflow-hidden rounded-md bg-[var(--lw-surface-strong)]">
              <motion.div
                initial={{ height: 0 }}
                animate={{ height: `${Math.max(5, (value / max) * 100)}%` }}
                transition={{ duration: 0.55, delay: 0.15 + index * 0.04 }}
                className="w-full rounded-md"
                style={{ backgroundColor: accent, opacity: value === 0 ? 0.25 : 1 }}
              />
            </div>
            <span className="text-[8px] font-bold text-[var(--lw-text)]/35">{labels[index]}</span>
          </div>
        ))}
      </div>
    </Reveal>
  );
}

export function SplitBar({
  leftLabel,
  leftValue,
  rightLabel,
  rightValue,
  leftColor,
  rightColor,
}: {
  leftLabel: string;
  leftValue: number;
  rightLabel: string;
  rightValue: number;
  leftColor: string;
  rightColor: string;
}) {
  const total = Math.max(leftValue + rightValue, 1);
  const leftPercent = safePercent((leftValue / total) * 100);
  return (
    <Reveal>
      <div className="flex items-center justify-between text-[10px] font-bold uppercase tracking-[0.14em]">
        <span style={{ color: leftColor }}>
          {leftLabel} · {formatNumber(leftPercent)}%
        </span>
        <span style={{ color: rightColor }}>
          {rightLabel} · {formatNumber(100 - leftPercent)}%
        </span>
      </div>
      <div className="mt-2 flex h-3 overflow-hidden rounded-full bg-[var(--lw-surface-strong)]">
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${leftPercent}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          style={{ backgroundColor: leftColor }}
        />
        <motion.div
          initial={{ width: 0 }}
          animate={{ width: `${100 - leftPercent}%` }}
          transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
          style={{ backgroundColor: rightColor }}
        />
      </div>
    </Reveal>
  );
}
