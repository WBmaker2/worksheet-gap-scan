/**
 * Registers the lightweight app-shell Service Worker for PWA offline support.
 * Only registers in production builds (or non-dev origins) to avoid interfering with Vite HMR.
 */
export function registerPwaServiceWorker(): void {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
  if (import.meta.env.DEV) return;

  window.addEventListener('load', () => {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {
      // Silently ignore registration issues on restricted origins
    });
  });
}
