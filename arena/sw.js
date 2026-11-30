// Op-Lock In arena: offline support. App files come from the network first (so updates show at once) and fall back
// to the cache; practice sessions never change, so once loaded they come from the cache.
// Only touches its own "oparena-" caches: Op-Lock In and its editions share this website and keep their own.
const VERSION = "oparena-v4";
const DATA = "oparena-data";
const SHELL = ["./", "index.html", "oplock.css?v=2", "oplock-pre.js?v=2", "oplock.js?v=3", "arena_v2.css?v=1", "arena_v2.js?v=2",
  "js/engine.js?v=1", "js/api.js?v=1", "lightweight-charts.standalone.production.js", "vendor/jszip.min.js", "TEAM_SCHEMA.md", "manifest.webmanifest", "icons/icon-192.png"];
self.addEventListener("install", ev => { ev.waitUntil(caches.open(VERSION).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener("activate", ev => {
  ev.waitUntil(caches.keys().then(keys => Promise.all(keys.filter(k => k.startsWith("oparena-") && k !== VERSION && k !== DATA).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", ev => {
  const req = ev.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.includes("/team-arena/data/s/")) {
    ev.respondWith(caches.open(DATA).then(async c => { const hit = await c.match(req); if (hit) return hit; const res = await fetch(req); if (res.ok) c.put(req, res.clone()); return res; }));
    return;
  }
  const mine = url.origin === location.origin && (url.pathname.includes("/arena/") || url.pathname.includes("/team-arena/"));
  const font = /fonts\.(googleapis|gstatic)\.com$/.test(url.hostname);
  if (!mine && !font) return;
  ev.respondWith(fetch(req, mine ? { cache: "no-cache" } : undefined).then(res => { if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req, copy)); } return res; })
    .catch(async () => (await caches.match(req, { ignoreSearch: req.mode === "navigate" })) || (req.mode === "navigate" ? caches.match("index.html") : new Response("offline", { status: 503 }))));
});
