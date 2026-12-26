// 오프라인 플레이용 서비스 워커
// - 게임 파일: 인터넷이 되면 항상 새 파일(네트워크 먼저, 2.5초 넘으면 저장본), 안 되면 저장본
// - 글꼴·그림: 저장본 먼저(바뀌지 않음)
// - 친구 순위표(Firebase) 같은 다른 사이트 요청은 건드리지 않음
const CACHE = 'nyangjari-v0.6.0';
const CORE = ['./', 'index.html', 'css/style.css', 'fonts/fonts.css', 'js/app.js', 'js/engine.js', 'js/cats.js', 'js/levels.js', 'js/social.js', 'js/fb-config.js', 'js/icons.js', 'manifest.webmanifest', 'privacy.html', 'icons/icon-192.png', 'icons/icon-512.png'];
const CATS = ['cheese','mackerel','tux','calico','black','white','gray','cream','cow','brown','tortie','orangewhite','siamese','blue','scottish','persian','bengal','oddeye','aby','scarf','king','wizard','space','sakura'].map(id => `art/cats/${id}.webp`);
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll([...CORE, ...CATS].map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const put = (req, res) => { if (res && res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); } return res; };
self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (/\/(fonts|art|icons)\//.test(url.pathname)) {
    e.respondWith(caches.match(req, { ignoreSearch: true }).then(r => r || fetch(req).then(res => put(req, res))));
    return;
  }
  e.respondWith(new Promise(resolve => {
    let done = false;
    const fallback = () => caches.match(req, { ignoreSearch: true }).then(r => r || caches.match('index.html'));
    const t = setTimeout(() => { fallback().then(r => { if (!done && r) { done = true; resolve(r); } }); }, 2500);
    fetch(req, { cache: 'no-cache' }).then(res => { put(req, res); if (!done) { done = true; clearTimeout(t); resolve(res); } })
      .catch(() => { clearTimeout(t); fallback().then(r => { if (!done) { done = true; resolve(r || Response.error()); } }); });
  }));
});
