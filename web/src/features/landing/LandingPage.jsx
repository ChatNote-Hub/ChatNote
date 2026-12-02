import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { Icon } from "../../components/ui/Icon";
import { Logo } from "../../components/ui/Logo";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { SchoolSearch } from "../establishments/SchoolSearch";
import { readStored } from "../../lib/storage";
import styles from "./LandingPage.module.css";

const FEATURES = [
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

const REPOSITORIES = {
  app: "https://github.com/ChatNote-Hub/ChatNote",
  upnote: "https://github.com/ChatNote-Hub/UpNote"
};

const PILLS = [
  { icon: "code", label: "Open source" },
  { icon: "lock", label: "Chiffré" },
  { icon: "shield", label: "Sans pub ni traceur" }
];

const PRIVACY = [
  {
    icon: "shield",
    tone: "mint",
    title: "L'administration ne lit pas tes messages",
    text: "Aucun accès aux conversations. Si quelqu'un signale un message, elle voit ce message et quelques messages autour, le temps de traiter le signalement. C'est journalisé, et tu es prévenu·e."
  },
  {
    icon: "lock",
    tone: "lilac",
    title: "Chiffré sur le serveur",
    text: "Messages, photos, vocaux et fichiers sont chiffrés en AES-256, avec une clé propre à chaque conversation. Une copie volée de la base ne révèle rien."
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

const OPEN_FACTS = [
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

const STEPS = [
  {
    title: "Trouve ton établissement",
    text: "Par son nom, sa ville ou en te localisant."
  },
  { title: "Connecte-toi", text: "Avec PRONOTE, ton ENT ou un QR code." },
  {
    title: "Écris à ta classe",
    text: "Les groupes et tes profs sont déjà là."
  }
];

function Collage() {
  return (
    <div className={styles.collage} aria-hidden="true">
      <div className={`${styles.piece} ${styles.pieceChat}`}>
        <p className={styles.kicker}>Terminale G3</p>
        <p className={styles.bubble}>
          <b>Lucas</b>Quelqu'un a les photos du tableau de SES ?
        </p>
        <p className={styles.bubble}>
          <b>Inès</b>Je les envoie ce midi.
        </p>
        <p className={`${styles.bubble} ${styles.bubbleMine}`}>Merci ! Révision mercredi ?</p>
      </div>
      <div className={`${styles.piece} ${styles.pieceCount}`}>
        <p className={styles.kicker}>Devoirs</p>
        <p className={styles.count}>
          3<small>à rendre cette semaine</small>
        </p>
      </div>
      <div className={`${styles.piece} ${styles.pieceDay}`}>
        <p className={styles.kicker}>Mercredi</p>
        <div className={styles.lesson}>
          <span className={styles.lessonTime}>08:00</span>
          <span>
            <b>Mathématiques</b>
            <small>B204 · M. Lefèvre</small>
          </span>
        </div>
        <div className={styles.lesson}>
          <span className={styles.lessonTime}>13:30</span>
          <span>
            <b>SES</b>
            <small>A112 · Mme Girard</small>
          </span>
        </div>
      </div>
      <div className={`${styles.piece} ${styles.piecePoll}`}>
        <p className={styles.kicker}>Sondage</p>
        <p className={styles.pollTitle}>On révise où ?</p>
        {[
          ["Au CDI", 18, 72],
          ["En visio", 5, 22],
          ["Pas dispo", 1, 6]
        ].map(([label, votes, share]) => (
          <p key={label} className={styles.option}>
            <i style={{ width: `${share}%` }} />
            <span>{label}</span>
            <span>{votes}</span>
          </p>
        ))}
      </div>
    </div>
  );
}

function Phones() {
  return (
    <div className={styles.phones} aria-hidden="true">
      <div className={styles.phone}>
        <div className={styles.phoneHead}>
          <b>Messagerie</b>
          <small>Lycée Jean Moulin</small>
        </div>
        {[
          ["TG", "sky", "Terminale G3", "Inès : je les envoie", 4, true],
          ["MG", "peach", "Mme Girard", "DM pour lundi", 1, false],
          ["CD", "mint", "CDI", "Horaires de la semaine", 0, false],
          ["VS", "butter", "Vie scolaire", "Sortie du 12", 0, false]
        ].map(([initials, tone, name, preview, unread, active]) => (
          <div key={name} className={`${styles.row} ${active ? styles.rowActive : ""}`}>
            <span className={styles.av} data-tone={tone}>
              {initials}
            </span>
            <span className={styles.rowText}>
              <b>{name}</b>
              <small>{preview}</small>
            </span>
            {unread > 0 && <span className={styles.unread}>{unread}</span>}
          </div>
        ))}
      </div>
      <div className={styles.phone}>
        <div className={styles.phoneHead}>
          <b>Mme Girard</b>
          <small>Mathématiques</small>
        </div>
        <p className={styles.phoneBubble}>
          <b>Mme Girard</b>Le sujet du DM est dans les devoirs, à rendre lundi.
        </p>
        <p className={`${styles.phoneBubble} ${styles.bubbleMine}`}>Merci, on peut faire l'exercice 7 à deux ?</p>
        <p className={styles.phoneBubble}>
          <b>Mme Girard</b>Oui, rendez une seule copie.
        </p>
      </div>
      <div className={styles.phone}>
        <div className={styles.phoneHead}>
          <b>Cette semaine</b>
          <small>Devoirs PRONOTE</small>
        </div>
        {[
          ["DM de maths, ex. 4 à 7", "lun.", true],
          ["Fiche SES, chapitre 3", "ven.", false],
          ["Oral d'anglais", "ven.", false]
        ].map(([label, day, done]) => (
          <div key={label} className={styles.task}>
            <span className={`${styles.box} ${done ? styles.boxDone : ""}`}>
              {done && <Icon name="check" size={12} />}
            </span>
            <span className={styles.taskLabel}>{label}</span>
            <small>{day}</small>
          </div>
        ))}
        <div className={styles.slot}>
          <b>Mathématiques</b>
          <small>Mer. 08:00 · B204</small>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, home } = useAuth();
  const config = useConfig();
  const navigate = useNavigate();
  const lastSchool = readStored("school");

  const openSchool = (school) => navigate("/connexion", { state: { school } });

  return (
    <div className={styles.page}>
      <header className={styles.nav}>
        <Link to="/" className={styles.logo} aria-label={`${config.app}, accueil`}>
          <Logo size="md" />
        </Link>
        <nav className={styles.navLinks}>
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#confidentialite">Confidentialité</a>
          <a href="#open-source">Open source</a>
        </nav>
        <ThemeToggle />
        {isAuthenticated ? (
          <Link className="btn btn-primary" to={home ?? "/messagerie"}>
            Ouvrir {config.app}
          </Link>
        ) : (
          <Link className={styles.login} to="/connexion">
            Se connecter
          </Link>
        )}
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <h1 className={styles.title}>
              La messagerie <mark>de ta classe</mark>, branchée sur PRONOTE.
            </h1>
            <p className={styles.lead}>
              Tes identifiants PRONOTE, ton ENT ou un QR code : en deux minutes, toute ta classe est là.
            </p>
            <ul className={styles.pills}>
              {PILLS.map((pill) => (
                <li key={pill.label}>
                  <Icon name={pill.icon} size={15} />
                  {pill.label}
                </li>
              ))}
            </ul>
          </div>

          <Collage />

          <div className={styles.heroAction}>
            <h2 className={styles.actionTitle}>Trouve ton établissement</h2>
            <SchoolSearch onSelect={openSchool} />
            {lastSchool && (
              <button className="btn btn-primary" type="button" onClick={() => openSchool(lastSchool)}>
                Continuer avec {lastSchool.nom}
              </button>
            )}
            {config.demo && (
              <Link className={styles.demoLink} to="/connexion" state={{ demo: true }}>
                Essayer la démo
                <Icon name="chevronRight" size={16} />
              </Link>
            )}
            <p className={styles.actionNote}>Collèges et lycées sur PRONOTE</p>
          </div>
        </section>

        <section id="application" className={`${styles.band} ${styles.bandMuted}`}>
          <div className={styles.inner}>
            <div className={styles.split}>
              <h2 className={styles.sectionTitle}>Pensée pour le téléphone, ouverte en deux secondes.</h2>
              <p className={styles.sectionLead}>
                Une appli installable avec les notifications, l'emploi du temps et les devoirs PRONOTE à côté des
                messages.
              </p>
            </div>
            <Phones />
          </div>
        </section>

        <section id="fonctionnalites" className={styles.band}>
          <div className={styles.inner}>
            <h2 className={styles.sectionTitle}>Tout ce qu'il faut, rien de plus.</h2>
            <div className={styles.features}>
              {FEATURES.map((feature) => (
                <article key={feature.title} className={styles.feature} data-tone={feature.tone}>
                  <span className={styles.featureIcon}>
                    <Icon name={feature.icon} size={22} />
                  </span>
                  <h3>{feature.title}</h3>
                  <p>{feature.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="confidentialite" className={`${styles.band} ${styles.bandPrivacy}`}>
          <div className={styles.inner}>
            <div className={styles.split}>
              <h2 className={styles.sectionTitle}>Tes messages ne regardent que toi.</h2>
              <p className={styles.sectionLead}>
                Pas de publicité, pas de revente de données, pas de traceur. Même l'administration de ton établissement
                ne peut pas lire tes conversations.
              </p>
            </div>
            <div className={styles.privacyGrid}>
              {PRIVACY.map((item) => (
                <article key={item.title} className={styles.privacyCard}>
                  <span className={styles.privacyIcon} data-tone={item.tone}>
                    <Icon name={item.icon} size={22} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
            <p className={styles.pledge}>
              <Icon name="sparkle" size={18} />
              Polices, scripts et icônes sont servis par {config.app} lui-même : aucun outil de statistiques, aucune
              régie publicitaire, aucun appel à Google ou Facebook pendant que tu navigues.
            </p>
          </div>
        </section>

        <section id="open-source" className={styles.band}>
          <div className={`${styles.inner} ${styles.openGrid}`}>
            <div className={styles.openText}>
              <h2 className={styles.sectionTitle}>Open source, vérifiable par tous.</h2>
              <p className={styles.openLead}>
                Le code de {config.app} et d'UpNote, la bibliothèque qui parle à PRONOTE, est public. Chacun peut
                vérifier comment ses données sont traitées, signaler une faille ou proposer une amélioration.
              </p>
              <div className={styles.openLinks}>
                <a className="btn btn-primary" href={REPOSITORIES.app} target="_blank" rel="noreferrer">
                  <Icon name="code" size={18} />
                  Code de {config.app}
                </a>
                <a className="btn btn-ghost" href={REPOSITORIES.upnote} target="_blank" rel="noreferrer">
                  UpNote
                  <Icon name="chevronRight" size={16} />
                </a>
              </div>
            </div>
            <div className={styles.openSide}>
              <pre className={styles.terminal} aria-label="Installer sur son propre serveur">
                <span className={styles.terminalBar} aria-hidden="true">
                  <i />
                  <i />
                  <i />
                </span>
                <code>
                  <span className={styles.prompt}>$</span> git clone {REPOSITORIES.app}
                  {"\n"}
                  <span className={styles.prompt}>$</span> cd ChatNote && cp .env.example .env
                  {"\n"}
                  <span className={styles.prompt}>$</span> docker compose up -d
                </code>
              </pre>
              <ul className={styles.facts}>
                {OPEN_FACTS.map((fact) => (
                  <li key={fact.title}>
                    <Icon name="check" size={16} />
                    <span>
                      <b>{fact.title}</b>
                      {fact.text}
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section id="etapes" className={`${styles.band} ${styles.bandMuted}`}>
          <div className={styles.inner}>
            <h2 className={styles.sectionTitle}>Prêt en trente secondes.</h2>
            <ol className={styles.steps}>
              {STEPS.map((step, index) => (
                <li key={step.title} className={styles.step}>
                  <span className={styles.stepNumber}>{index + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
            <p className={styles.trust}>
              <Icon name="school" size={20} />
              {config.app} est un projet indépendant et open source, non affilié à Index Éducation, éditeur de PRONOTE.
            </p>
          </div>
        </section>
      </main>

      <footer className={styles.footer}>
        <span className={styles.footerBrand}>
          <Logo size="sm" />
          <span>© {new Date().getFullYear()}</span>
        </span>
        <span className={styles.footerLinks}>
          <span>Logiciel libre sous licence MIT</span>
          <a href={REPOSITORIES.app} target="_blank" rel="noreferrer">
            Code source
          </a>
          <a href={REPOSITORIES.upnote} target="_blank" rel="noreferrer">
            UpNote
          </a>
        </span>
      </footer>
    </div>
  );
}
