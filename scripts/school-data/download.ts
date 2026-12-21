function tooLarge(maximumBytes: number): Error {
  return new Error(`download larger than ${maximumBytes} bytes`);
}

export async function readBodyWithinLimit(
  response: Response,
  maximumBytes: number
): Promise<Uint8Array> {
  const declaredLength = Number(response.headers.get('content-length'));

  if (declaredLength > maximumBytes) {
    await response.body?.cancel();
    throw tooLarge(maximumBytes);
  }

  const chunks: Uint8Array[] = [];
  let receivedBytes = 0;

  const reader = response.body?.getReader();

  while (reader) {
    const { done, value } = await reader.read();

    if (done) {
      break;
    }

    receivedBytes += value.byteLength;

    if (receivedBytes > maximumBytes) {
      await reader.cancel();
      throw tooLarge(maximumBytes);
    }

    chunks.push(value);
  }

  const body = new Uint8Array(receivedBytes);
  let offset = 0;

  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.byteLength;
  }

  return body;
}
