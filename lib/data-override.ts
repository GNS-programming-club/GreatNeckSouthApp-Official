export type ForcedDataMode = 'normal' | 'loading' | 'failed';

export type DataSource = 'schoolData' | 'lunch';

export type DataOverrides = Readonly<Record<DataSource, ForcedDataMode>>;

export type DataOverride = {
  get: () => DataOverrides;
  set: (source: DataSource, mode: ForcedDataMode) => void;
  subscribe: (listener: () => void) => () => void;
};

export function createDataOverride(): DataOverride {
  let overrides: DataOverrides = { schoolData: 'normal', lunch: 'normal' };
  const listeners = new Set<() => void>();

  const notify = () => listeners.forEach((listener) => listener());

  return {
    get: () => overrides,
    set: (source, mode) => {
      if (overrides[source] === mode) {
        return;
      }

      overrides = { ...overrides, [source]: mode };
      notify();
    },
    subscribe: (listener) => {
      listeners.add(listener);

      return () => {
        listeners.delete(listener);
      };
    },
  };
}

export const appDataOverride = createDataOverride();
