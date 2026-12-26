import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

const SOURCE_FOLDERS = ['app', 'components', 'hooks', 'contexts', 'lib', 'constants'];
const ICON_COMPONENT = join('components', 'ui', 'icon.tsx');

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);

    if (entry.isDirectory()) {
      return sourceFiles(path);
    }

    return /\.tsx?$/.test(entry.name) ? [path] : [];
  });
}

test('every icon goes through the shared icon that VoiceOver skips', () => {
  const filesUsingRawIcons = SOURCE_FOLDERS.flatMap(sourceFiles).filter(
    (path) =>
      path !== ICON_COMPONENT && /from '@expo\/vector-icons/.test(readFileSync(path, 'utf8'))
  );

  assert.deepEqual(filesUsingRawIcons, []);
});
