import assert from 'node:assert/strict';
import { test } from 'node:test';

import { decideIssueAction } from './attention-issue.ts';
import { ATTENTION_HEADING } from './attention.ts';

const firstProblem = `${ATTENTION_HEADING}\n\n- No A/B day letters are published.\n`;
const secondProblem = `${ATTENTION_HEADING}\n\n- The PDF and the calendar disagree.\n`;

test('leaves the issues alone when the publisher never decided', () => {
  const action = decideIssueAction(null, [{ number: 7, body: firstProblem, comments: [] }]);
  assert.deepEqual(action, { kind: 'none' });
});

test('opens an issue when attention is needed and none is open', () => {
  const action = decideIssueAction(firstProblem, []);
  assert.equal(action.kind, 'create');
  assert.equal(action.kind === 'create' && action.body, firstProblem);
});

test('stays quiet when the open issue already says the same thing', () => {
  const action = decideIssueAction(firstProblem, [{ number: 7, body: firstProblem, comments: [] }]);
  assert.deepEqual(action, { kind: 'none' });
});

test('comments on the open issue when the problem text changed', () => {
  const action = decideIssueAction(secondProblem, [
    { number: 7, body: firstProblem, comments: [] },
  ]);
  assert.deepEqual(action, { kind: 'comment', issueNumber: 7, body: secondProblem });
});

test('compares against the latest problem text posted in a comment', () => {
  const action = decideIssueAction(secondProblem, [
    { number: 7, body: firstProblem, comments: [{ body: secondProblem }] },
  ]);
  assert.deepEqual(action, { kind: 'none' });
});

test('ignores a person comment when comparing the problem text', () => {
  const action = decideIssueAction(firstProblem, [
    { number: 7, body: firstProblem, comments: [{ body: 'I will download it tomorrow.' }] },
  ]);
  assert.deepEqual(action, { kind: 'none' });
});

test('ignores line-ending whitespace differences when comparing the problem text', () => {
  const action = decideIssueAction(firstProblem, [
    { number: 7, body: firstProblem.trim().replace(/\n/g, '\r\n'), comments: [] },
  ]);
  assert.deepEqual(action, { kind: 'none' });
});

test('closes the open issue when attention is no longer needed', () => {
  const action = decideIssueAction('', [{ number: 7, body: firstProblem, comments: [] }]);
  assert.equal(action.kind === 'close' && action.issueNumber, 7);
});

test('does nothing when attention is not needed and no issue is open', () => {
  const action = decideIssueAction('\n', []);
  assert.deepEqual(action, { kind: 'none' });
});

test('acts on the oldest open issue when several are open', () => {
  const action = decideIssueAction(secondProblem, [
    { number: 12, body: firstProblem, comments: [] },
    { number: 7, body: firstProblem, comments: [] },
  ]);
  assert.equal(action.kind === 'comment' && action.issueNumber, 7);
});
