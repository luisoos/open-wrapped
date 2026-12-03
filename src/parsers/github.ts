import type { ParserInput, ParserResult } from '../types/parsing';
import { asArray, isRecord, makeEvent, normalizeTimestamp, parseJson, repoNameFromUrl, toStringValue, toNumber } from './utils';

const ACCOUNT_TYPES = new Set([
  'repository',
  'pull_request',
  'issue',
  'issue_event',
  'commit_comment',
  'issue_comment',
  'release',
  'discussion',
  'discussion_comment',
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
  'DiscussionEvent',
  'CommitCommentEvent',
]);

function isExtractedCommit(row: Record<string, unknown>): boolean {
  return 'sha' in row && 'repo' in row && 'date' in row && ('message' in row || 'author' in row);
}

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

function commitRepoFor(row: Record<string, unknown>): string {
  const value = toStringValue(row.repo).trim();
  return /^[^/\s]+\/[^/\s]+$/.test(value) ? value : repoFor(row);
}

function summary(value: unknown, max = 90): string {
  const text = toStringValue(value).replace(/\s+/g, ' ').trim();
  if (!text) return '';
  return text.length > max ? `${text.slice(0, max - 1)}…` : text;
}

export function detectGithub(input: ParserInput): boolean {
  const filename = input.filename.toLowerCase();
  if (
    /github|repositories|pull_requests|pullrequest|issues|issue_events|issue_comments|commit_comments|commits|releases|discussions/.test(
      filename,
    )
  ) {
    return true;
  }
  const rows = asArray(parseJson(input.content));
  return rows.some((row) => {
    if (!isRecord(row)) return false;
    const type = toStringValue(row.type);
    if (ACCOUNT_TYPES.has(type) || REST_TYPES.has(type) || isExtractedCommit(row)) return true;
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
    const extractedCommit = isExtractedCommit(row);
    const type = toStringValue(row.type);
    const repo = extractedCommit ? commitRepoFor(row) : repoFor(row);
    const title = summary(row.title ?? row.message ?? row.body ?? row.name) || type || 'GitHub activity';
    const payload = isRecord(row.payload) ? row.payload : {};
    let commits = 0;
    let prs = 0;
    let eventType = type || 'event';
    let eventTitle = title;

    if (extractedCommit) {
      eventType = 'commit';
      commits = 1;
      eventTitle = `Commit: ${summary(row.message, 70)}`;
    } else if (type === 'repository') {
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
    } else if (type === 'release' || type === 'ReleaseEvent') {
      eventType = 'release';
      const release = isRecord(payload.release) ? payload.release : isRecord(row.release) ? row.release : row;
      eventTitle = `Released ${summary(release.tag_name ?? release.name, 60) || repo}`;
    } else if (type === 'discussion' || type === 'discussion_comment' || type === 'DiscussionEvent') {
      eventType = 'discussion';
      eventTitle = `Discussion: ${summary(row.title ?? row.body, 70) || repo}`;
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
    }

    const commitMessages = Array.isArray(payload.commits)
      ? payload.commits
          .map((commit) => (isRecord(commit) ? summary(commit.message, 60) : ''))
          .filter(Boolean)
          .join(' | ')
          .slice(0, 200)
      : extractedCommit
        ? summary(row.message, 60)
        : '';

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
            kind: eventType,
            repo,
            eventType,
            commits,
            prs,
            sha: extractedCommit ? summary(row.sha, 40) : '',
            author: extractedCommit ? summary(row.author, 60) : '',
            action: toStringValue(row.action ?? row.event),
            commitMessages,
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
