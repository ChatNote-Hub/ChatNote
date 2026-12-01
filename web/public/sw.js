self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));

async function visibleClientOn(url) {
  const windows = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
  return windows.some(
    (client) => client.visibilityState === "visible" && new URL(client.url).pathname === url
  );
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
    visibleClientOn(url).then((visible) => {
      if (visible) {
        return undefined;
      }
      return self.registration.showNotification(data.title || "ChatNote", {
        body: data.body || "",
        tag: data.tag,
        renotify: Boolean(data.tag),
        icon: "/icons/icon-192.png",
        badge: "/icons/icon-maskable-192.png",
        data: { url },
        lang: "fr"
      });
    })
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url || "/messagerie";
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const existing = windows.find((client) => new URL(client.url).origin === self.location.origin);
      if (existing) {
        return existing.focus().then((client) => client.navigate(url));
      }
      return self.clients.openWindow(url);
    })
  );
});
