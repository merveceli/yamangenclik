const CACHE_VERSION = "yaman-eng-v1";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const IMAGE_CACHE = `${CACHE_VERSION}-images`;
const PAGE_CACHE = `${CACHE_VERSION}-pages`;

const PRECACHE_URLS = [
  "/",
  "/cevrimdisi",
  "/manifest.webmanifest",
  "/icon.png",
  "/apple-icon.png",
  "/pwa-192x192.png",
  "/pwa-512x512.png",
  "/images/school/logo.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) =>
        Promise.allSettled(
          PRECACHE_URLS.map((url) =>
            cache.add(new Request(url, { cache: "reload" }))
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("yaman-eng-") && !key.startsWith(CACHE_VERSION)
            )
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

function isExternalWordImage(url) {
  return (
    url.hostname.includes("openverse.org") ||
    url.hostname.includes("wikimedia.org") ||
    url.hostname.includes("wikipedia.org")
  );
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;

  const url = new URL(request.url);

  // Never intercept auth, teacher, or API mutation routes
  if (url.pathname.startsWith("/api/")) return;

  // External word images: cache-first so previously seen word photos work offline
  if (url.origin !== self.location.origin) {
    if (isExternalWordImage(url)) {
      event.respondWith(
        caches.open(IMAGE_CACHE).then(async (cache) => {
          const cached = await cache.match(request);
          if (cached) return cached;
          try {
            const response = await fetch(request);
            if (response && (response.status === 200 || response.type === "opaque")) {
              cache.put(request, response.clone());
            }
            return response;
          } catch {
            return new Response("", { status: 504 });
          }
        })
      );
    }
    return;
  }

  // Static Next.js assets & local images: cache-first
  if (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/images/") ||
    url.pathname.startsWith("/assets/") ||
    url.pathname.startsWith("/masqot/") ||
    /\.(png|jpg|jpeg|webp|svg|ico|woff2?)$/i.test(url.pathname)
  ) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        try {
          const response = await fetch(request);
          if (response && response.ok) {
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          return cached || new Response("", { status: 504 });
        }
      })
    );
    return;
  }

  // HTML page navigations: network-first, fall back to cached page or /cevrimdisi
  if (request.mode === "navigate") {
    event.respondWith(
      (async () => {
        try {
          const response = await fetch(request);
          if (response && response.ok && !url.pathname.startsWith("/ogretmen")) {
            const cache = await caches.open(PAGE_CACHE);
            cache.put(request, response.clone());
          }
          return response;
        } catch {
          const pageCache = await caches.open(PAGE_CACHE);
          const cachedPage = await pageCache.match(request);
          if (cachedPage) return cachedPage;
          const staticCache = await caches.open(STATIC_CACHE);
          const offlinePage = await staticCache.match("/cevrimdisi");
          return (
            offlinePage ||
            (await staticCache.match("/")) ||
            new Response("Çevrimdışı", { status: 503 })
          );
        }
      })()
    );
  }
});
