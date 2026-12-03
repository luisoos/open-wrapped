import JSZip from 'jszip';
import { parseInput } from '../parsers/registry';
import { fnv1a } from '../parsers/utils';
import type { UnifiedEvent, ParseFileResult } from '../types/events';
import type { ParseProgress, WorkerFile } from './messages';

export interface ParseAggregate {
  events: UnifiedEvent[];
  results: ParseFileResult[];
  warnings: string[];
}

function isZip(bytes: Uint8Array | undefined): boolean {
  return !!bytes && bytes.length > 3 && bytes[0] === 0x50 && bytes[1] === 0x4b && (bytes[2] === 0x03 || bytes[2] === 0x05 || bytes[2] === 0x07);
}

function isGzip(bytes: Uint8Array | undefined): boolean {
  return !!bytes && bytes.length > 2 && bytes[0] === 0x1f && bytes[1] === 0x8b;
}

function decode(bytes: Uint8Array): string {
  return new TextDecoder('utf-8', { fatal: false }).decode(bytes);
}

async function decompressGzip(bytes: Uint8Array): Promise<Uint8Array> {
  if (typeof DecompressionStream === 'undefined') {
    throw new Error('Gzip decompression is not supported in this browser.');
  }
  const stream = new Blob([bytes as BlobPart]).stream().pipeThrough(new DecompressionStream('gzip'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function untar(bytes: Uint8Array): Promise<WorkerFile[]> {
  const files: WorkerFile[] = [];
  let offset = 0;
  while (offset + 512 <= bytes.length) {
    const header = bytes.subarray(offset, offset + 512);
    let empty = true;
    for (let i = 0; i < 512; i += 1) {
      if (header[i] !== 0) {
        empty = false;
        break;
      }
    }
    if (empty) break;
    const cstring = (start: number, length: number): string => {
      let end = start;
      while (end < start + length && header[end] !== 0) end += 1;
      return new TextDecoder().decode(header.subarray(start, end)).trim();
    };
    const name = `${cstring(0, 100)}${cstring(345, 155)}`;
    const typeFlag = String.fromCharCode(header[156]);
    const size = Number.parseInt(cstring(124, 12) || '0', 8) || 0;
    const dataStart = offset + 512;
    const data = bytes.subarray(dataStart, dataStart + size);
    if (name && (typeFlag === '0' || typeFlag === '\0' || typeFlag === '')) {
      files.push({ name, content: decode(data), bytes: new Uint8Array(data) });
    }
    offset = dataStart + Math.ceil(size / 512) * 512;
  }
  return files;
}

async function expandArchives(files: WorkerFile[], onProgress?: (progress: ParseProgress) => void, depth = 0): Promise<WorkerFile[]> {
  if (depth > 3) throw new Error('Archive nesting limit exceeded.');
  const expanded: WorkerFile[] = [];
  for (const file of files) {
    if (isZip(file.bytes)) {
      onProgress?.({ phase: 'extracting', percent: 8, currentFile: file.name, message: 'Opening ZIP archive' });
      const zip = await JSZip.loadAsync(file.bytes as Uint8Array);
      const entries = Object.values(zip.files).filter((entry) => !entry.dir);
      const inner: WorkerFile[] = [];
      for (const entry of entries) {
        const data = await entry.async('uint8array');
        inner.push({
          name: `${file.name}/${entry.name.split('/').pop() || entry.name}`,
          content: decode(data),
          bytes: data,
        });
      }
      expanded.push(...(await expandArchives(inner, onProgress, depth + 1)));
      continue;
    }
    if (isGzip(file.bytes) || /\.tar\.gz$|\.tgz$/i.test(file.name)) {
      onProgress?.({ phase: 'extracting', percent: 8, currentFile: file.name, message: 'Opening TAR.GZ archive' });
      const unpacked = await untar(await decompressGzip(file.bytes as Uint8Array));
      const inner = unpacked.map((entry) => ({ ...entry, name: `${file.name}/${entry.name.split('/').pop() || entry.name}` }));
      expanded.push(...(await expandArchives(inner, onProgress, depth + 1)));
      continue;
    }
    expanded.push(file);
  }
  return expanded;
}

/** Shared by the Web Worker and the Vitest suite so archive handling has one implementation. */
export async function parseFiles(
  files: WorkerFile[],
  onProgress?: (progress: ParseProgress) => void,
): Promise<ParseAggregate> {
  onProgress?.({ phase: 'reading', percent: 0, message: `${files.length} file${files.length === 1 ? '' : 's'} selected` });
  const expanded = await expandArchives(files, onProgress);
  const events: UnifiedEvent[] = [];
  const results: ParseFileResult[] = [];
  const warnings: string[] = [];

  for (let index = 0; index < expanded.length; index += 1) {
    const file = expanded[index];
    onProgress?.({
      phase: 'parsing',
      percent: Math.round((index / Math.max(expanded.length, 1)) * 100),
      currentFile: file.name,
      message: `Parsing ${file.name.split('/').pop()}`,
    });
    const result = await parseInput({ filename: file.name, content: file.content, bytes: file.bytes });
    const offset = events.length;
    const fileHash = fnv1a(result.filename);
    events.push(
      ...result.events.map((event, eventIndex) => ({
        ...event,
        id: `${event.id}-${fileHash}-${offset + eventIndex}`,
      })),
    );
    results.push({
      filename: result.filename,
      source: result.source,
      eventCount: result.eventCount,
      warnings: result.warnings,
    });
    if (result.warnings.length) warnings.push(`${result.filename}: ${result.warnings.join(' ')}`);
    onProgress?.({
      phase: 'parsing',
      percent: Math.round(((index + 1) / Math.max(expanded.length, 1)) * 100),
      currentFile: file.name,
    });
  }

  onProgress?.({ phase: 'done', percent: 100, message: `${events.length} events normalized` });
  return { events, results, warnings };
}
