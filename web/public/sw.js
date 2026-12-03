const VERSION = "chatnote-v4";
const SHELL = `${VERSION}-shell`;
const STATIC = `${VERSION}-static`;
const SHELL_URL = "/index.html";
const STATIC_PATHS = ["/assets/", "/icons/", "/brand/"];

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

const E2EE_LABELS = {
  image: "Photo",
  fichier: "Fichier",
  vocal: "Message vocal",
  cours: "Cours partagé",
  emploi_du_temps: "Emploi du temps partagé",
  devoir: "Devoir partagé"
};

function fromBase64(text) {
  const binary = atob(text);
  return Uint8Array.from(binary, (char) => char.charCodeAt(0));
}

function loadIdentity() {
  return new Promise((resolve) => {
    const request = indexedDB.open("chatnote-e2ee", 1);
    request.onupgradeneeded = () => request.result.createObjectStore("identity");
    request.onerror = () => resolve(null);
    request.onsuccess = () => {
      const database = request.result;
      const read = database.transaction("identity", "readonly").objectStore("identity").get("self");
      read.onsuccess = () => {
        database.close();
        resolve(read.result ?? null);
      };
      read.onerror = () => {
        database.close();
        resolve(null);
      };
    };
  });
}

async function decryptPush(data) {
  const identity = await loadIdentity();
  const envelope = data.chiffre;
  if (!identity || envelope.cles[identity.userId] !== identity.version) {
    return null;
  }
  const peerId = Object.keys(envelope.cles).find((id) => id !== identity.userId);
  const response = await fetch(`/api/cles/${encodeURIComponent(peerId)}/${envelope.cles[peerId]}`, {
    credentials: "same-origin"
  });
  if (!response.ok) {
    return null;
  }
  const record = await response.json();
  const curve = { name: "ECDH", namedCurve: "P-256" };
  const peer = await crypto.subtle.importKey("spki", fromBase64(record.clePublique), curve, false, []);
  const shared = await crypto.subtle.deriveBits({ name: "ECDH", public: peer }, identity.privateKey, 256);
  const material = await crypto.subtle.importKey("raw", shared, "HKDF", false, ["deriveKey"]);
  const versions = Object.entries(envelope.cles)
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([userId, version]) => `${userId}:${version}`)
    .join("|");
  const encoder = new TextEncoder();
  const key = await crypto.subtle.deriveKey(
    {
      name: "HKDF",
      hash: "SHA-256",
      salt: encoder.encode(data.conversationId),
      info: encoder.encode(`chatnote/e2ee/v1/${versions}`)
    },
    material,
    { name: "AES-GCM", length: 256 },
    false,
    ["decrypt"]
  );
  const plain = await crypto.subtle.decrypt(
    {
      name: "AES-GCM",
      iv: fromBase64(envelope.iv),
      additionalData: encoder.encode(`${data.conversationId}|${data.auteurId}`)
    },
    key,
    fromBase64(envelope.donnees)
  );
  const inner = JSON.parse(new TextDecoder().decode(plain));
  const label = E2EE_LABELS[inner.type];
  const text = label ? [label, inner.contenu].filter(Boolean).join(" — ") : inner.contenu;
  return text.length > 140 ? `${text.slice(0, 139)}…` : text;
}

async function notificationBody(data) {
  if (!data.chiffre) {
    return data.body || "";
  }
  try {
    return (await decryptPush(data)) ?? data.body ?? "";
  } catch {
    return data.body || "";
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
        return notificationBody(data).then((body) =>
          self.registration.showNotification(data.title || "ChatNote", {
            body,
            tag: data.tag,
            renotify: Boolean(data.tag),
            icon: "/icons/icon-192.png",
            badge: "/icons/badge-96.png",
            timestamp: Date.now(),
            data: { url },
            lang: "fr"
          })
        );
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
