import type { ParserInput, ParserResult } from '../types/parsing';
import { makeEvent, normalizeTimestamp, parseCsv, toNumber } from './utils';

type ZeppMode = 'sport' | 'sleep' | 'activity' | null;

const SPORT_TYPES: Record<string, string> = {
  '1': 'Outdoor Running',
  '2': 'Running',
  '3': 'Cycling',
  '4': 'Swimming',
  '5': 'Indoor Cycling',
  '6': 'Running',
  '7': 'Walking',
  '8': 'Indoor Walking',
  '9': 'Outdoor Cycling',
  '10': 'Indoor Cycling',
  '11': 'Skiing',
  '12': 'Snowboarding',
  '13': 'Basketball',
  '14': 'Soccer',
  '15': 'Tennis',
  '16': 'Freestyle Training',
  '17': 'Table Tennis',
  '18': 'Volleyball',
  '19': 'Yoga',
  '20': 'Pilates',
  '21': 'Strength Training',
  '22': 'HIIT',
  '23': 'Dancing',
  '52': 'Strength Training',
  '223': 'Gym / Indoor Training',
};

const GENERIC_WORKOUT = 'General Workout';

function headersOf(row: string[]): string[] {
  return row.map((cell) => cell.trim().toLowerCase());
}

function recordOf(headers: string[], cells: string[]): Record<string, string> {
  const record: Record<string, string> = {};
  headers.forEach((header, index) => {
    record[header] = cells[index] ?? '';
  });
  return record;
}

function modeForHeaders(headers: string[]): ZeppMode {
  if (headers.includes('sporttime(s)') && (headers.includes('starttime') || headers.includes('type'))) return 'sport';
  if (headers.includes('deepsleeptime') && headers.includes('shallowSleepTime'.toLowerCase())) return 'sleep';
  if (headers.includes('steps') && headers.includes('date')) return 'activity';
  return null;
}

export function detectZepp(input: ParserInput): boolean {
  if (/amazfit|zepp|mi.?fit/.test(input.filename.toLowerCase())) return true;
  return parseCsv(input.content).some((row) => modeForHeaders(headersOf(row)) !== null);
}

export function parseZepp(input: ParserInput): ParserResult | null {
  if (!detectZepp(input)) return null;
  const rows = parseCsv(input.content);
  const events: ParserResult['events'] = [];
  let mode: ZeppMode = null;
  let headers: string[] = [];
  let malformed = 0;

  rows.forEach((cells) => {
    const candidate = headersOf(cells);
    const detected = modeForHeaders(candidate);
    if (detected) {
      mode = detected;
      headers = candidate;
      return;
    }
    if (!mode) {
      malformed += 1;
      return;
    }
    const record = recordOf(headers, cells);
    const index = events.length;

    if (mode === 'sport') {
      const timestamp = normalizeTimestamp(record.starttime ?? record.starttimeutc ?? record.date);
      const durationSec = toNumber(record['sporttime(s)'] ?? record.duration ?? record.sporttime);
      if (!timestamp || durationSec <= 0) {
        malformed += 1;
        return;
      }
      const typeCode = String(record.type ?? '').trim();
      const workout = SPORT_TYPES[typeCode] ?? GENERIC_WORKOUT;
      events.push(
        makeEvent(
          'zepp',
          'fitness',
          timestamp,
          {
            title: workout,
            subtitle: `${Math.round(durationSec / 60)} min · ${Math.round(toNumber(record['calories(kcal)']))} kcal`,
            durationSec,
            value: durationSec,
            meta: {
              typeCode,
              workout,
              calories: Math.round(toNumber(record['calories(kcal)'])),
              distanceMeters: toNumber(record['distance(m)']),
              source: 'zepp-sport',
            },
          },
          index,
        ),
      );
      return;
    }

    if (mode === 'sleep') {
      const dateText = String(record.date ?? '').trim();
      const startText = String(record.start ?? '').trim();
      const stopText = String(record.stop ?? '').trim();
      const phaseMinutes =
        toNumber(record.deepsleeptime) +
        toNumber(record.shallowsleeptime) +
        toNumber(record.remtime) +
        toNumber(record.waketime);
      let durationSec = phaseMinutes * 60;
      if (durationSec <= 0 && startText && stopText) {
        const start = normalizeTimestamp(startText);
        const stop = normalizeTimestamp(stopText);
        if (start && stop) durationSec = Math.max(0, (new Date(stop).getTime() - new Date(start).getTime()) / 1000);
      }
      const timestamp = normalizeTimestamp(startText || dateText);
      if (!timestamp || durationSec <= 0 || durationSec > 24 * 3600) {
        malformed += 1;
        return;
      }
      events.push(
        makeEvent(
          'zepp',
          'sleep',
          timestamp,
          {
            title: 'Sleep',
            subtitle: `${(durationSec / 3600).toFixed(1)} h`,
            durationSec,
            value: durationSec,
            meta: {
              date: dateText,
              deepMinutes: toNumber(record.deepsleeptime),
              shallowMinutes: toNumber(record.shallowsleeptime),
              remMinutes: toNumber(record.remtime),
              wakeMinutes: toNumber(record.waketime),
              source: 'zepp-sleep',
            },
          },
          index,
        ),
      );
      return;
    }

    const timestamp = normalizeTimestamp(record.date);
    const steps = toNumber(record.steps);
    if (!timestamp || steps <= 0) {
      malformed += 1;
      return;
    }
    events.push(
      makeEvent(
        'zepp',
        'fitness',
        timestamp,
        {
          title: 'Daily steps',
          subtitle: `${Math.round(steps).toLocaleString('en-US')} steps`,
          value: steps,
          meta: {
            steps,
            distance: toNumber(record.distance),
            runDistance: toNumber(record.rundistance),
            calories: toNumber(record.calories),
            source: 'zepp-activity',
          },
        },
        index,
      ),
    );
  });

  const warnings: string[] = [];
  if (malformed) warnings.push(`Skipped ${malformed} malformed Zepp rows or section headers.`);
  return { events, warnings };
}
