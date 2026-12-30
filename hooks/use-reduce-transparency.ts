import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useReduceTransparency() {
  const [isReduceTransparencyEnabled, setReduceTransparencyEnabled] = useState(false);

  useEffect(() => {
    AccessibilityInfo.isReduceTransparencyEnabled().then(setReduceTransparencyEnabled);
    const subscription = AccessibilityInfo.addEventListener(
      'reduceTransparencyChanged',
      setReduceTransparencyEnabled
    );

    return () => subscription.remove();
  }, []);

  return isReduceTransparencyEnabled;
}
