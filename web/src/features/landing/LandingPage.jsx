import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { Icon } from "../../components/ui/Icon";
import { Logo } from "../../components/ui/Logo";
import { SchoolSearch } from "../establishments/SchoolSearch";
import { readStored } from "../../lib/storage";
import styles from "./LandingPage.module.css";

const FEATURES = [
  {
    icon: "key",
    title: "Connexion PRONOTE, ENT ou QR code",
    text: "Les mêmes identifiants que d'habitude, l'ENT de ton académie ou le QR code généré par PRONOTE."
  },
  {
    icon: "chat",
    title: "Toute la classe au même endroit",
    text: "Professeurs, camarades, vie scolaire et CDI : des conversations claires, avec les non-lus en un coup d'œil."
  },
  {
    icon: "calendar",
    title: "Ton emploi du temps",
    text: "La semaine en cours directement depuis PRONOTE, avec les cours annulés et les évaluations mis en évidence."
  },
  {
    icon: "shield",
    title: "Un espace encadré",
    text: "L'administration de l'établissement gère les groupes et peut modérer les échanges."
  }
];

const STEPS = [
  { title: "Trouve ton établissement", text: "Par son nom, sa ville ou en te localisant." },
  { title: "Connecte-toi", text: "Avec PRONOTE, ton ENT ou un QR code." },
  { title: "Discute", text: "Ta classe et tes professeurs sont déjà là." }
];

function ChatPreview() {
  return (
    <div className={styles.preview} aria-hidden="true">
      <div className={styles.previewHeader}>
        <span className={styles.previewAvatar}>TG</span>
        <span>
          <strong>Terminale G3</strong>
          <small>Groupe · 28 membres</small>
        </span>
      </div>
      <div className={styles.previewBody}>
        <p className={styles.bubble}>
          <b>Lucas</b>Quelqu'un a les photos du tableau de SES ?
        </p>
        <p className={styles.bubble}>
          <b>Inès</b>Je les envoie ce midi 📸
        </p>
        <p className={`${styles.bubble} ${styles.mine}`}>Merci ! On révise ensemble mercredi ?</p>
        <div className={styles.lesson}>
          <span />
          <div>
            <strong>Mathématiques</strong>
            <small>08:00 – 10:00 · B204</small>
          </div>
        </div>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated } = useAuth();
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
          <a href="#etapes">Comment ça marche</a>
        </nav>
        {isAuthenticated ? (
          <Link className="btn btn-primary" to="/messagerie">
            Ouvrir {config.app}
          </Link>
        ) : (
          <Link className="btn btn-ghost" to="/connexion">
            Se connecter
          </Link>
        )}
      </header>

      <main>
        <section className={styles.hero}>
          <div className={styles.heroText}>
            <span className={styles.eyebrow}>
              <Icon name="sparkle" size={14} />
              Pour les collèges et lycées sur PRONOTE
            </span>
            <h1 className={styles.title}>La messagerie de ton établissement, enfin simple.</h1>
            <p className={styles.lead}>
              {config.app} se connecte à PRONOTE pour réunir élèves, professeurs et vie scolaire dans une messagerie
              moderne, avec ton emploi du temps à portée de main.
            </p>

            <SchoolSearch size="lg" onSelect={openSchool} />

            <div className={styles.heroActions}>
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
            </div>
          </div>
          <ChatPreview />
        </section>

        <section id="fonctionnalites" className={styles.section}>
          <h2 className={styles.sectionTitle}>Tout ce qu'il faut, rien de plus</h2>
          <div className={styles.features}>
            {FEATURES.map((feature) => (
              <article key={feature.title} className={styles.feature}>
                <span className={styles.featureIcon}>
                  <Icon name={feature.icon} size={20} />
                </span>
                <h3>{feature.title}</h3>
                <p>{feature.text}</p>
              </article>
            ))}
          </div>
        </section>

        <section id="etapes" className={styles.section}>
          <h2 className={styles.sectionTitle}>Prêt en trente secondes</h2>
          <ol className={styles.steps}>
            {STEPS.map((step, index) => (
              <li key={step.title} className={styles.step}>
                <span className={styles.stepNumber}>{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.text}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className={styles.trust}>
          <Icon name="lock" size={22} />
          <p>
            Ton mot de passe est transmis directement à PRONOTE et n'est jamais enregistré. {config.app} n'est pas
            affilié à Index Éducation.
          </p>
        </section>
      </main>

      <footer className={styles.footer}>
        <span className={styles.footerBrand}>
          <Logo size="sm" />
          <span>© {new Date().getFullYear()}</span>
        </span>
        <a href="https://github.com/ChatNote-Hub" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
    </div>
  );
}
