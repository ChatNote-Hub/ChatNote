const VERSION = "chatnote-v2";
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const SHELL_URL = "/index.html";
const STATIC_PATHS = ["/assets/", "/icons/", "/brand/"];
const FONT_HOSTS = ["fonts.googleapis.com", "fonts.gstatic.com"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(SHELL)
      .then((cache) => cache.addAll([SHELL_URL, "/manifest.webmanifest", "/icons/icon-192.png"]))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

async function networkFirstShell(request) {
  const cache = await caches.open(SHELL);
  try {
    const response = await fetch(request);
    if (response.ok) {
      cache.put(SHELL_URL, response.clone());
    }
    return response;
  } catch {
    return (await cache.match(SHELL_URL)) ?? Response.error();
  }
}

async function cacheFirst(request) {
  const cache = await caches.open(STATIC);
  const cached = await cache.match(request);
  if (cached) {
    return cached;
  }
  const response = await fetch(request);
  if (response.ok || response.type === "opaque") {
    cache.put(request, response.clone());
  }
  return response;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") {
    return;
  }
  const url = new URL(request.url);
  if (url.origin === self.location.origin) {
    if (url.pathname.startsWith("/api/")) {
      return;
    }
    if (request.mode === "navigate") {
      event.respondWith(networkFirstShell(request));
      return;
    }
    if (STATIC_PATHS.some((path) => url.pathname.startsWith(path))) {
      event.respondWith(cacheFirst(request));
    }
    return;
  }
  if (FONT_HOSTS.includes(url.hostname)) {
    event.respondWith(cacheFirst(request));
  }
});

async function windowClients() {
  return self.clients.matchAll({ type: "window", includeUncontrolled: true });
}

async function visibleClientOn(path) {
  const windows = await windowClients();
  return windows.some((client) => client.visibilityState === "visible" && new URL(client.url).pathname === path);
}

async function updateBadge(count) {
  if (typeof count !== "number" || !self.navigator.setAppBadge) {
    return;
  }
  try {
    if (count > 0) {
      await self.navigator.setAppBadge(count);
    } else {
      await self.navigator.clearAppBadge();
    }
  } catch {
    return;
  }
}

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { title: "ChatNote", body: event.data ? event.data.text() : "" };
  }
  const url = data.url || "/messagerie";
  event.waitUntil(
    Promise.all([
      updateBadge(data.badge),
      visibleClientOn(url).then((visible) => {
        if (visible) {
          return undefined;
        }
        return self.registration.showNotification(data.title || "ChatNote", {
          body: data.body || "",
          tag: data.tag,
          renotify: Boolean(data.tag),
          icon: "/icons/icon-192.png",
          badge: "/icons/badge-96.png",
          timestamp: Date.now(),
          data: { url },
          lang: "fr"
        });
      })
    ])
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/messagerie";
  event.waitUntil(
    windowClients().then(async (windows) => {
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (!existing) {
        return self.clients.openWindow(url);
      }
      const client = await existing.focus();
      client.postMessage({ type: "navigate", url });
      return client;
    })
  );
});

self.addEventListener("pushsubscriptionchange", (event) => {
  const options = event.oldSubscription?.options;
  if (!options?.applicationServerKey) {
    return;
  }
  event.waitUntil(
    self.registration.pushManager.subscribe(options).then((subscription) => {
      const { endpoint, keys } = subscription.toJSON();
      return fetch("/api/notifications", {
        method: "POST",
        credentials: "same-origin",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ endpoint, keys: { p256dh: keys.p256dh, auth: keys.auth } })
      });
    })
  );
});
