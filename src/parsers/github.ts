import type { ParserInput, ParserResult } from '../types/parsing';
import { asArray, isRecord, makeEvent, normalizeTimestamp, parseJson, repoNameFromUrl, toStringValue, toNumber } from './utils';

const ACCOUNT_TYPES = new Set([
  'repository',
  'pull_request',
  'issue',
  'issue_event',
  'commit_comment',
  'issue_comment',
]);

const REST_TYPES = new Set([
  'PushEvent',
  'PullRequestEvent',
  'PullRequestReviewEvent',
  'PullRequestReviewCommentEvent',
  'IssuesEvent',
  'IssueCommentEvent',
  'CreateEvent',
  'DeleteEvent',
  'ForkEvent',
  'WatchEvent',
  'ReleaseEvent',
  'CommitCommentEvent',
]);

function repoFor(row: Record<string, unknown>): string {
  const repo = row.repo;
  if (isRecord(repo) && typeof repo.name === 'string') return repo.name;
  const values = [row.repository, row.repo, row.pull_request, row.issue, row.commit_repository, row.url];
  for (const value of values) {
    const text = toStringValue(value);
    if (text) {
      const name = repoNameFromUrl(text);
      if (name !== 'unknown-repo') return name;
    }
  }
  return 'unknown-repo';
}

function summary(value: unknown, max = 90): string {
  const text = toStringValue(value).replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function detectGithub(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (
    /github|repositories|pull_requests|pullrequest|issue_events|issue_comments|commit_comments|issues/.test(filename)
  ) {
    return true;
  }
  const rows = asArray(parseJson(input.content));
  return rows.some((row) => {
    if (!isRecord(row)) return false;
    const type = toStringValue(row.type);
    if (ACCOUNT_TYPES.has(type) || REST_TYPES.has(type)) return true;
    return 'created_at' in row && ('repository' in row || 'repo' in row) && 'url' in row;
  });
}

export function parseGithub(input: ParserInput): ParserResult | null {
  if (!detectGithub(input)) return null;
  const rows = asArray(parseJson(input.content));
  const events: ParserResult['events'] = [];
  let malformed = 0;

  rows.forEach((row, index) => {
    if (!isRecord(row)) {
      malformed += 1;
      return;
    }
    const timestamp = normalizeTimestamp(row.created_at ?? row.timestamp ?? row.date ?? row.updated_at);
    if (!timestamp) {
      malformed += 1;
      return;
    }
    const type = toStringValue(row.type);
    const repo = repoFor(row);
    const title = summary(row.title ?? row.message ?? row.body) || type || 'GitHub activity';
    const payload = isRecord(row.payload) ? row.payload : {};
    let commits = 0;
    let prs = 0;
    let eventType = type || 'event';
    let eventTitle = title;

    if (type === 'repository') {
      eventType = 'repository';
      eventTitle = `Created ${repo}`;
    } else if (type === 'pull_request' || type === 'PullRequestEvent') {
      eventType = 'pull_request';
      prs = 1;
      eventTitle = `Pull request: ${title}`;
    } else if (type === 'issue' || type === 'IssuesEvent') {
      eventType = 'issue';
      eventTitle = `Issue: ${title}`;
    } else if (type === 'issue_event') {
      eventType = 'issue_event';
      eventTitle = `${toStringValue(row.event) || 'Issue'} · ${repo}`;
    } else if (type === 'commit_comment' || type === 'CommitCommentEvent') {
      eventType = 'commit_comment';
      eventTitle = `Commit comment: ${summary(row.body, 60)}`;
    } else if (type === 'issue_comment' || type === 'IssueCommentEvent') {
      eventType = 'issue_comment';
      eventTitle = `Comment: ${summary(row.body, 60)}`;
    } else if (type === 'PushEvent') {
      eventType = 'push';
      const commitList = payload.commits;
      commits = Array.isArray(commitList) ? commitList.length : toNumber(payload.size ?? row.size);
      eventTitle = `Pushed ${commits} commit${commits === 1 ? '' : 's'} to ${repo}`;
    } else if (type === 'CreateEvent') {
      eventType = 'create';
      eventTitle = `Created ${toStringValue(payload.ref_type) || 'ref'} in ${repo}`;
    } else if (type === 'DeleteEvent') {
      eventType = 'delete';
      eventTitle = `Deleted ${toStringValue(payload.ref_type) || 'ref'} in ${repo}`;
    } else if (type === 'ForkEvent') {
      eventType = 'fork';
      eventTitle = `Forked ${repo}`;
    } else if (type === 'WatchEvent') {
      eventType = 'star';
      eventTitle = `Starred ${repo}`;
    } else if (type === 'ReleaseEvent') {
      eventType = 'release';
      const release = isRecord(payload.release) ? payload.release : isRecord(row.release) ? row.release : {};
      eventTitle = `Released ${toStringValue(release.tag_name) || repo}`;
    }

    events.push(
      makeEvent(
        'github',
        'coding',
        timestamp,
        {
          title: eventTitle || 'GitHub activity',
          subtitle: repo,
          value: commits || prs || 1,
          meta: {
            repo,
            eventType,
            commits,
            prs,
            action: toStringValue(row.action ?? row.event),
            commitMessages: Array.isArray(payload.commits)
              ? payload.commits
                  .map((commit) => (isRecord(commit) ? summary(commit.message, 60) : ''))
                  .filter(Boolean)
                  .join(' | ')
                  .slice(0, 200)
              : '',
          },
        },
        index,
      ),
    );
  });

  const warnings: string[] = [];
  if (malformed) warnings.push(`Skipped ${malformed} malformed GitHub records.`);
  return { events, warnings };
}
