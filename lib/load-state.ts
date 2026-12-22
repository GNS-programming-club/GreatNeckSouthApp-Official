export type LoadState = 'ready' | 'loading' | 'failed';

type DownloadStatus = 'loading' | 'live' | 'cached' | 'unavailable';

export function loadStateFor(hasData: boolean, status: DownloadStatus): LoadState {
  if (hasData) {
    return 'ready';
  }

  if (status === 'loading') {
    return 'loading';
  }

  return status === 'live' ? 'ready' : 'failed';
}
