import Feather from '@expo/vector-icons/Feather';
import createIconSet from '@expo/vector-icons/createIconSet';
import React from 'react';

import { useTheme } from '@/contexts/theme-context';
import { drawsPixelIcons, PIXEL_FONT_FAMILY, PIXEL_GLYPHS, pixelIconFor } from '@/lib/pixel-icons';

const PixelIcon = createIconSet(
  PIXEL_GLYPHS,
  PIXEL_FONT_FAMILY,
  require('pixelarticons/fonts/pixelart-icons-font.ttf')
);

export type IconName = React.ComponentProps<typeof Feather>['name'];

export default function Icon({ name, ...props }: React.ComponentProps<typeof Feather>) {
  const { actualTheme } = useTheme();
  const pixelName = drawsPixelIcons(actualTheme) ? pixelIconFor(name) : undefined;

  if (pixelName) {
    return (
      <PixelIcon
        {...props}
        name={pixelName}
        accessible={false}
        accessibilityElementsHidden
        importantForAccessibility="no-hide-descendants"
      />
    );
  }

  return (
    <Feather
      {...props}
      name={name}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
