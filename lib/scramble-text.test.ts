import assert from 'node:assert/strict';
import { test } from 'node:test';

import { scrambleText } from './scramble-text.ts';

const pickHash = () => '#';

test('nothing revealed scrambles every letter but keeps the spaces', () => {
  assert.equal(scrambleText('Go to Home', 0, pickHash), '## ## ####');
});

test('revealed letters show the real text and the rest stay scrambled', () => {
  assert.equal(scrambleText('Go to Home', 4, pickHash), 'Go t# ####');
});

test('revealing every letter returns the real text', () => {
  assert.equal(scrambleText('Go to Home', 10, pickHash), 'Go to Home');
});
