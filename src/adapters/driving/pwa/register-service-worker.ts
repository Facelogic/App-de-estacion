/**
 * Installs the service worker (public/sw.js) so the station opens without internet. Only in the
 * built app: in development it would serve stale files.
 */
export function registerServiceWorker(): void {
  if (!import.meta.env.PROD || !('serviceWorker' in navigator)) return;
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js').catch(() => {
      // Without a service worker the station still works online.
    });
  });
}
