const CACHE = "todo-v2";   // 每次改了任何被快取的檔案，就把版本號加一（v2、v3…）

const ASSETS = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/style.css",
  "js/app.js",
  "js/backup.js",
  "js/config.js",
  "js/db.js",
  "js/drag.js",
  "js/editor.js",
  "js/layout.js",
  "js/render.js",
  "js/settings.js",
  "icons/icon-192.png",
  "icons/icon-512.png",
  "icons/icon-maskable-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(CACHE)
      // cache: "reload" 避免抓到瀏覽器 HTTP 快取裡的舊檔
      .then((c) => c.addAll(ASSETS.map((u) => new Request(u, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 快取優先；找不到才走網路；離線開頁面時回傳快取的 index.html
self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  event.respondWith(
    caches.match(req, { ignoreSearch: true }).then(
      (hit) =>
        hit ??
        fetch(req).catch(() =>
          req.mode === "navigate" ? caches.match("index.html") : Response.error()
        )
    )
  );
});
