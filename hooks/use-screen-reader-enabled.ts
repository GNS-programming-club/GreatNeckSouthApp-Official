import { useEffect, useState } from 'react';
import { AccessibilityInfo } from 'react-native';

export function useScreenReaderEnabled() {
  const [isScreenReaderEnabled, setIsScreenReaderEnabled] = useState(false);

  useEffect(() => {
    let isMounted = true;

    AccessibilityInfo.isScreenReaderEnabled().then((isEnabled) => {
      if (isMounted) {
        setIsScreenReaderEnabled(isEnabled);
      }
    });

    const subscription = AccessibilityInfo.addEventListener(
      'screenReaderChanged',
      setIsScreenReaderEnabled
    );

    return () => {
      isMounted = false;
      subscription.remove();
    };
  }, []);

  return isScreenReaderEnabled;
}
