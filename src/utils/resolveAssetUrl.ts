/**
 * Resolve a file located in `public/` relative to Vite's base path and current URL.
 * Handles root hosting, GitHub Pages subpaths, and URLs with or without trailing slashes.
 */
export function resolvePublicAssetUrl(filename: string): string {
  const cleanName = filename.replace(/^\/+/, '');
  if (typeof window === 'undefined') {
    return `./${cleanName}`;
  }
  const base = import.meta.env.BASE_URL || './';
  const normalizedBase = base.endsWith('/') ? base : `${base}/`;
  try {
    const loc = new URL(window.location.href);
    const hasExtension = /\.[a-z0-9]+$/i.test(loc.pathname);
    const dirHref =
      loc.pathname.endsWith('/') || hasExtension
        ? loc.href
        : `${loc.origin}${loc.pathname}/${loc.search}${loc.hash}`;
    return new URL(`${normalizedBase}${cleanName}`, dirHref).href;
  } catch {
    return `./${cleanName}`;
  }
}
