const VERSION = "v2";
const SHELL_CACHE = `lifera-shell-${VERSION}`;
const PAGE_CACHE = `lifera-pages-${VERSION}`;
const STATIC_PREFIXES = ["/_next/static/", "/brand/", "/home/"];
const USER_KEY = "/__lifera_meta__/active-user";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith("lifera-") && ![SHELL_CACHE, PAGE_CACHE].includes(key)).map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

function isSupabase(url) {
  return url.hostname.endsWith(".supabase.co");
}

function isStatic(url) {
  return STATIC_PREFIXES.some((prefix) => url.pathname.startsWith(prefix)) || /\.(?:js|css|woff2|png|jpg|jpeg|svg|webp)$/.test(url.pathname);
}

async function activeUser() {
  const response = await (await caches.open(PAGE_CACHE)).match(USER_KEY);
  return response ? response.text() : "";
}

function pageKey(request, userId) {
  const url = new URL(request.url);
  return new Request(`${url.origin}/__lifera_offline__/${encodeURIComponent(userId)}${url.pathname}${url.search}`);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (isSupabase(url) || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      const userId = await activeUser();
      const key = userId ? pageKey(request, userId) : null;
      try {
        const response = await fetch(request);
        if (key && response.ok && !url.pathname.startsWith("/login") && !url.pathname.startsWith("/reset-password")) {
          const cache = await caches.open(PAGE_CACHE);
          await cache.put(key, response.clone());
        }
        return response;
      } catch {
        if (!userId || !key) return Response.error();
        const cache = await caches.open(PAGE_CACHE);
        return (await cache.match(key)) ?? (await cache.match(pageKey(new Request(`${url.origin}/dashboard`), userId))) ?? Response.error();
      }
    })());
    return;
  }

  if (isStatic(url)) {
    event.respondWith((async () => {
      const cached = await caches.match(request);
      if (cached) return cached;
      const response = await fetch(request);
      if (response.ok) (await caches.open(SHELL_CACHE)).put(request, response.clone());
      return response;
    })());
  }
});

self.addEventListener("message", (event) => {
  if (event.data?.type === "SET_USER") {
    event.waitUntil((async () => {
      const cache = await caches.open(PAGE_CACHE);
      if (event.data.userId) {
        const userId = String(event.data.userId);
        await cache.put(USER_KEY, new Response(userId));
        if (event.data.currentUrl) {
          const request = new Request(new URL(event.data.currentUrl, self.location.origin), { credentials: "include" });
          const response = await fetch(request);
          if (response.ok) await cache.put(pageKey(request, userId), response.clone());
        }
      } else await cache.delete(USER_KEY);
    })());
  }
  if (event.data?.type === "CLEAR_USER_DATA") {
    event.waitUntil(Promise.all([caches.delete(PAGE_CACHE), caches.delete(SHELL_CACHE)]));
  }
  if (event.data?.type === "SYNC_NOW") {
    event.waitUntil(self.clients.matchAll({ type: "window" }).then((clients) => clients.forEach((client) => client.postMessage({ type: "SYNC_NOW" }))));
  }
});
