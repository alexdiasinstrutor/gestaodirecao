const APP_CACHE_VERSION = '2026-12-13-cache-v3';
const APP_CACHE_VERSION_KEY = 'agd_app_cache_version';

/** Limpa apenas caches de recursos; preserva sessão, dados locais e Outbox. */
export async function invalidateStaleAppCache(): Promise<void> {
  if (typeof window === 'undefined') return;
  let currentVersion = '';
  try {
    currentVersion = window.localStorage.getItem(APP_CACHE_VERSION_KEY) || '';
  } catch {
    // Continua o boot se o storage estiver bloqueado.
  }
  if (currentVersion === APP_CACHE_VERSION) return;

  try {
    if ('caches' in window) {
      const cacheNames = await window.caches.keys();
      await Promise.all(cacheNames.map((name) => window.caches.delete(name)));
    }
    if ('serviceWorker' in navigator) {
      const regs = await navigator.serviceWorker.getRegistrations();
      await Promise.all(regs.map((r) => r.update().catch(() => {})));
    }
  } catch (error) {
    console.warn('[AppCache] Falha ao limpar cache de recursos:', error);
  }

  try {
    window.localStorage.setItem(APP_CACHE_VERSION_KEY, APP_CACHE_VERSION);
  } catch {
    // Não interrompe a aplicação por falha de persistência do marcador.
  }
}
