const CACHE_NAME = "bloomlist-shell-v3";
const APP_SHELL = [
  "/",
  "/index.html",
  "/styles.css",
  "/forest.css?v=4",
  "/garden.css",
  "/companion.css?v=2",
  "/navigation.css?v=5",
  "/focus.css?v=3",
  "/achievements.css?v=2",
  "/auth.css?v=2",
  "/pixel-theme.css?v=9",
  "/pixel-icons.js",
  "/push-config.js?v=1",
  "/pwa.js?v=1",
  "/supabase-config.js?v=1",
  "/auth-bootstrap.js?v=11",
  "/app.js",
  "/navigation.js",
  "/guided-tour.js",
  "/companion.js",
  "/profile.js",
  "/motivation-vault.js",
  "/daily-calendar.js",
  "/growth-journal.js",
  "/monthly-growth-report.js",
  "/forest.js",
  "/garden.js",
  "/focus.js",
  "/achievements.js",
  "/pixel-art-icons.svg",
  "/manifest.webmanifest",
  "/moss-app-icon.svg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter((name) => name.startsWith("bloomlist-shell-") && name !== CACHE_NAME)
      .map((name) => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith((async () => {
      try {
        const response = await fetch(request);
        if (response.ok) {
          const cache = await caches.open(CACHE_NAME);
          await cache.put("/", response.clone());
        }
        return response;
      } catch {
        return (await caches.match(request)) || (await caches.match("/")) || Response.error();
      }
    })());
    return;
  }

  if (!APP_SHELL.some((path) => new URL(path, self.location.origin).pathname === url.pathname)) return;
  event.respondWith((async () => {
    const cached = await caches.match(request) || await caches.match(url.pathname);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, response.clone());
    }
    return response;
  })());
});

self.addEventListener("push", (event) => {
  let payload = {};
  try {
    payload = event.data?.json() || {};
  } catch (error) {
    console.error("Could not parse a Moss push reminder.", error);
  }
  const title = typeof payload.title === "string" ? payload.title : "A gentle nudge from Moss";
  const options = {
    body: typeof payload.body === "string" ? payload.body : "One small step is plenty. BloomList is here whenever you are.",
    icon: "/moss-app-icon.svg",
    badge: "/moss-app-icon.svg",
    tag: typeof payload.tag === "string" ? payload.tag : "bloomlist-moss",
    renotify: false,
    data: { url: typeof payload.url === "string" ? payload.url : "/#today" },
  };
  event.waitUntil(self.registration.showNotification(title, options));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const path = event.notification.data?.url;
  let target = new URL("/#today", self.location.origin);
  try {
    const candidate = new URL(path, self.location.origin);
    if (candidate.origin === self.location.origin) target = candidate;
  } catch (error) {
    console.error("Ignoring an invalid Moss notification destination.", error);
  }
  event.waitUntil((async () => {
    const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
    if (existing) {
      await existing.navigate(target.href);
      return existing.focus();
    }
    return self.clients.openWindow(target.href);
  })());
});
