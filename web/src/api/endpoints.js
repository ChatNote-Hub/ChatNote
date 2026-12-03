import { request, upload } from "./client";

export const api = {
  config: () => request("/config"),

  establishments: {
    search: (q, signal) => request("/establishments/search", { query: { q }, signal }),
    nearby: (lat, lon) => request("/establishments/nearby", { query: { lat, lon } }),
    resolve: (url) => request("/establishments/resolve", { method: "POST", body: { url } })
  },

  auth: {
    me: () => request("/auth/me"),
    login: (credentials) => request("/auth/login", { method: "POST", body: credentials }),
    logout: () => request("/auth/logout", { method: "POST" })
  },

  directory: () => request("/directory"),

  search: (q, signal) => request("/recherche", { query: { q }, signal }),

  blocks: {
    list: () => request("/blocages"),
    block: (id) => request(`/blocages/${encodeURIComponent(id)}`, { method: "PUT" }),
    unblock: (id) => request(`/blocages/${encodeURIComponent(id)}`, { method: "DELETE" })
  },

  reports: {
    create: (report) => request("/signalements", { method: "POST", body: report })
  },

  conversations: {
    list: () => request("/conversations"),
    openDirect: (membreId) => request("/conversations", { method: "POST", body: { membreId } }),
    messages: (id, after, signal) =>
      request(`/conversations/${encodeURIComponent(id)}/messages`, { query: { after }, signal }),
    send: (id, message) =>
      request(`/conversations/${encodeURIComponent(id)}/messages`, { method: "POST", body: message }),
    polls: (id) => request(`/conversations/${encodeURIComponent(id)}/sondages`),
    vote: (id, messageId, options) =>
      request(`/conversations/${encodeURIComponent(id)}/sondages/${messageId}/vote`, {
        method: "POST",
        body: { options }
      }),
    closePoll: (id, messageId) =>
      request(`/conversations/${encodeURIComponent(id)}/sondages/${messageId}/cloture`, { method: "POST" }),
    read: (id) => request(`/conversations/${encodeURIComponent(id)}/read`, { method: "POST" }),
    edit: (id, messageId, contenu) =>
      request(`/conversations/${encodeURIComponent(id)}/messages/${messageId}`, { method: "PATCH", body: { contenu } }),
    remove: (id, messageId) =>
      request(`/conversations/${encodeURIComponent(id)}/messages/${messageId}`, { method: "DELETE" }),
    react: (id, messageId, emoji) =>
      request(`/conversations/${encodeURIComponent(id)}/messages/${messageId}/reactions`, {
        method: "POST",
        body: { emoji }
      }),
    receipts: (id) => request(`/conversations/${encodeURIComponent(id)}/lectures`),
    mute: (id, duree) =>
      request(`/conversations/${encodeURIComponent(id)}/sourdine`, { method: "PUT", body: { duree } }),
    uploadMedia: (id, { file, type, contenu = "", dureeMs }, options) => {
      const form = new FormData();
      form.append("fichier", file, file.name || "fichier");
      form.append("type", type);
      form.append("contenu", contenu);
      if (dureeMs !== undefined) {
        form.append("dureeMs", String(Math.round(dureeMs)));
      }
      return upload(`/conversations/${encodeURIComponent(id)}/medias`, form, options);
    },
    uploadEncrypted: (id, blob, chiffre, options) => {
      const form = new FormData();
      form.append("fichier", blob, "chiffre.bin");
      form.append("chiffre", JSON.stringify(chiffre));
      return upload(`/conversations/${encodeURIComponent(id)}/medias-chiffres`, form, options);
    },
    editEncrypted: (id, messageId, chiffre) =>
      request(`/conversations/${encodeURIComponent(id)}/messages/${messageId}`, { method: "PATCH", body: { chiffre } })
  },

  keys: {
    mine: () => request("/cles/moi"),
    create: (clePublique, sauvegarde) => request("/cles/moi", { method: "PUT", body: { clePublique, sauvegarde } }),
    updateBackup: (version, sauvegarde) =>
      request("/cles/moi/sauvegarde", { method: "PUT", body: { version, sauvegarde } }),
    current: (userId) => request(`/cles/${encodeURIComponent(userId)}`),
    version: (userId, version) => request(`/cles/${encodeURIComponent(userId)}/${version}`)
  },

  notifications: {
    status: () => request("/notifications"),
    subscribe: (subscription) => request("/notifications", { method: "POST", body: subscription }),
    unsubscribe: (endpoint) => request("/notifications/desabonnement", { method: "POST", body: { endpoint } }),
    preferences: () => request("/notifications/preferences"),
    savePreferences: (changes) => request("/notifications/preferences", { method: "PUT", body: changes })
  },

  homework: {
    list: (start, days, enfant) => request("/devoirs", { query: { start, days, enfant } }),
    setDone: (id, fait) => request("/devoirs/fait", { method: "POST", body: { id, fait } })
  },

  grades: (periode, enfant, apercu) => request("/notes", { query: { periode, enfant, apercu } }),

  schoolLife: (periode, enfant) => request("/vie-scolaire", { query: { periode, enfant } }),

  canteen: (jour) => request("/cantine", { query: { jour } }),

  timetable: (start, days, enfant) => request("/timetable", { query: { start, days, enfant } }),

  announcements: {
    list: () => request("/annonces"),
    targets: () => request("/annonces/cibles"),
    publish: (announcement) => request("/annonces", { method: "POST", body: announcement })
  },

  admin: {
    overview: () => request("/admin/overview"),
    reports: {
      list: (statut) => request("/admin/signalements", { query: { statut } }),
      decide: (id, decision) => request(`/admin/signalements/${id}`, { method: "PATCH", body: decision }),
      context: (id) => request(`/admin/signalements/${id}/contexte`)
    },
    journal: () => request("/admin/journal"),
    users: {
      list: () => request("/admin/users"),
      create: (user) => request("/admin/users", { method: "POST", body: user }),
      update: (id, changes) => request(`/admin/users/${encodeURIComponent(id)}`, { method: "PATCH", body: changes }),
      remove: (id) => request(`/admin/users/${encodeURIComponent(id)}`, { method: "DELETE" })
    },
    groups: {
      list: () => request("/admin/groups"),
      create: (group) => request("/admin/groups", { method: "POST", body: group }),
      update: (id, changes) => request(`/admin/groups/${encodeURIComponent(id)}`, { method: "PATCH", body: changes }),
      remove: (id) => request(`/admin/groups/${encodeURIComponent(id)}`, { method: "DELETE" })
    }
  },
  privacy: {
    overview: () => request("/confidentialite"),
    exportUrl: "/api/confidentialite/export"
  }
};
