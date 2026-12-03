import type { ParserInput, ParserResult } from '../types/parsing';
import { csvRecords, makeEvent, normalizeTimestamp, toNumber, toStringValue } from './utils';

const APP_NAMES: Record<string, string> = {
  'com.apple.safari': 'Safari',
  'com.microsoft.vscode': 'VS Code',
  'com.spotify.client': 'Spotify',
  'com.tinyspeck.slackmacgap': 'Slack',
  'com.apple.mobilesms': 'Messages',
  'com.burbn.instagram': 'Instagram',
  'com.google.ios.youtube': 'YouTube',
  'com.apple.mobilechrome': 'Chrome',
  'com.google.chrome': 'Chrome',
  'com.apple.firefox': 'Firefox',
  'org.mozilla.firefox': 'Firefox',
  'com.apple.terminal': 'Terminal',
  'com.apple.systempreferences': 'System Settings',
  'com.apple.finder': 'Finder',
  'com.apple.mail': 'Mail',
  'com.apple.calendar': 'Calendar',
  'com.apple.notes': 'Notes',
  'com.apple.reminders': 'Reminders',
  'com.apple.photos': 'Photos',
  'com.apple.music': 'Apple Music',
  'com.apple.podcasts': 'Podcasts',
  'com.apple.tv': 'Apple TV',
  'com.apple.appstore': 'App Store',
  'com.apple.itunes': 'iTunes',
  'com.apple.dt.xcode': 'Xcode',
  'com.apple.developerxcode': 'Xcode',
  'com.apple.screensharing': 'Screen Sharing',
  'com.apple.activitymonitor': 'Activity Monitor',
  'com.apple.preview': 'Preview',
  'com.apple.textedit': 'TextEdit',
  'com.apple.quicktimeplayerx': 'QuickTime',
  'com.apple shortcutes': 'Shortcuts',
  'com.apple.shortcuts': 'Shortcuts',
  'com.apple.faceTime': 'FaceTime',
  'com.apple.facetime': 'FaceTime',
  'com.apple.stocks': 'Stocks',
  'com.apple.weather': 'Weather',
  'com.apple.maps': 'Maps',
  'com.apple.safari technology preview': 'Safari Technology Preview',
  'com.microsoft.teams': 'Microsoft Teams',
  'com.microsoft.edgemac': 'Edge',
  'com.microsoft.excel': 'Excel',
  'com.microsoft.word': 'Word',
  'com.microsoft.powerpoint': 'PowerPoint',
  'com.microsoft.onenote.mac': 'OneNote',
  'com.microsoft.outlook': 'Outlook',
  'com.discord.app': 'Discord',
  'com.hnc.discord': 'Discord',
  'com.slack.client': 'Slack',
  'com.facebook.facebook': 'Facebook',
  'com.facebook.fbui.groupgraf': 'Facebook',
  'com.facebook.orca': 'Messenger',
  'com.zhiliaoapp.musically': 'TikTok',
  'com.tiktok.tiktok': 'TikTok',
  'com.snapchat.snapchat': 'Snapchat',
  'com.twitter.twittermacos': 'X / Twitter',
  'com.twitter.ios': 'X / Twitter',
  'com.reddit.reddit': 'Reddit',
  'com.whatsapp.whatsapp': 'WhatsApp',
  'com.whatsapp': 'WhatsApp',
  'com.linkedin.linkedin': 'LinkedIn',
  'com.pinterest.pinterest': 'Pinterest',
  'com.netflix.netflix': 'Netflix',
  'com.amazon.aiv.amazonvideoiphoneapp': 'Prime Video',
  'com.google.android.youtube': 'YouTube',
  'com.google.youtube': 'YouTube',
  'com.google.chromecast': 'Chromecast',
  'com.google.gmail': 'Gmail',
  'com.google.googleplus': 'Google',
  'com.google.drive': 'Google Drive',
  'com.google.gdocs': 'Google Docs',
  'com.google.sheets': 'Google Sheets',
  'com.google.android.gm': 'Gmail',
  'com.google.ios.gmail': 'Gmail',
  'com.google.ios.google_drive': 'Google Drive',
  'com.notion.desktop': 'Notion',
  'com.notion.idb': 'Notion',
  'com.obsproject.obs-studio': 'OBS Studio',
  'com.figma.desktop': 'Figma',
  'com.linear.linear': 'Linear',
  'com.github.desktop': 'GitHub Desktop',
  'com.jetbrains.goland': 'GoLand',
  'com.jetbrains.pycharm': 'PyCharm',
  'com.jetbrains.webstorm': 'WebStorm',
  'com.jetbrains.intellij': 'IntelliJ IDEA',
  'com.sublimetext.4': 'Sublime Text',
  'com.googlecode.iterm2': 'iTerm2',
  'io.github.alacritty': 'Alacritty',
  'com.healthgrounds.myfitnesspal': 'MyFitnessPal',
  'com.strava.strava': 'Strava',
  'com.nike.nike': 'Nike',
  'com.fitx.app': 'FitX',
  'de.fitx.fitxapp': 'FitX',
};

