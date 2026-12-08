// Lets AetherNote open with no internet. Each page, script, style, and font is saved the first time it loads, then
// used when the network is down. The page and its files are tried on the network first (so an update shows up as
// soon as you're online); the saved copy is the fallback. Notes live in the browser's own storage, not here.
const CACHE = "aethernote-offline-v1";
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) => Promise.all(names.filter((name) => name !== CACHE).map((name) => caches.delete(name))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  const sameSite = url.origin === self.location.origin;
  if (request.method !== "GET" || !(sameSite || FONT_HOSTS.includes(url.hostname))) {
    return;
  }
  event.respondWith(answer(request));
});

/** The network's answer (saved for later), or the saved copy when the network isn't there. */
async function answer(request) {
  try {
    const response = await fetch(request);
    if (response.ok || response.type === "opaque") {
      // Saved before answering, so the browser can't stop this worker with the copy half-written.
      const cache = await caches.open(CACHE);
      await cache.put(request, response.clone());
    }
    return response;
  } catch (error) {
    const saved =
      (await caches.match(request, { ignoreSearch: request.mode === "navigate", ignoreVary: true })) ??
      (request.mode === "navigate" ? await caches.match("./", { ignoreVary: true }) : undefined);
    return saved ?? Response.error();
  }
}
