/* Conya service worker: offline shell and fast repeat loads.
   Local mode never sends records anywhere. This worker only caches same-origin
   pages and static files. API routes are never cached. */

const VERSION = "conya-v2";
const STATIC_CACHE = `${VERSION}-static`;
const PAGE_CACHE = `${VERSION}-pages`;
const OFFLINE_URL = "/offline.html";
const ROUTES = ["/", "/photo-report", "/checklist", "/rfi-drafter"];
const PRECACHE = [
  OFFLINE_URL,
  "/manifest.webmanifest",
  "/conya-mark.svg",
  "/conya-logo.svg",
  "/icons/icon-192.png",
  "/icons/icon-512.png",
  "/icons/icon-maskable-512.png",
  "/icons/apple-touch-icon.png",
];

async function fetchAndStore(cache, url, options) {
  try {
    const response = await fetch(url, options);
    if (response.ok) await cache.put(url, response.clone());
    return response;
  } catch {
    return null;
  }
}

async function precache() {
  const staticCache = await caches.open(STATIC_CACHE);
  const pageCache = await caches.open(PAGE_CACHE);
  await Promise.all(PRECACHE.map((url) => fetchAndStore(staticCache, url, { cache: "reload" })));

  for (const route of ROUTES) {
    const response = await fetchAndStore(pageCache, route, { cache: "reload" });
    if (!response) continue;
    let html = "";
    try {
      html = await response.clone().text();
    } catch {
      continue;
    }
    const assets = new Set();
    for (const match of html.matchAll(/(?:src|href)="(\/_next\/static\/[^"]+)"/g)) {
      assets.add(match[1]);
    }
    await Promise.all([...assets].map((asset) => fetchAndStore(staticCache, asset, { cache: "reload" })));
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    await precache();
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isStaticAsset(url) {
  return (
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    url.pathname === "/conya-mark.svg" ||
    url.pathname === "/conya-logo.svg" ||
    url.pathname === "/manifest.webmanifest"
  );
}

function isApi(url) {
  return url.pathname.startsWith("/photo-report/api/") || url.pathname.startsWith("/rfi-drafter/api/");
}

async function offlineNavigation(request) {
  const pageCache = await caches.open(PAGE_CACHE);
  const cached =
    (await pageCache.match(request, { ignoreSearch: true })) ||
    (await pageCache.match("/", { ignoreSearch: true }));
  if (cached) return cached;
  const offline = await caches.match(OFFLINE_URL);
  if (offline) return offline;
  return new Response("You are offline.", {
    status: 503,
    headers: { "Content-Type": "text/plain; charset=utf-8" },
  });
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (isApi(url)) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const pageCache = await caches.open(PAGE_CACHE);
      const cached = await pageCache.match(request, { ignoreSearch: true });
      const network = fetch(request)
        .then(async (response) => {
          if (response.ok) await pageCache.put(request, response.clone());
          return response;
        })
        .catch(() => null);
      if (cached) {
        // Show the saved page now and refresh it for the next visit.
        event.waitUntil(network);
        return cached;
      }
      const response = await network;
      if (response) return response;
      return offlineNavigation(request);
    })());
    return;
  }

  if (isStaticAsset(url)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      try {
        const response = await fetch(request);
        if (response.ok) {
          const staticCache = await caches.open(STATIC_CACHE);
          await staticCache.put(request, response.clone());
        }
        return response;
      } catch {
        return new Response("", { status: 504 });
      }
    })());
    return;
  }

  // Next.js client navigation payloads: try network, then the cached copy.
  if (url.searchParams.has("_rsc") || request.headers.get("RSC") === "1") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const pageCache = await caches.open(PAGE_CACHE);
          await pageCache.put(request, response.clone());
        }
        return response;
      } catch {
        const cached = await caches.match(request);
        return cached || new Response("", { status: 504 });
      }
    })());
  }
});
