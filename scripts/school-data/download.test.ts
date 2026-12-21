import assert from 'node:assert/strict';
import { test } from 'node:test';

import { readBodyWithinLimit } from './download.ts';

function streamOf(...chunks: number[]): ReadableStream<Uint8Array> {
  return new ReadableStream({
    start(controller) {
      for (const size of chunks) {
        controller.enqueue(new Uint8Array(size));
      }

      controller.close();
    },
  });
}

test('returns the whole body when it fits under the limit', async () => {
  const body = await readBodyWithinLimit(new Response(new Uint8Array([1, 2, 3])), 3);
  assert.deepEqual([...body], [1, 2, 3]);
});

test('rejects a body whose declared length is over the limit before reading it', async () => {
  const response = new Response(streamOf(1), { headers: { 'content-length': '11' } });
  await assert.rejects(readBodyWithinLimit(response, 10), /larger than 10 bytes/);
});

test('rejects a body that grows past the limit while streaming without a declared length', async () => {
  const response = new Response(streamOf(6, 6));
  await assert.rejects(readBodyWithinLimit(response, 10), /larger than 10 bytes/);
});
