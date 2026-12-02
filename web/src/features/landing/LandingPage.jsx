import { Link, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { Icon } from "../../components/ui/Icon";
import { Logo } from "../../components/ui/Logo";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { SchoolSearch } from "../establishments/SchoolSearch";
import { readStored } from "../../lib/storage";
import { AUDIENCES, FEATURES, MARQUEE, OPEN_FACTS, PILLS, PRIVACY, PRONOTE, REPOSITORIES, STEPS } from "./content";
import { Faq } from "./Faq";
import { HeroCollage } from "./HeroCollage";
import { Phones } from "./Phones";
import { stagger, useReveal } from "./useReveal";
import styles from "./LandingPage.module.css";

function SectionHead({ title, lead, eyebrow }) {
  return (
    <div className={styles.split} data-reveal="">
      <div>
        {eyebrow && <p className={styles.eyebrow}>{eyebrow}</p>}
        <h2 className={styles.sectionTitle}>{title}</h2>
      </div>
      {lead && <p className={styles.sectionLead}>{lead}</p>}
    </div>
  );
}

function Marquee() {
  const items = [...MARQUEE, ...MARQUEE];
  return (
    <div className={styles.marquee} aria-label="Fonctionnalités">
      <ul className={styles.marqueeTrack}>
        {items.map((label, index) => (
          <li key={`${label}-${index}`} aria-hidden={index >= MARQUEE.length || undefined}>
            <Icon name="sparkle" size={14} />
            {label}
          </li>
        ))}
      </ul>
    </div>
  );
}

function SearchCard({ onSelect, demo }) {
  const lastSchool = readStored("school");
  return (
    <div className={styles.heroAction}>
      <h2 className={styles.actionTitle}>Trouve ton établissement</h2>
      <SchoolSearch onSelect={onSelect} />
      {lastSchool && (
        <button className={`btn btn-primary ${styles.resume}`} type="button" onClick={() => onSelect(lastSchool)}>
          <small>Continuer avec</small>
          <span>{lastSchool.nom}</span>
        </button>
      )}
      <div className={styles.actionFoot}>
        {demo && (
          <Link className={styles.demoLink} to="/connexion" state={{ demo: true }}>
            Essayer la démo
            <Icon name="chevronRight" size={16} />
          </Link>
        )}
        <span className={styles.actionNote}>Collèges et lycées sur PRONOTE</span>
      </div>
    </div>
  );
}

export function LandingPage() {
  const { isAuthenticated, home } = useAuth();
  const config = useConfig();
  const navigate = useNavigate();
  const pageRef = useReveal();

  const openSchool = (school) => navigate("/connexion", { state: { school } });

  return (
    <div className={styles.page} ref={pageRef}>
      <header className={styles.nav}>
        <Link to="/" className={styles.logo} aria-label={`${config.app}, accueil`}>
          <Logo size="md" />
        </Link>
        <nav className={styles.navLinks}>
          <a href="#fonctionnalites">Fonctionnalités</a>
          <a href="#confidentialite">Confidentialité</a>
          <a href="#open-source">Open source</a>
          <a href="#questions">Questions</a>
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
        <section id="top" className={styles.hero}>
          <div className={styles.heroText}>
            <ul className={styles.pills}>
              {PILLS.map((pill) => (
                <li key={pill.label}>
                  <Icon name={pill.icon} size={15} />
                  {pill.label}
                </li>
              ))}
            </ul>
            <h1 className={styles.title}>
              La messagerie <mark>de ta classe</mark>, branchée sur PRONOTE.
            </h1>
            <p className={styles.lead}>
              Tes identifiants PRONOTE, ton ENT ou un QR code : en deux minutes, ta classe, tes profs, tes devoirs et
              tes notes sont au même endroit.
            </p>
            <SearchCard onSelect={openSchool} demo={config.demo} />
          </div>
          <HeroCollage />
        </section>

        <Marquee />

        <section id="fonctionnalites" className={styles.band}>
          <div className={styles.inner}>
            <SectionHead
              eyebrow="Messagerie"
              title="Tout ce qu'il faut, rien de plus."
              lead="Une messagerie pensée pour la classe : les bons groupes dès la première connexion, et les outils qui servent vraiment."
            />
            <div className={styles.features}>
              {FEATURES.map((feature, index) => (
                <article
                  key={feature.title}
                  className={styles.feature}
                  data-tone={feature.tone}
                  data-reveal=""
                  style={stagger(index)}
                >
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

        <section id="pronote" className={`${styles.band} ${styles.bandMuted}`}>
          <div className={styles.inner}>
            <SectionHead
              eyebrow="PRONOTE"
              title="Toute ta journée, au même endroit."
              lead="Emploi du temps, devoirs, notes, vie scolaire et cantine arrivent de PRONOTE, à côté de tes messages, avec une notification quand quelque chose change."
            />
            <div className={styles.bento}>
              {PRONOTE.map((item, index) => (
                <article
                  key={item.title}
                  className={styles.bentoCard}
                  data-wide={item.wide || undefined}
                  data-reveal=""
                  style={stagger(index)}
                >
                  <span className={styles.bentoIcon} data-tone={item.tone}>
                    <Icon name={item.icon} size={22} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="application" className={styles.band}>
          <div className={styles.inner}>
            <SectionHead
              eyebrow="Application"
              title="Pensée pour le téléphone, ouverte en deux secondes."
              lead="Une appli installable depuis le navigateur, avec les notifications, le mode sombre et l'emploi du temps à côté des messages."
            />
            <div data-reveal="">
              <Phones />
            </div>
          </div>
        </section>

        <section className={`${styles.band} ${styles.bandMuted}`}>
          <div className={styles.inner}>
            <SectionHead
              eyebrow="Pour chacun"
              title="Un espace pour chaque rôle."
              lead="Le profil PRONOTE décide de ce que tu vois : chacun a les outils de son rôle, et seulement ceux-là."
            />
            <div className={styles.audiences}>
              {AUDIENCES.map((audience, index) => (
                <article key={audience.title} className={styles.audience} data-reveal="" style={stagger(index)}>
                  <span className={styles.bentoIcon} data-tone={audience.tone}>
                    <Icon name={audience.icon} size={22} />
                  </span>
                  <h3>{audience.title}</h3>
                  <ul>
                    {audience.points.map((point) => (
                      <li key={point}>
                        <Icon name="check" size={15} />
                        {point}
                      </li>
                    ))}
                  </ul>
                </article>
              ))}
            </div>
          </div>
        </section>

        <section id="confidentialite" className={`${styles.band} ${styles.bandPrivacy}`}>
          <div className={styles.inner}>
            <SectionHead
              eyebrow="Confidentialité"
              title="Tes messages ne regardent que toi."
              lead="Pas de publicité, pas de revente de données, pas de traceur. Même l'administration de ton établissement ne peut pas lire tes conversations."
            />
            <div className={styles.privacyGrid}>
              {PRIVACY.map((item, index) => (
                <article key={item.title} className={styles.privacyCard} data-reveal="" style={stagger(index)}>
                  <span className={styles.privacyIcon} data-tone={item.tone}>
                    <Icon name={item.icon} size={22} />
                  </span>
                  <h3>{item.title}</h3>
                  <p>{item.text}</p>
                </article>
              ))}
            </div>
            <p className={styles.pledge} data-reveal="">
              <Icon name="sparkle" size={18} />
              Polices, scripts et icônes sont servis par {config.app} lui-même : aucun outil de statistiques, aucune
              régie publicitaire, aucun appel à Google ou Facebook pendant que tu navigues.
            </p>
          </div>
        </section>

        <section id="open-source" className={styles.band}>
          <div className={`${styles.inner} ${styles.openGrid}`}>
            <div className={styles.openText} data-reveal="">
              <p className={styles.eyebrow}>Open source</p>
              <h2 className={styles.sectionTitle}>Vérifiable par tous.</h2>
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
            <div className={styles.openSide} data-reveal="" style={stagger(1)}>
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
            <SectionHead eyebrow="Démarrer" title="Prêt en trente secondes." />
            <ol className={styles.steps}>
              {STEPS.map((step, index) => (
                <li key={step.title} className={styles.step} data-reveal="" style={stagger(index, 90)}>
                  <span className={styles.stepNumber}>{index + 1}</span>
                  <h3>{step.title}</h3>
                  <p>{step.text}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <section id="questions" className={styles.band}>
          <div className={`${styles.inner} ${styles.faqGrid}`}>
            <div data-reveal="">
              <p className={styles.eyebrow}>Questions</p>
              <h2 className={styles.sectionTitle}>Les questions qu'on nous pose.</h2>
            </div>
            <Faq />
          </div>
        </section>

        <section className={styles.cta}>
          <div className={styles.ctaInner} data-reveal="">
            <h2>Ta classe t'attend.</h2>
            <p>Trouve ton établissement et connecte-toi avec PRONOTE, ton ENT ou un QR code.</p>
            <div className={styles.ctaActions}>
              <a className="btn btn-primary" href="#top">
                Trouver mon établissement
              </a>
              {config.demo && (
                <Link className="btn btn-ghost" to="/connexion" state={{ demo: true }}>
                  Essayer la démo
                </Link>
              )}
            </div>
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
          <span>Non affilié à Index Éducation</span>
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
