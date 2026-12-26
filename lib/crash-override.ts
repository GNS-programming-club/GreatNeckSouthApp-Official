export type CrashableScreen = 'none' | 'home' | 'calendar' | 'settings' | 'tools';

export type CrashOverride = {
  get: () => CrashableScreen;
  set: (screen: CrashableScreen) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createCrashOverride(): CrashOverride {
  let crashingScreen: CrashableScreen = 'none';
  const listeners = new Set<() => void>();

  return {
    get: () => crashingScreen,
    set: (screen) => {
      if (crashingScreen === screen) {
        return;
      }

      crashingScreen = screen;
      listeners.forEach((listener) => listener());
    },
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const appCrashOverride = createCrashOverride();

type ForcedCrashCheck = {
  picked: CrashableScreen;
  screen: CrashableScreen;
  isFocused: boolean;
};

export function shouldForceCrash({ picked, screen, isFocused }: ForcedCrashCheck) {
  return isFocused && picked === screen;
}
