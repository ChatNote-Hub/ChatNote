export const REPOSITORIES = {
  app: "https://github.com/ChatNote-Hub/ChatNote",
  upnote: "https://github.com/ChatNote-Hub/UpNote"
};

export const PILLS = [
  { icon: "code", label: "Open source" },
  { icon: "lock", label: "Chiffré" },
  { icon: "shield", label: "Sans pub ni traceur" }
];

export const MARQUEE = [
  "Messagerie de classe",
  "Emploi du temps",
  "Devoirs",
  "Notes et moyennes",
  "Vie scolaire",
  "Menu de la cantine",
  "Sondages",
  "Messages vocaux",
  "Photos et fichiers",
  "Notifications",
  "Réactions",
  "Mentions",
  "Mode sombre"
];

export const FEATURES = [
  {
    icon: "key",
    tone: "sky",
    title: "PRONOTE, ENT ou QR code",
    text: "Les identifiants de tous les jours, l'ENT de ton académie ou le QR code généré par PRONOTE."
  },
  {
    icon: "group",
    tone: "mint",
    title: "Les classes déjà créées",
    text: "Ta classe et tes profs t'attendent dès la première connexion, sans lien d'invitation."
  },
  {
    icon: "poll",
    tone: "butter",
    title: "Sondages, photos, vocaux",
    text: "Vote anonyme ou non, photos du tableau, messages vocaux et fichiers jusqu'à 10 Mo."
  },
  {
    icon: "flag",
    tone: "peach",
    title: "Signaler et bloquer",
    text: "Un message déplacé se signale en deux gestes, et tu peux bloquer quelqu'un à tout moment."
  }
];

export const PRONOTE = [
  {
    icon: "sun",
    tone: "butter",
    title: "Aujourd'hui",
    text: "Ton prochain cours, les devoirs pour demain, tes dernières notes et le menu du jour sur un seul écran.",
    wide: true
  },
  {
    icon: "star",
    tone: "blush",
    title: "Notes et moyennes",
    text: "Moyenne générale, moyennes par matière comparées à la classe, et une notification à chaque nouvelle note."
  },
  {
    icon: "book",
    tone: "mint",
    title: "Devoirs à cocher",
    text: "Les devoirs de PRONOTE avec leurs pièces jointes, et un rappel à 18 h pour ceux du lendemain."
  },
  {
    icon: "calendar",
    tone: "sky",
    title: "Emploi du temps",
    text: "Un cours annulé ou modifié ? Tu es prévenu·e dès que l'emploi du temps bouge."
  },
  {
    icon: "shield",
    tone: "lilac",
    title: "Vie scolaire et cantine",
    text: "Absences, retards et sanctions à justifier, et le menu de la semaine."
  }
];

export const AUDIENCES = [
  {
    icon: "user",
    tone: "sky",
    title: "Élèves",
    points: [
      "Ta classe et tes profs déjà là",
      "Devoirs, notes et emploi du temps",
      "Partage un cours ou un devoir en un geste"
    ]
  },
  {
    icon: "users",
    tone: "peach",
    title: "Parents",
    points: [
      "Un espace par enfant",
      "Notes, absences et devoirs en un coup d'œil",
      "Écrire aux professeurs et à la vie scolaire"
    ]
  },
  {
    icon: "school",
    tone: "mint",
    title: "Professeurs",
    points: ["Échanger avec élèves et familles", "Annonces et sondages", "Aucun numéro de téléphone à donner"]
  },
  {
    icon: "shield",
    tone: "lilac",
    title: "Administration",
    points: ["Comptes, groupes et annonces", "Traitement des signalements", "Sans accès aux conversations privées"]
  }
];

export const PRIVACY = [
  {
    icon: "shield",
    tone: "mint",
    title: "L'administration ne lit pas tes messages",
    text: "Aucun accès aux conversations. Si quelqu'un signale un message, elle voit ce message et quelques messages autour, le temps de traiter le signalement. C'est journalisé, et tu es prévenu·e."
  },
  {
    icon: "lock",
    tone: "lilac",
    title: "Chiffré de bout en bout",
    text: "Active-le avec ton correspondant : vos messages privés sont chiffrés sur vos appareils, et même le serveur ne peut plus les lire. Le reste est chiffré sur le serveur en AES-256."
  },
  {
    icon: "key",
    tone: "sky",
    title: "Ton mot de passe reste chez PRONOTE",
    text: "Il est transmis directement à PRONOTE et n'est jamais enregistré."
  },
  {
    icon: "clock",
    tone: "butter",
    title: "Rien n'est gardé pour toujours",
    text: "Les messages s'effacent automatiquement, au bout d'un an par défaut, et tu peux télécharger tes données quand tu veux."
  }
];

export const OPEN_FACTS = [
  { title: "Licence MIT", text: "Libre de lire, d'utiliser, de modifier et de redistribuer." },
  {
    title: "Auto-hébergeable",
    text: "Un établissement peut l'installer sur son propre serveur : ses données ne sortent pas de chez lui."
  },
  {
    title: "Que du logiciel libre",
    text: "React, FastAPI, PostgreSQL, Docker et Caddy. Aucun service payant ni compte cloud requis."
  }
];

export const STEPS = [
  { title: "Trouve ton établissement", text: "Par son nom, sa ville ou en te localisant." },
  { title: "Connecte-toi", text: "Avec PRONOTE, ton ENT ou un QR code." },
  { title: "Écris à ta classe", text: "Les groupes et tes profs sont déjà là." }
];

export const FAQ = [
  {
    question: "C'est gratuit ?",
    answer: "Oui. ChatNote est un logiciel libre sous licence MIT, sans publicité ni abonnement."
  },
  {
    question: "Mon établissement doit-il installer quelque chose ?",
    answer:
      "Non. Si ton établissement utilise PRONOTE, cherche-le et connecte-toi. Il peut aussi héberger ChatNote sur son propre serveur pour garder les données chez lui."
  },
  {
    question: "L'établissement ou mes parents peuvent-ils lire mes messages ?",
    answer:
      "Non. Seuls les membres d'une conversation la lisent. L'administration ne voit qu'un message signalé, avec un contexte limité, et chaque consultation est journalisée et annoncée aux personnes concernées. Un parent a son propre compte et ne voit pas tes conversations."
  },
  {
    question: "Mon mot de passe PRONOTE est-il enregistré ?",
    answer:
      "Jamais. Il est transmis à PRONOTE pour ouvrir la session puis oublié. Avec le QR code, seul un jeton chiffré est gardé pour rester connecté."
  },
  {
    question: "Comment l'installer sur mon téléphone ?",
    answer:
      "ChatNote est une appli web installable : depuis ton navigateur, choisis « Ajouter à l'écran d'accueil ». Elle s'ouvre alors comme une appli, avec les notifications."
  },
  {
    question: "Est-ce une appli officielle de PRONOTE ?",
    answer:
      "Non. ChatNote est un projet indépendant et open source, non affilié à Index Éducation, éditeur de PRONOTE. Il utilise ton compte PRONOTE comme le ferait l'appli mobile."
  }
];