export function appNameFromBundle(bundleId: string): string {
  if (!bundleId) return 'Unknown app';
  const key = bundleId.toLowerCase();
  if (APP_NAMES[key]) return APP_NAMES[key];

  const ignored = new Set(['com', 'org', 'net', 'io', 'de', 'app', 'apps']);
  const segments = bundleId.split('.').filter((part) => part && !ignored.has(part.toLowerCase()));
  const meaningful = segments.length ? segments[segments.length - 1] : bundleId;
  const words = meaningful
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[-_+]+/g, ' ')
    .replace(/([a-z])([0-9])/g, '$1 $2')
    .split(/\s+/)
    .filter(Boolean)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1));
  const result = words.join(' ').trim();
  if (!result) return 'Unknown app';
  if (result.length > 32) return `${result.slice(0, 30)}…`;
  return result;
}

export function isScreentimeHeader(content: string): boolean {
  const firstLine = content.split(/\r?\n/, 1)[0]?.toLowerCase() ?? '';
  return (
    firstLine.includes('start_time') &&
    firstLine.includes('end_time') &&
    firstLine.includes('duration_sec') &&
    firstLine.includes('app_bundle_id')
  );
}

export function detectScreentime(input: ParserInput): boolean {
  if (/screentime|screen.?time|app.?usage/.test(input.filename.toLowerCase())) return true;
  return isScreentimeHeader(input.content);
}

export function parseScreentime(input: ParserInput): ParserResult | null {
  if (!detectScreentime(input)) return null;
  const records = csvRecords(input.content);
  const events: ParserResult['events'] = [];
  let malformed = 0;

  records.forEach((record, index) => {
    const timestamp = normalizeTimestamp(record.start_time);
    const durationSec = toNumber(record.duration_sec);
    const bundleId = toStringValue(record.app_bundle_id);
    if (!timestamp || !bundleId || !Number.isFinite(durationSec) || durationSec <= 0) {
      malformed += 1;
      return;
    }
    const deviceId = toStringValue(record.device_id);
    const device = deviceId ? 'iPhone' : 'Mac';
    const app = appNameFromBundle(bundleId);
    events.push(
      makeEvent(
        'screentime',
        'screentime',
        timestamp,
        {
          title: app,
          subtitle: `${device} · ${durationSec >= 60 ? `${Math.round(durationSec / 60)} min` : `${Math.round(durationSec)} sec`}`,
          durationSec,
          meta: {
            bundleId,
            device,
            deviceId,
            app,
          },
        },
        index,
      ),
    );
  });

  const warnings: string[] = [];
  if (malformed) warnings.push(`Skipped ${malformed} malformed screen-time rows.`);
  warnings.push(`Detected ${events.filter((event) => event.meta?.device === 'iPhone').length} iPhone sessions.`);
  return { events, warnings };
}
