const CACHE_NAME = "leesniveau-v1.6.19";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./style.css",
  "./app.js",
  "./worker.js",
  "./features.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-192.png",
  "./icon-512.png",
  "./model_meta.json",
  "./leesniveau_model.onnx",
  "./dictionary.json"
];

const CDN_HOSTS = new Set([
  "cdn.jsdelivr.net",
  "unpkg.com",
  "cdnjs.cloudflare.com"
]);

function isCacheableOrtAsset(url) {
  if (!CDN_HOSTS.has(url.hostname)) return false;
  const path = url.pathname.toLowerCase();
  return (
    (path.includes("onnxruntime") || path.includes("ort")) &&
    (path.endsWith(".js") || path.endsWith(".mjs") || path.endsWith(".wasm"))
  );
}

function isNetworkFirstAppShell(request, url) {
  if (request.mode === "navigate") return true;
  const path = url.pathname.toLowerCase();
  return (
    path.endsWith("/") ||
    path.endsWith(".html") ||
    path.endsWith(".css") ||
    path.endsWith(".js") ||
    path.endsWith(".mjs") ||
    path.endsWith("/manifest.json") ||
    path.endsWith("/model_meta.json")
  );
}

async function networkFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  try {
    const response = await fetch(request, { cache: "no-cache" });
    const response = await fetch(request);
    if (response && response.status === 200) {
      cache.put(request, response.clone());
    }
    return response;
  } catch {
    const exactMatch = await cache.match(request);
    if (exactMatch) return exactMatch;
    const fallbackMatch = await cache.match(request, { ignoreSearch: true });
    if (fallbackMatch) return fallbackMatch;
    throw new Error("Offline and asset not cached");
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(CACHE_NAME);
  const exactMatch = await cache.match(request);
  if (exactMatch) return exactMatch;

  try {
    const response = await fetch(request);
    if (response && (response.status === 200 || response.type === "opaque")) {
      cache.put(request, response.clone());
    }
    return response;
  } catch (err) {
    const fallbackMatch = await cache.match(request, { ignoreSearch: true });
    if (fallbackMatch) return fallbackMatch;
    throw err;
  }
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(CORE_ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key.startsWith("leesniveau-") && key !== CACHE_NAME)
          .map((key) => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;

  const url = new URL(event.request.url);
  const sameOrigin = url.origin === self.location.origin;
  const ortCdn = isCacheableOrtAsset(url);

  if (!sameOrigin && !ortCdn) return;

  if (sameOrigin && isNetworkFirstAppShell(event.request, url)) {
    event.respondWith(networkFirst(event.request));
  } else {
    event.respondWith(cacheFirst(event.request));
  }
});