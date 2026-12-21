import { ATTENTION_HEADING } from './attention.ts';

export type OpenIssue = { number: number; body: string; comments: { body: string }[] };

export type IssueAction =
  | { kind: 'none' }
  | { kind: 'create'; title: string; body: string }
  | { kind: 'comment'; issueNumber: number; body: string }
  | { kind: 'close'; issueNumber: number; comment: string };

export const ISSUE_LABEL = 'school-data';
export const ISSUE_TITLE = 'School data: the A/B day letters need human attention';
const CLOSING_COMMENT =
  'The latest "Publish school data" action did not find anything that needs a person, and so this issue is closed. A new issue will open if that changes in the future.';

function normalized(text: string): string {
  return text.replace(/\r\n/g, '\n').trim();
}

function latestPostedProblem(issue: OpenIssue): string | null {
  const posted = [issue.body, ...issue.comments.map((comment) => comment.body)].filter((text) =>
    normalized(text).startsWith(ATTENTION_HEADING)
  );

  return posted.at(-1) ?? null;
}

export function decideIssueAction(
  attentionFileText: string | null,
  openIssues: OpenIssue[]
): IssueAction {
  if (attentionFileText === null) {
    return { kind: 'none' };
  }

  const issue = [...openIssues].sort((first, second) => first.number - second.number)[0];
  const attention = normalized(attentionFileText);

  if (attention === '') {
    return issue
      ? { kind: 'close', issueNumber: issue.number, comment: CLOSING_COMMENT }
      : { kind: 'none' };
  }

  if (!issue) {
    return { kind: 'create', title: ISSUE_TITLE, body: attentionFileText };
  }

  const posted = latestPostedProblem(issue);

  if (posted !== null && normalized(posted) === attention) {
    return { kind: 'none' };
  }

  return { kind: 'comment', issueNumber: issue.number, body: attentionFileText };
}
