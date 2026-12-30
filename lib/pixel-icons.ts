import type { IconName } from '@/components/ui/icon';

import type { ResolvedTheme } from './theme-modes.ts';

export const PIXEL_FONT_FAMILY = 'pixelart-icons-font';

export const PIXEL_GLYPHS = {
  bell: 0xeab4,
  'book-open': 0xeabc,
  brush: 0xead5,
  calendar: 0xeaed,
  'chevron-left': 0xeb14,
  'chevron-right': 0xeb16,
  'circle-question': 0xeb24,
  clock: 0xeb2f,
  close: 0xeb30,
  code: 0xeb35,
  coffee: 0xeb37,
  'external-link': 0xeb8e,
  flag: 0xeba0,
  'grid-3x3': 0xebda,
  heart: 0xebe7,
  home: 0xebea,
  link: 0xec5f,
  map: 0xec7d,
  'map-pin': 0xec7b,
  message: 0xec93,
  minus: 0xec9a,
  moon: 0xeca1,
  plus: 0xecd8,
  search: 0xed18,
  send: 0xed1e,
  'settings-cog': 0xed24,
  sliders: 0xed3d,
  square: 0xed6c,
  'square-alert': 0xed5a,
  star: 0xed6d,
  sun: 0xed7d,
  tools: 0xedba,
  undo: 0xedcb,
  users: 0xede1,
  'warning-diamond': 0xedf6,
} as const;

export type PixelIconName = keyof typeof PIXEL_GLYPHS;

const PIXEL_ICON_FOR_FEATHER: Partial<Record<IconName, PixelIconName>> = {
  'alert-circle': 'square-alert',
  'alert-triangle': 'warning-diamond',
  bell: 'bell',
  'book-open': 'book-open',
  calendar: 'calendar',
  'chevron-left': 'chevron-left',
  'chevron-right': 'chevron-right',
  clock: 'clock',
  code: 'code',
  coffee: 'coffee',
  droplet: 'brush',
  'external-link': 'external-link',
  flag: 'flag',
  grid: 'grid-3x3',
  heart: 'heart',
  'help-circle': 'circle-question',
  home: 'home',
  link: 'link',
  map: 'map',
  'map-pin': 'map-pin',
  'message-square': 'message',
  minus: 'minus',
  moon: 'moon',
  navigation: 'send',
  plus: 'plus',
  'rotate-ccw': 'undo',
  search: 'search',
  settings: 'settings-cog',
  sliders: 'sliders',
  square: 'square',
  star: 'star',
  sun: 'sun',
  tool: 'tools',
  users: 'users',
  x: 'close',
};

export function pixelIconFor(featherName: IconName): PixelIconName | undefined {
  return PIXEL_ICON_FOR_FEATHER[featherName];
}

export function drawsPixelIcons(theme: ResolvedTheme): boolean {
  return theme === 'classic';
}
