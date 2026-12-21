import { execFile } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { promisify } from 'node:util';

import { decideIssueAction, ISSUE_LABEL, type OpenIssue } from './attention-issue.ts';

const LABEL_COLOR = 'B60205';
const LABEL_DESCRIPTION = 'The hourly school data job needs a person';
const runCommand = promisify(execFile);

async function gh(args: string[]): Promise<string> {
  const { stdout } = await runCommand('gh', args);

  return stdout;
}

async function readAttentionFile(path: string): Promise<string | null> {
  try {
    return await readFile(path, 'utf8');
  } catch (error) {
    if ((error as NodeJS.ErrnoException).code === 'ENOENT') {
      return null;
    }

    throw error;
  }
}

async function listOpenIssues(): Promise<OpenIssue[]> {
  await gh([
    'label',
    'create',
    ISSUE_LABEL,
    '--color',
    LABEL_COLOR,
    '--description',
    LABEL_DESCRIPTION,
    '--force',
  ]);
  const output = await gh([
    'issue',
    'list',
    '--label',
    ISSUE_LABEL,
    '--state',
    'open',
    '--json',
    'number,body,comments',
    '--limit',
    '20',
  ]);

  return JSON.parse(output) as OpenIssue[];
}

async function syncAttentionIssue(attentionPath: string): Promise<void> {
  const attention = await readAttentionFile(attentionPath);
  const openIssues = attention === null ? [] : await listOpenIssues();
  const action = decideIssueAction(attention, openIssues);

  switch (action.kind) {
    case 'none':
      console.log(
        attention === null ? 'The publisher wrote no attention file' : 'Issue up to date'
      );
      break;

    case 'create':
      await gh([
        'issue',
        'create',
        '--title',
        action.title,
        '--label',
        ISSUE_LABEL,
        '--body',
        action.body,
      ]);
      console.log('Opened a school-data issue');
      break;

    case 'comment':
      await gh(['issue', 'comment', String(action.issueNumber), '--body', action.body]);
      console.log(`Commented on issue #${action.issueNumber}`);
      break;

    case 'close':
      await gh(['issue', 'close', String(action.issueNumber), '--comment', action.comment]);
      console.log(`Closed issue #${action.issueNumber}`);
      break;
  }
}

const attentionPath = process.env.ATTENTION_FILE?.trim();

if (!attentionPath) {
  console.error('ATTENTION_FILE is not set');
  process.exitCode = 2;
} else {
  await syncAttentionIssue(attentionPath);
}
