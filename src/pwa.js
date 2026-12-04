/* ===== PWA (csak az önálló, GitHub Pages-es oldalon: a build a fejlécbe teszi a window.__PWA jelzőt; az Artifactban nincs) =====
   A service worker (pwa/sw.js → sw.js) offline használatot ad; a telepítés (kezdőképernyőre) a böngésző promptjával vagy kézzel megy. */
'use strict';
const PWA = { on: !!window.__PWA, dp: null, ready: false, installed: false };
PWA.standalone = () => { try { return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true; } catch (e) { return false; } };
PWA.ios = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
PWA.install = async () => {
  if (!PWA.dp) return false;
  try { PWA.dp.prompt(); const r = await PWA.dp.userChoice; PWA.dp = null; return r.outcome === 'accepted'; } catch (e) { PWA.dp = null; return false; }
};
if (PWA.on) {
  window.addEventListener('beforeinstallprompt', e => { e.preventDefault(); PWA.dp = e; });
  window.addEventListener('appinstalled', () => { PWA.dp = null; PWA.installed = true; });
  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    const reg = () => navigator.serviceWorker.register('sw.js').catch(() => { });
    navigator.serviceWorker.ready.then(() => { PWA.ready = true; }).catch(() => { });
    if (document.readyState === 'complete') reg(); else window.addEventListener('load', reg);
  }
}
