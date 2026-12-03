import type { ParserInput, ParserResult } from '../types/parsing';
import { asArray, isRecord, makeEvent, normalizeTimestamp, parseJson, toNumber, toStringValue } from './utils';

export function detectSpotify(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (/streaminghistory|spotify/.test(filename)) return true;
  const rows = asArray(parseJson(input.content));
  return rows.some(
    (row) =>
      isRecord(row) &&
      (('endTime' in row && 'msPlayed' in row) ||
        ('ts' in row && 'ms_played' in row) ||
        ('master_metadata_track_name' in row && 'master_metadata_album_artist_name' in row)),
  );
}

export function parseSpotify(input: ParserInput): ParserResult | null {
  if (!detectSpotify(input)) return null;
  const rows = asArray(parseJson(input.content));
  const events: ParserResult['events'] = [];
  let skipped = 0;
  let malformed = 0;

  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      malformed += 1;
      return;
    }
    const extended = 'ms_played' in row || 'ts' in row || 'master_metadata_track_name' in row;
    const timestamp = normalizeTimestamp(
      extended ? row.ts ?? row.endTime ?? row.timestamp : row.endTime ?? row.ts ?? row.timestamp,
    );
    const msPlayed = toNumber(extended ? row.ms_played ?? row.msPlayed : row.msPlayed ?? row.ms_played);
    const durationSec = msPlayed / 1000;
    if (!timestamp || !Number.isFinite(durationSec) || durationSec <= 0) {
      malformed += 1;
      return;
    }
    if (durationSec < 30) {
      skipped += 1;
      return;
    }
    const title =
      toStringValue(
        extended ? row.master_metadata_track_name ?? row.trackName ?? row.track_name : row.trackName ?? row.track_name,
      ) || 'Unknown track';
    const artist =
      toStringValue(
        extended
          ? row.master_metadata_album_artist_name ?? row.artistName ?? row.artist_name
          : row.artistName ?? row.artist_name,
      ) || 'Unknown artist';

    events.push(
      makeEvent(
        'spotify',
        'music',
        timestamp,
        {
          title,
          subtitle: artist,
          durationSec: Math.round(durationSec * 10) / 10,
          meta: {
            artist,
            album: toStringValue(extended ? row.master_metadata_album_name ?? row.albumName : row.albumName),
            format: extended ? 'extended' : 'standard',
          },
        },
        index,
      ),
    );
  });

  const warnings: string[] = [];
  if (skipped) warnings.push(`Ignored ${skipped} skips shorter than 30 seconds.`);
  if (malformed) warnings.push(`Skipped ${malformed} malformed listening records.`);
  return { events, warnings };
}
