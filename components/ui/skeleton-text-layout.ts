import type { TextStyle, ViewStyle } from 'react-native';

export type LineBox = {
  x: number;
  y: number;
  width: number;
  height: number;
};

export type BarBox = {
  left: number;
  top: number;
  width: number;
  height: number;
};

const PLATFORM_DEFAULT_FONT_SIZE = 14;

const SLOT_KEYS = new Set<string>([
  'flex',
  'flexGrow',
  'flexShrink',
  'flexBasis',
  'alignSelf',
  'width',
  'minWidth',
  'maxWidth',
  'margin',
  'marginTop',
  'marginBottom',
  'marginLeft',
  'marginRight',
  'marginHorizontal',
  'marginVertical',
  'marginStart',
  'marginEnd',
  'position',
  'top',
  'right',
  'bottom',
  'left',
]);

export function splitTextStyle(style: TextStyle): { slot: ViewStyle; text: TextStyle } {
  const slot: Record<string, unknown> = {};
  const text: Record<string, unknown> = {};

  for (const [key, value] of Object.entries(style)) {
    if (SLOT_KEYS.has(key)) {
      slot[key] = value;
    } else {
      text[key] = value;
    }
  }

  return { slot: slot as ViewStyle, text: text as TextStyle };
}

export function lineBars(
  lines: readonly LineBox[],
  numberOfLines: number,
  fontSize: number | undefined
): BarBox[] {
  const glyphHeight = fontSize ?? PLATFORM_DEFAULT_FONT_SIZE;

  return lines
    .slice(0, numberOfLines)
    .filter((line) => line.width > 0)
    .map((line) => {
      const height = Math.min(glyphHeight, line.height);

      return {
        left: line.x,
        top: line.y + (line.height - height) / 2,
        width: line.width,
        height,
      };
    });
}
