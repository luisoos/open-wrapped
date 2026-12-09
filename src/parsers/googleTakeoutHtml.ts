export interface HtmlDiv {
  html: string;
  classes: string[];
}

export function extractDivsByClass(content: string, className: string): HtmlDiv[] {
  const divTags = /<div\b[^>]*>|<\/div\s*>/gi;
  const stack: Array<{ innerStart: number; classes: string[] }> = [];
  const matches: HtmlDiv[] = [];
  let match: RegExpExecArray | null;

  while ((match = divTags.exec(content))) {
    const tag = match[0];
    if (/^<\/div/i.test(tag)) {
      const current = stack.pop();
      if (current?.classes.includes(className)) {
        matches.push({
          html: content.slice(current.innerStart, match.index),
          classes: current.classes,
        });
      }
      continue;
    }

    const classValue = tag.match(/\bclass\s*=\s*(["'])(.*?)\1/i)?.[2] ?? '';
    stack.push({
      innerStart: divTags.lastIndex,
      classes: classValue.split(/\s+/).filter(Boolean),
    });
  }

  return matches;
}

export function decodeHtmlEntities(value: string): string {
  const named: Record<string, string> = {
    amp: '&',
    apos: "'",
    bull: '•',
    emsp: ' ',
    gt: '>',
    hellip: '…',
    lt: '<',
    nbsp: ' ',
    quot: '"',
  };

  return value.replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (entity, code: string) => {
    if (code.startsWith('#x')) {
      const point = Number.parseInt(code.slice(2), 16);
      return Number.isFinite(point) && point >= 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : entity;
    }
    if (code.startsWith('#')) {
      const point = Number.parseInt(code.slice(1), 10);
      return Number.isFinite(point) && point >= 0 && point <= 0x10ffff
        ? String.fromCodePoint(point)
        : entity;
    }
    return named[code.toLowerCase()] ?? entity;
  });
}

export function htmlToText(content: string): string {
  return decodeHtmlEntities(
    content
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/(?:p|pre|ul|ol|li|div|h[1-6])\s*>/gi, '\n')
      .replace(/<li\b[^>]*>/gi, '• ')
      .replace(/<[^>]*>/g, ''),
  )
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function formatHtmlAnswer(content: string): string {
  return decodeHtmlEntities(
    content
      .replace(/<!--[\s\S]*?-->/g, '')
      .replace(/<pre\b[^>]*>\s*<code\b[^>]*>/gi, '\n```\n')
      .replace(/<\/code>\s*<\/pre>/gi, '\n```\n')
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<\/p\s*>/gi, '\n\n')
      .replace(/<p\b[^>]*>/gi, '')
      .replace(/<li\b[^>]*>/gi, '\n• ')
      .replace(/<\/li\s*>/gi, '')
      .replace(/<\/(?:ul|ol)\s*>/gi, '\n')
      .replace(/<[^>]*>/g, ''),
  )
    .replace(/\u00a0/g, ' ')
    .replace(/[ \t]+\n/g, '\n')
    .replace(/\n{3,}/g, '\n\n')
    .trim();
}

export function parseGermanTakeoutTimestamp(value: string): string | null {
  const match = value
    .trim()
    .match(/^(\d{1,2})\.(\d{1,2})\.(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s+(MEZ|MESZ)$/i);
  if (!match) return null;

  const [, dayText, monthText, yearText, hourText, minuteText, secondText, zoneText] = match;
  const day = Number(dayText);
  const month = Number(monthText);
  const year = Number(yearText);
  const hour = Number(hourText);
  const minute = Number(minuteText);
  const second = Number(secondText);
  const localAsUtc = new Date(Date.UTC(year, month - 1, day, hour, minute, second));
  if (
    localAsUtc.getUTCFullYear() !== year ||
    localAsUtc.getUTCMonth() !== month - 1 ||
    localAsUtc.getUTCDate() !== day ||
    hour > 23 ||
    minute > 59 ||
    second > 59
  ) {
    return null;
  }

  const offsetHours = zoneText.toUpperCase() === 'MESZ' ? 2 : 1;
  return new Date(localAsUtc.getTime() - offsetHours * 60 * 60 * 1000).toISOString();
}

export function takeoutTimestampMatch(content: string): { text: string; index: number } | null {
  const timestampPattern =
    /\d{1,2}\.\d{1,2}\.\d{4},?\s+\d{1,2}:\d{2}:\d{2}\s+(?:MEZ|MESZ)\b/gi;
  const lineMatches = [
    ...content.matchAll(
      /((?:^|<br\s*\/?>)\s*)(\d{1,2}\.\d{1,2}\.\d{4},?\s+\d{1,2}:\d{2}:\d{2}\s+(?:MEZ|MESZ)\b)(?=\s*(?:<br\b|$))/gi,
    ),
  ];
  const lineMatch = lineMatches[0];
  if (lineMatch?.index !== undefined) {
    const prefix = lineMatch[1] ?? '';
    return {
      text: lineMatch[2] ?? '',
      index: lineMatch.index + prefix.length,
    };
  }

  const matches = [...content.matchAll(timestampPattern)];
  const match = matches.at(-1);
  return match && match.index !== undefined ? { text: match[0], index: match.index } : null;
}
