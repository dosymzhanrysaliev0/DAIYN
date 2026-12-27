const CACHE_PREFIX = "daiyn-ubt-";
const CACHE_NAME = `${CACHE_PREFIX}shell-v46`;
const SHELL = ["./", "./index.html", "./styles.css?v=16", "./design-system.css?v=11", "./theme.js?v=3", "./subject-guide.css", "./file-open.js", "./app.js?v=48", "./library-content.js?v=4", "./core.js?v=20", "./progress-store.js?v=17", "./data/manifest.json", "./data/exam-config.json", "./data/subject-specifications.json", "./data/history-events.json", "./privacy.html", "./404.html", "./manifest.webmanifest", "./favicon.svg", "./meje-icon.svg", "./apple-touch-icon.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then(async (cache) => {
    await cache.addAll(SHELL);
    const response = await fetch("./data/manifest.json");
    if (response.ok) {
      const manifest = await response.json();
      const guidePages = ["./subjects/index.html", "./subjects/"];
      for (const subject of manifest.subjects || []) guidePages.push(`./subjects/${subject.id}/index.html`, `./subjects/${subject.id}/`);
      await cache.addAll(guidePages);
    }
  }).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((key) => key.startsWith(CACHE_PREFIX) && key !== CACHE_NAME).map((key) => caches.delete(key)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin || url.pathname.includes("/admin")) return;
  const isManifest = url.pathname.endsWith("/data/manifest.json");
  const isQuestionBank = url.pathname.endsWith(".json") && url.pathname.includes("/data/questions/");
  if (isManifest || isQuestionBank) {
    event.respondWith(fetch(event.request, { cache: "no-cache" }).then(async (response) => {
      if (response.ok) {
        await caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone())).catch(() => {});
      }
      return response;
    }).catch(async () => (await caches.match(event.request)) || new Response("Offline test data is unavailable", { status: 503 })));
    return;
  }
  if (event.request.mode === "navigate") {
    event.respondWith(fetch(event.request).catch(async () => (await caches.match(event.request)) || (await caches.match("./index.html")) || Response.error()));
    return;
  }
  event.respondWith(caches.match(event.request).then((cached) => cached || fetch(event.request).then(async (response) => {
    if (response.ok && response.type === "basic") await caches.open(CACHE_NAME).then((cache) => cache.put(event.request, response.clone()));
    return response;
  })));
});
