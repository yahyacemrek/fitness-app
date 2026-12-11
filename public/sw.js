/*
 * FitTakip service worker: uygulama dosyalarını (HTML, JS, CSS, ikonlar) önbellekte tutar,
 * internet yokken de uygulama açılır. Kullanıcı verisi zaten localStorage'da; burada tutulmaz.
 *
 * - Sayfa (index.html): önce ağ, ağ yoksa önbellek. İnternet varken her açılışta yeni sürüm gelir.
 * - assets/ altındaki derlenmiş dosyalar: adlarında içerik özeti (hash) var, değişmez; önce önbellek.
 * - Diğer dosyalar (manifest, ikonlar): önce ağ, ağ yoksa önbellek.
 * - Başka sitelere giden istekler (Google Fonts) karışılmaz; çevrimdışıyken sistem fontu kullanılır.
 */
const CACHE = 'fittakip-v1';
const STATIC = ['manifest.json', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];

// index.html'in yüklediği derlenmiş dosyalar: src="./assets/index-abc123.js", href="./assets/index-def456.css"
const assetsIn = (html) => [...new Set([...html.matchAll(/(?:src|href)="(?:\.\/|\/)?(assets\/[^"]+)"/g)].map((m) => m[1]))];

// Yönlendirmeyle gelmiş yanıt önbellekten sayfa olarak verilirse Safari hata verir; sade kopyasını sakla
const plain = async (res) => (res.redirected ? new Response(await res.blob(), { status: res.status, headers: res.headers }) : res);

/** Yeni index.html'i sakla, yüklediği dosyaları önbelleğe al, eski sürümün dosyalarını sil */
async function saveShell(cache, res) {
  const html = await res.clone().text();
  await cache.put('./', await plain(res));
  const keep = assetsIn(html);
  await Promise.all(keep.map(async (a) => (await cache.match(a)) || cache.add(a).catch(() => {})));
  for (const req of await cache.keys()) {
    const path = new URL(req.url).pathname;
    if (path.includes('/assets/') && !keep.some((a) => path.endsWith('/' + a))) await cache.delete(req);
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await cache.addAll(STATIC);
      const res = await fetch('./', { cache: 'no-cache' });
      if (res.ok) await saveShell(cache, res);
    })()
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    (async () => {
      for (const name of await caches.keys()) if (name !== CACHE) await caches.delete(name);
      await self.clients.claim();
    })()
  );
});

async function page(event) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(event.request);
    if (res.ok) event.waitUntil(saveShell(cache, res.clone()));
    return res;
  } catch {
    return (await cache.match('./')) ?? Response.error();
  }
}

async function asset(req) {
  const cache = await caches.open(CACHE);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok) await cache.put(req, res.clone());
  return res;
}

async function other(req) {
  const cache = await caches.open(CACHE);
  try {
    const res = await fetch(req);
    if (res.ok) await cache.put(req, res.clone());
    return res;
  } catch {
    return (await cache.match(req, { ignoreSearch: true })) ?? Response.error();
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (req.mode === 'navigate') event.respondWith(page(event));
  else if (url.pathname.includes('/assets/')) event.respondWith(asset(req));
  else event.respondWith(other(req));
});
