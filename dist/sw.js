// 版本號：每次改了任何被快取的檔案，都要把這裡 +1（todo-v2、todo-v3…）
const CACHE = 'todo-v4';

const SHELL = [
  './',
  './manifest.webmanifest',
  './css/style.css',
  './js/app.js',
  './js/db.js',
  './js/config.js',
  './js/layout.js',
  './js/render.js',
  './js/editor.js',
  './js/drag.js',
  './js/settings.js',
  './js/backup.js',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './icons/icon-maskable-512.png',
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      // cache:'reload' 避免從瀏覽器 HTTP 快取拿到舊檔再存進去
      .then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // 不處理跨網域請求

  const isNav = req.mode === 'navigate';

  e.respondWith(
    // 導覽請求忽略 ?sw=1 之類的查詢字串，才對得到快取的 index.html
    caches.match(req, { ignoreSearch: isNav }).then((hit) => {
      if (hit) return hit;
      return fetch(req).catch(() => {
        if (isNav) return caches.match('./');
        return Response.error();
      });
    })
  );
});
