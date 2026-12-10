/**
 * Attaches Cache-Control headers for mobile/PWA HTTP caching alongside Express ETag support.
 */
export function cacheControl({
  publicCache = false,
  maxAgeSeconds = 60,
  staleWhileRevalidate = 30,
} = {}) {
  return (_req, res, next) => {
    if (!publicCache) {
      res.set('Cache-Control', 'no-store');
    } else {
      res.set(
        'Cache-Control',
        `public, max-age=${maxAgeSeconds}, stale-while-revalidate=${staleWhileRevalidate}`
      );
    }
    next();
  };
}
