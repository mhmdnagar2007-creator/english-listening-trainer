const CACHE = 'lt-sample-982a6243';
const FILES = ['./', 'index.html', 'sample.html', 'manifest.json', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('lt-sample-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
// ملفات الصوت: نخزّن الملف كامل ونرد على طلبات range (مطلوبة في Safari)
async function audio(req) {
  const cache = await caches.open(CACHE);
  let res = await cache.match(req.url);
  if (!res) { res = await fetch(req.url); if (res.status !== 200) return res; await cache.put(req.url, res.clone()); }
  const range = /bytes=(\d+)-(\d*)/.exec(req.headers.get('range') || '');
  if (!range) return res;
  const buf = await res.arrayBuffer(), start = +range[1], end = range[2] ? Math.min(+range[2], buf.byteLength - 1) : buf.byteLength - 1;
  return new Response(buf.slice(start, end + 1), { status: 206, headers: { 'Content-Type': 'audio/mpeg', 'Content-Range': `bytes ${start}-${end}/${buf.byteLength}`, 'Content-Length': String(end - start + 1) } });
}
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET') return;
  if (/\.(mp3|ogg)$/.test(url.pathname)) return e.respondWith(audio(req));
  const keep = res => { if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
  // الصفحة: الشبكة الأول عشان التحديثات توصل، والكاش لو مفيش نت
  if (req.mode === 'navigate') return e.respondWith(fetch(req).then(keep).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'))));
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(keep)));
});
