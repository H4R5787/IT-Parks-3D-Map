const CHUNK_RELOAD_KEY = 'campus3d_chunk_reload_at';
const CHUNK_RELOAD_COOLDOWN_MS = 30_000;

const CHUNK_ERROR_PATTERNS = [
  /failed to fetch dynamically imported module/i,
  /importing a module script failed/i,
  /error loading dynamically imported module/i,
  /loading chunk [\w-]+ failed/i,
  /unable to preload css/i,
];

export function isChunkLoadError(err: unknown): boolean {
  const message =
    err instanceof Error
      ? err.message
      : typeof err === 'string'
        ? err
        : '';
  return CHUNK_ERROR_PATTERNS.some((pattern) => pattern.test(message));
}

function wait(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms);
  });
}

/**
 * Retry a dynamic import on transient network or CDN hiccups before failing.
 */
export async function withChunkRetry<T>(
  loader: () => Promise<T>,
  retries = 1,
  delayMs = 350
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 0; attempt <= retries; attempt += 1) {
    try {
      return await loader();
    } catch (err) {
      lastError = err;
      if (attempt < retries) {
        await wait(delayMs * (attempt + 1));
      }
    }
  }
  throw lastError;
}

export function buildFreshReloadUrl(href: string, now = Date.now()): string {
  try {
    const url = new URL(href);
    url.searchParams.set('_r', String(now));
    return url.toString();
  } catch {
    return href;
  }
}

/**
 * Force a cache-bypassing reload so stale HTML tabs pick up current asset hashes.
 */
export function forceFreshReload(): void {
  if (typeof window === 'undefined') return;
  window.location.replace(buildFreshReloadUrl(window.location.href));
}

/**
 * Auto-reload at most once per cooldown window after a Vite chunk preload failure.
 * Returns true if a reload was initiated.
 */
export function triggerFreshReloadOnce(now = Date.now()): boolean {
  if (typeof window === 'undefined') return false;
  try {
    const lastRaw = window.sessionStorage.getItem(CHUNK_RELOAD_KEY);
    const lastTs = lastRaw ? Number(lastRaw) : 0;
    if (Number.isFinite(lastTs) && lastTs > 0 && now - lastTs < CHUNK_RELOAD_COOLDOWN_MS) {
      return false;
    }
    window.sessionStorage.setItem(CHUNK_RELOAD_KEY, String(now));
  } catch {
    // If sessionStorage is blocked, avoid automatic reload loops.
    return false;
  }
  forceFreshReload();
  return true;
}

/**
 * Clear any temporary reload query parameter from the address bar after boot.
 */
export function clearReloadQueryParam(): void {
  if (typeof window === 'undefined') return;
  try {
    const url = new URL(window.location.href);
    if (!url.searchParams.has('_r')) return;
    url.searchParams.delete('_r');
    window.history.replaceState(null, '', url.toString());
  } catch {
    // Ignore history API restrictions.
  }
}
