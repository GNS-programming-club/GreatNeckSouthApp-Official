import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { test } from 'node:test';

import { drawsPixelIcons, PIXEL_GLYPHS, pixelIconFor } from './pixel-icons.ts';

const SOURCE_FOLDERS = ['app', 'components', 'hooks', 'contexts', 'lib', 'constants'];
const FEATHER_GLYPH_MAP = join(
  'node_modules',
  '@expo',
  'vector-icons',
  'build',
  'vendor',
  'react-native-vector-icons',
  'glyphmaps',
  'Feather.json'
);
const PIXEL_FONT_STYLESHEET = join(
  'node_modules',
  'pixelarticons',
  'fonts',
  'pixelart-icons-font.css'
);
const PIXEL_ICON_MAP = join('lib', 'pixel-icons.ts');
const FEATHER_ONLY_ICONS = ['maximize'];

function sourceFiles(folder: string): string[] {
  return readdirSync(folder, { withFileTypes: true }).flatMap((entry) => {
    const path = join(folder, entry.name);

    if (entry.isDirectory()) {
      return sourceFiles(path);
    }

    return /\.tsx?$/.test(entry.name) && !entry.name.endsWith('.test.ts') ? [path] : [];
  });
}

function featherNamesInSource(): string[] {
  const featherGlyphs = JSON.parse(readFileSync(FEATHER_GLYPH_MAP, 'utf8')) as Record<
    string,
    number
  >;
  const quotedWords = SOURCE_FOLDERS.flatMap(sourceFiles)
    .filter((path) => path !== PIXEL_ICON_MAP)
    .flatMap((path) =>
      [...readFileSync(path, 'utf8').matchAll(/['"]([a-z0-9-]+)['"]/g)].map((match) => match[1])
    );

  return [...new Set(quotedWords)].filter((word) => word in featherGlyphs).sort();
}

function featherNamesWithoutPixelIcon(): string[] {
  return featherNamesInSource().filter(
    (name) =>
      pixelIconFor(name as Parameters<typeof pixelIconFor>[0]) === undefined &&
      !FEATHER_ONLY_ICONS.includes(name)
  );
}

function installedFontCodepointsFor(names: string[]): Record<string, number> {
  const stylesheet = readFileSync(PIXEL_FONT_STYLESHEET, 'utf8');
  const codepoints = new Map(
    [
      ...stylesheet.matchAll(
        /\.pixelart-icons-font-([a-z0-9-]+)::before \{ content: "\\([0-9a-f]+)"/g
      ),
    ].map((match) => [match[1], parseInt(match[2], 16)])
  );

  return Object.fromEntries(names.map((name) => [name, codepoints.get(name) ?? -1]));
}

test('every Feather icon the app names has a pixel icon or is marked Feather-only', () => {
  assert.deepEqual(featherNamesWithoutPixelIcon(), []);
});

test('each pixel glyph points at the character the installed pixelarticons font draws', () => {
  assert.deepEqual(installedFontCodepointsFor(Object.keys(PIXEL_GLYPHS)), PIXEL_GLYPHS);
});

test('the settings gear draws as the pixel cog', () => {
  assert.equal(pixelIconFor('settings'), 'settings-cog');
});

test('the show-whole-map icon stays Feather because pixelarticons has no four-corner glyph', () => {
  assert.equal(pixelIconFor('maximize'), undefined);
});

test('the Classic theme draws pixel icons', () => {
  assert.equal(drawsPixelIcons('classic'), true);
});

test('the Light theme keeps Feather icons', () => {
  assert.equal(drawsPixelIcons('light'), false);
});
