export const ESTABLISHMENT = {
  name: "Lycée Jean Moulin",
  city: "Poitiers",
  ent: "Espace numérique de travail"
};

export const DEMO_ACCOUNT = {
  identifiant: "camille.bernard",
  motDePasse: "lycee2026",
  profile: {
    id: "eleve-camille-bernard",
    nom: "Camille Bernard",
    classe: "Terminale G3",
    avatarInitials: "CB",
    role: "eleve"
  }
};

export const ADMIN_ACCOUNT = {
  identifiant: "admin.lycee",
  motDePasse: "admin2026",
  profile: {
    id: "admin-vie-scolaire",
    nom: "Administration",
    classe: "Vie scolaire",
    avatarInitials: "AD",
    role: "admin"
  }
};

export const CONVERSATIONS = [
  {
    id: "girard-maths",
    nom: "Mme Girard",
    role: "Professeure de mathématiques",
    avatarInitials: "MG",
    dernierMessageA: "2026-09-10T17:42:00",
    messages: [
      {
        id: "m1",
        auteur: "correspondant",
        contenu: "Bonjour Camille, avez-vous pu avancer sur l'exercice 12 du chapitre sur les suites ?",
        horodatage: "2026-09-10T16:58:00"
      },
      {
        id: "m2",
        auteur: "moi",
        contenu: "Bonjour Madame, oui, j'ai terminé les questions 1 et 2, la 3 me pose encore souci.",
        horodatage: "2026-09-10T17:10:00"
      },
      {
        id: "m3",
        auteur: "correspondant",
        contenu: "Pas de problème, on reprend le raisonnement par récurrence ensemble mercredi en cours.",
        horodatage: "2026-09-10T17:42:00"
      }
    ]
  },
  {
    id: "terminale-g3",
    nom: "Terminale G3",
    role: "Groupe de classe",
    avatarInitials: "TG",
    dernierMessageA: "2026-09-11T08:15:00",
    messages: [
      {
        id: "m1",
        auteur: "correspondant",
        contenu: "Quelqu'un a les photos du tableau du cours de SES d'hier ?",
        horodatage: "2026-09-11T07:50:00",
        expediteur: "Lucas M."
      },
      {
        id: "m2",
        auteur: "correspondant",
        contenu: "Je les envoie ce midi, j'ai cours toute la matinée.",
        horodatage: "2026-09-11T08:15:00",
        expediteur: "Inès T."
      }
    ]
  },
  {
    id: "vie-scolaire",
    nom: "Vie scolaire",
    role: "Bureau des CPE",
    avatarInitials: "VS",
    dernierMessageA: "2026-09-09T11:20:00",
    messages: [
      {
        id: "m1",
        auteur: "correspondant",
        contenu: "Votre justificatif d'absence du 5 septembre a bien été enregistré.",
        horodatage: "2026-09-09T11:20:00"
      }
    ]
  },
  {
    id: "cdi",
    nom: "CDI",
    role: "Centre de documentation",
    avatarInitials: "CD",
    dernierMessageA: "2026-09-08T14:05:00",
    messages: [
      {
        id: "m1",
        auteur: "correspondant",
        contenu: "Le livre que vous avez réservé, \"Les Misérables\", est disponible au comptoir.",
        horodatage: "2026-09-08T14:05:00"
      }
    ]
  }
];

export const INITIAL_STUDENTS = [
  { id: "eleve-camille-bernard", nom: "Camille Bernard", classe: "Terminale G3" },
  { id: "eleve-lucas-martin", nom: "Lucas Martin", classe: "Terminale G3" },
  { id: "eleve-ines-tessier", nom: "Inès Tessier", classe: "Terminale G3" },
  { id: "eleve-nolan-perrot", nom: "Nolan Perrot", classe: "Première G1" },
  { id: "eleve-lea-fabre", nom: "Léa Fabre", classe: "Première G1" }
];

export const INITIAL_GROUPS = [
  {
    id: "groupe-terminale-g3",
    nom: "Terminale G3",
    membres: ["eleve-camille-bernard", "eleve-lucas-martin", "eleve-ines-tessier"]
  }
];
