export function formatNumber(value: number, maximumFractionDigits = 0): string {
  return value.toLocaleString('en-US', { maximumFractionDigits });
}

export function formatHours(hours: number): string {
  if (!Number.isFinite(hours)) return '0';
  return hours.toLocaleString('en-US', { maximumFractionDigits: hours >= 100 ? 0 : 1 });
}

export function formatCompact(value: number): string {
  if (value >= 1_000_000) return `${(value / 1_000_000).toLocaleString('en-US', { maximumFractionDigits: 1 })}M`;
  if (value >= 1_000) return `${(value / 1_000).toLocaleString('en-US', { maximumFractionDigits: 1 })}k`;
  return formatNumber(value);
}

export function hourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 am';
  if (normalized === 12) return '12 pm';
  return normalized < 12 ? `${normalized} am` : `${normalized - 12} pm`;
}

export function weekdayShort(index: number): string {
  return ['M', 'T', 'W', 'T', 'F', 'S', 'S'][index] ?? '';
}

export function rankValue(value: number, unit?: string): string {
  if (unit === 'hours') {
    if (value < 1) return `${Math.round(value * 60)} min`;
    return `${formatNumber(value, 1)} h`;
  }
  if (unit === 'plays' || unit === 'videos' || unit === 'sessions' || unit === 'events' || unit === 'mentions') {
    return `${formatNumber(value)} ${unit}`;
  }
  return formatNumber(value, 1);
}

export function safePercent(value: number): number {
  return Math.max(0, Math.min(100, Number.isFinite(value) ? value : 0));
}
