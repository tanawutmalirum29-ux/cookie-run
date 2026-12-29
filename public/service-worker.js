const version = "rush-v1";
self.oninstall = (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((cache) =>
        cache.addAll([
          "/",
          "/index.html",
          "/rush.js",
          "/map.js",
          "/gameData.js",
          "/manifest.json",
          "/icons/icon-192.png",
          "/icons/icon-512.png",
        ]),
      )
      .then(() => self.skipWaiting()),
  );
self.onactivate = (e) =>
  e.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((k) => k.startsWith("rush-") && k !== version)
            .map((k) => caches.delete(k)),
        ),
      )
      .then(() => clients.claim()),
  );
self.onfetch = (e) => {
  if (e.request.method === "GET")
    e.respondWith(
      caches
        .open(version)
        .then(
          async (c) =>
            (await c.match(e.request.mode === "navigate" ? "/" : e.request)) ||
            fetch(e.request),
        ),
    );
};
