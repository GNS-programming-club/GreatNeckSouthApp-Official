import { useIsFocused } from 'expo-router';
import { useSyncExternalStore } from 'react';

import { appCrashOverride, type CrashableScreen, shouldForceCrash } from '@/lib/crash-override';

export function useForcedCrash(screen: CrashableScreen) {
  const picked = useSyncExternalStore(appCrashOverride.subscribe, appCrashOverride.get);
  const isFocused = useIsFocused();

  if (shouldForceCrash({ picked, screen, isFocused })) {
    throw new Error(`Test Scenarios crashed the ${screen} screen on purpose.`);
  }
}
