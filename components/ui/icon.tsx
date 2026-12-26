import Feather from '@expo/vector-icons/Feather';
import React from 'react';

export type IconName = React.ComponentProps<typeof Feather>['name'];

export default function Icon(props: React.ComponentProps<typeof Feather>) {
  return (
    <Feather
      {...props}
      accessible={false}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
    />
  );
}
