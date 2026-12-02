export const ROLE_LABELS = {
  eleve: "Élève",
  parent: "Parent",
  professeur: "Professeur",
  personnel: "Personnel",
  admin: "Administration"
};

export const ROLE_PLURALS = {
  eleve: "Élèves",
  parent: "Parents",
  professeur: "Professeurs",
  personnel: "Personnel",
  admin: "Administration"
};

export const TAB_COUNT = 4;

export const ROLE_ORDER = ["eleve", "parent", "professeur", "personnel", "admin"];

export const SPACE_LABELS = {
  eleve: "Élève",
  parent: "Parent",
  professeur: "Professeur",
  vie_scolaire: "Vie scolaire",
  direction: "Direction"
};

const ITEMS = {
  dashboard: { to: "/administration", icon: "home", label: "Tableau de bord", short: "Accueil", end: true },
  messagerie: { to: "/messagerie", icon: "chat", label: "Messagerie", short: "Messages", badge: "unread" },
  annonces: { to: "/annonces", icon: "megaphone", label: "Annonces", short: "Annonces" },
  emploi_du_temps: { to: "/emploi-du-temps", icon: "calendar", label: "Emploi du temps", short: "Cours" },
  devoirs: { to: "/devoirs", icon: "book", label: "Devoirs", short: "Devoirs" },
  notes: { to: "/notes", icon: "star", label: "Notes", short: "Notes" },
  signalements: { to: "/administration/signalements", icon: "flag", label: "Signalements", short: "Signalements" },
  utilisateurs: { to: "/administration/utilisateurs", icon: "users", label: "Utilisateurs", short: "Comptes" },
  groupes: { to: "/administration/groupes", icon: "group", label: "Groupes", short: "Groupes" },
  moderation: { to: "/administration/moderation", icon: "shield", label: "Modération", short: "Modération" }
};

export function navigationFor(features) {
  if (features.includes("administration")) {
    return ["dashboard", "messagerie", "annonces", "signalements", "utilisateurs", "groupes", "moderation"].map(
      (id) => ({
        id,
        ...ITEMS[id]
      })
    );
  }
  return ["messagerie", "emploi_du_temps", "devoirs", "notes", "annonces"]
    .filter((id) => features.includes(id))
    .map((id) => ({ id, ...ITEMS[id] }));
}

export function homePath(features) {
  return features.includes("administration") ? "/administration" : "/messagerie";
}
