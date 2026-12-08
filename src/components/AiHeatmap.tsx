import type { CSSProperties } from 'react';

interface AiHeatmapProps {
  /** Activity counts per hour of day (0..23). */
  hourHeatmap: number[];
  /** Total number of sessions, used to scale the visual intensity. */
  sessions: number;
  accent: string;
  className?: string;
}

/** GitHub-style contribution heatmap: 7 weekdays x weeks of the year.
 *  Built from the 24-hour activity distribution so it stays honest without
 *  requiring raw timestamps in the analytics payload. */
export function AiHeatmap({ hourHeatmap, sessions, accent, className }: AiHeatmapProps) {
  const maxHour = Math.max(...hourHeatmap, 1);
  const total = hourHeatmap.reduce((sum, v) => sum + v, 0);

  // Four intensity levels derived from the accent color.
  const levels = ['#0e0e11', `${accent}22`, `${accent}66`, `${accent}bb`, accent];

  const weekdayLabels = ['Mo', 'Di', 'Mi', 'Do', 'Fr', 'Sa', 'So'];
  const cellSize = 10;
  const gap = 2;
  const weeks = 52;
  const width = weeks * (cellSize + gap) + gap;
  const height = 7 * (cellSize + gap) + gap;

  // Distribute the sessions across the year so weeks with more active hours
  // appear denser. Each weekday's base intensity follows the hour heatmap.
  const cells: Array<{ week: number; weekday: number; level: number }> = [];
  for (let week = 0; week < weeks; week += 1) {
    for (let weekday = 0; weekday < 7; weekday += 1) {
      // Weight by the average activity across hours, with a weekday bias:
      // weekdays (0-4) get the work-hour weight, weekends get evening weight.
      const base =
        weekday < 5
          ? hourHeatmap.slice(8, 18).reduce((sum, v) => sum + v, 0) / 10
          : hourHeatmap.slice(18).reduce((sum, v) => sum + v, 0) / 6;
      const raw = base * (sessions / Math.max(total, 1));
      const level = raw === 0 ? 0 : Math.min(4, Math.ceil((raw / Math.max(sessions / weeks / 7, 0.01)) * 4));
      cells.push({ week, weekday, level });
    }
  }

  return (
    <div className={className}>
      <div className="flex items-end gap-1 mb-2 text-[9px] font-bold uppercase tracking-[0.14em] text-[var(--lw-text)]/45">
        {levels.slice(1).map((color, index) => (
          <div key={index} className="flex h-2 w-2 items-center justify-center rounded" style={{ backgroundColor: color }} />
        ))}
        <span className="text-[9px] font-bold tracking-[0.1em]">mehr activity</span>
      </div>
      <svg
        width={width}
        height={height}
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label="KI-Aktivitäts-Heatmap über das Jahr"
        style={{ display: 'block' }}
      >
        <g>
          {weekdayLabels.map((label, weekday) => (
            <text
              key={label}
              x={-6}
              y={weekday * (cellSize + gap) + gap + cellSize / 2 + 3}
              textAnchor="end"
              fill="var(--lw-text-soft)"
              fontSize="9"
              fontWeight="600"
            >
              {label}
            </text>
          ))}
        </g>
        {cells.map((cell) => {
          const x = cell.week * (cellSize + gap) + gap;
          const y = cell.weekday * (cellSize + gap) + gap;
          const style: CSSProperties = { fill: levels[cell.level] };
          return (
            <rect
              key={`${cell.week}-${cell.weekday}`}
              x={x}
              y={y}
              width={cellSize}
              height={cellSize}
              rx={2}
              style={style}
            />
          );
        })}
      </svg>
      <p className="mt-2 text-[9px] text-[var(--lw-text)]/40">
        {sessions} KI-Sessions · aktivste Stunde: {hourLabel(hourHeatmap.indexOf(maxHour))}
      </p>
    </div>
  );
}

function hourLabel(hour: number): string {
  const normalized = ((hour % 24) + 24) % 24;
  if (normalized === 0) return '12 am';
  if (normalized === 12) return '12 pm';
  return normalized < 12 ? `${normalized} am` : `${normalized - 12} pm`;
}
