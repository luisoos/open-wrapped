import type { CSSProperties } from 'react';
import type { UnifiedEvent } from '../types/events';

interface ActivityHeatmapProps {
  /** Raw events (preferred). */
  events?: UnifiedEvent[];
  /** Fallback: activity counts per hour of day (0..23). */
  hourHeatmap?: number[];
  /** Total sessions, used when falling back to hourHeatmap. */
  sessions?: number;
  accent: string;
  className?: string;
}

/** GitHub-style contribution heatmap: 7 weekdays x 52 weeks of the year. */
export function ActivityHeatmap({
  events,
  hourHeatmap,
  sessions: sessionsProp,
  accent,
  className,
}: ActivityHeatmapProps) {
  const counts = new Map<string, number>();
  let max = 0;
  let totalSessions = 0;

  const isoDate = (value: string): Date | null => {
    const date = new Date(value);
    return Number.isNaN(date.getTime()) ? null : date;
  };
  const dateKey = (date: Date): string =>
    `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

  if (events?.length) {
    for (const event of events) {
      const date = isoDate(event.timestamp);
      if (!date) continue;
      const key = dateKey(date);
      const next = (counts.get(key) ?? 0) + 1;
      counts.set(key, next);
      if (next > max) max = next;
    }
    totalSessions = events.length;
  } else if (hourHeatmap) {
    totalSessions = sessionsProp ?? hourHeatmap.reduce((sum, v) => sum + v, 0);
    // Coarse weekly distribution from the hourly pattern.
    for (let week = 0; week < 52; week += 1) {
      for (let weekday = 0; weekday < 7; weekday += 1) {
        const base =
          weekday < 5
            ? hourHeatmap.slice(8, 18).reduce((sum, v) => sum + v, 0) / 10
            : hourHeatmap.slice(18).reduce((sum, v) => sum + v, 0) / 6;
        const raw = base * (totalSessions / 52 / 7);
        const level = raw === 0 ? 0 : Math.min(4, Math.ceil((raw / Math.max(totalSessions / 52 / 7, 0.01)) * 4));
        counts.set(`${week}-${weekday}`, level);
      }
    }
  }

  const year = new Date().getFullYear();
  const yearStart = new Date(year, 0, 1);
  const yearEnd = new Date(year + 1, 0, 0);

  const dayCoords = new Map<string, { week: number; weekday: number }>();
  let maxWeek = 0;
  for (let d = new Date(yearStart); d <= yearEnd; d.setDate(d.getDate() + 1)) {
    const day = new Date(d);
    const weekday = (day.getDay() + 6) % 7;
    const startWeekday = (yearStart.getDay() + 6) % 7;
    const days = Math.floor((day.getTime() - yearStart.getTime()) / 86400000);
    const week = Math.floor((days + startWeekday) / 7);
    if (week > maxWeek) maxWeek = week;
    dayCoords.set(dateKey(day), { week, weekday });
  }

  const cellSize = 6;
  const gap = 1;
  const weeks = maxWeek + 1;
  const width = weeks * (cellSize + gap) + gap;
  const height = 7 * (cellSize + gap) + gap;

  const levels = ['#0e0e11', `${accent}22`, `${accent}66`, `${accent}bb`, accent];
  const weekdayLabels = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];

  const getLevel = (key: string): number => {
    if (events?.length) {
      const count = counts.get(key) ?? 0;
      return count === 0 ? 0 : Math.min(4, Math.ceil((count / Math.max(max, 1)) * 4));
    }
    return counts.get(key) ?? 0;
  };

  const styleFor = (level: number): CSSProperties => ({ fill: levels[level] });

  return (
    <div className={className}>
      <div className="flex items-end gap-1 mb-2 text-[8px] font-bold uppercase tracking-[0.14em] text-[var(--lw-text)]/45">
        {levels.slice(1).map((color, index) => (
          <div key={index} className="flex h-2 w-2 items-center justify-center rounded" style={{ backgroundColor: color }} />
        ))}
        <span className="text-[8px] font-bold tracking-[0.1em]">mehr activity</span>
      </div>
      <div className="w-full overflow-hidden">
        <svg
          width={width}
          height={height}
          viewBox={`0 0 ${width} ${height}`}
          role="img"
          aria-label="Jahres-Aktivitäts-Heatmap"
          style={{ display: 'block', maxWidth: '100%', height: 'auto' }}
          className={className}
        >
        <g>
          {weekdayLabels.map((label, weekday) => (
            <text
              key={label}
              x={-5}
              y={weekday * (cellSize + gap) + gap + cellSize / 2 + 3}
              textAnchor="end"
              fill="var(--lw-text-soft)"
              fontSize="8"
              fontWeight="600"
            >
              {label}
            </text>
          ))}
        </g>
        {[...dayCoords.entries()].map(([key, { week, weekday }]) => {
          const level = getLevel(key);
          const x = week * (cellSize + gap) + gap;
          const y = weekday * (cellSize + gap) + gap;
          return (
            <rect
              key={key}
              x={x}
              y={y}
              width={cellSize}
              height={cellSize}
              rx={2}
              style={styleFor(level)}
            />
          );
        })}
      </svg>
      </div>
      <p className="mt-1.5 text-[8px] text-[var(--lw-text)]/40">
        {totalSessions} Ereignisse · Spitze: {max} an einem Tag
      </p>
    </div>
  );
}
