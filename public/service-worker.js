// Change the version with each release. Install atomically so a failed
// download never replaces the last playable version.
const version = "rush-v2.3.0";
const assets = [
  "/",
  "/style.css",
  "/rush.js",
  "/art.js",
  "/gameData.js",
  "/scene.js",
  "/map.js",
  "/save.js",
  "/sound.js",
  "/frames.js",
  "/animation.js",
  "/manifest.json",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/fonts/mitr.ttf",
  "/fonts/heavy.ttf",
  ...[
    "village",
    "realms",
    "worlds",
    "heroes",
    "loot",
    "logo",
    "runner0",
    "runner1",
    "runner2",
    "runner3",
    "runner4",
    "runner5",
    "runner6",
    "swan",
    "puff",
    "wing",
  ].map((name) => "/art/" + name + ".webp"),
];

self.oninstall = (e) =>
  e.waitUntil(
    (async () => {
      const cache = await caches.open(version);
      await cache.addAll(
        assets.map((url) => new Request(url, { cache: "no-cache" })),
      );
      await self.skipWaiting();
    })(),
  );
self.onactivate = (e) =>
  e.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(
        keys
          .filter((k) => k.startsWith("rush-") && k !== version)
          .map((k) => caches.delete(k)),
      );
      await clients.claim();
    })(),
  );
self.onfetch = (e) => {
  const req = e.request,
    url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return;
  const path = req.mode === "navigate" ? "/" : url.pathname;
  if (!assets.includes(path)) return;
  e.respondWith(
    (async () => {
      const cache = await caches.open(version);
      return (await cache.match(path)) || fetch(req);
    })(),
  );
};
