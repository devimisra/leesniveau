const CACHE_NAME = "leesniveau-v1.11.1";
const version = CACHE_NAME.split("-v")[1];
const ASSETS = [
  "./index.html", "./manifest.json", "./icon.svg", "./icon-192.png", "./icon-512.png",
  ...["style.css", "app.js", "features.js", "context.js", "context-data.js",
      "anki-worker.js", "vendor/anki/sql-wasm.js", "vendor/anki/sql-wasm.wasm", "vendor/anki/fflate.js",
      "quality.js", "language-data.js", "expressions.js", "uploads.js", "worker.js",
      "model_meta.json", "leesniveau_model.onnx", "dictionary.json"]
    .map(file => `./${file}?v=${version}`),
  "./vendor/ort.wasm.min.mjs", "./vendor/ort-wasm-simd-threaded.mjs",
  "./vendor/ort-wasm-simd-threaded.wasm"
];

// Install a complete release before switching. Existing tabs finish on their
// current version, including during an upgrade with no network connection.
self.addEventListener("install", event => {
  event.waitUntil(caches.open(CACHE_NAME).then(cache =>
    cache.addAll(ASSETS.map(path => new Request(new URL(path, self.location), {cache: "reload"})))
  ));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter(key => key.startsWith("leesniveau-v") && key !== CACHE_NAME)
      .map(key => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || !request.url.startsWith(self.registration.scope)) return;
  const url = new URL(request.url);
  const home = new URL(self.registration.scope);
  const key = request.mode === "navigate" &&
    (url.pathname === home.pathname || url.pathname === home.pathname + "index.html")
    ? new URL("index.html", home).href : request;
  event.respondWith(caches.open(CACHE_NAME).then(async cache =>
    (await cache.match(key)) || fetch(request)
  ));
});
