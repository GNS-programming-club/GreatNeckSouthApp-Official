export type LoadState = 'ready' | 'loading' | 'failed';

type DownloadStatus = 'loading' | 'live' | 'cached' | 'unavailable';

export function loadStateFor(
  hasData: boolean,
  status: DownloadStatus,
  isRefreshing: boolean
): LoadState {
  if (hasData) {
    return 'ready';
  }

  if (status === 'loading') {
    return 'loading';
  }

  if (status === 'live') {
    return 'ready';
  }

  return isRefreshing ? 'loading' : 'failed';
}
