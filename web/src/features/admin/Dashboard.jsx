import { Link } from "react-router-dom";
import { api } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useResource } from "../../hooks/useResource";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import styles from "./Dashboard.module.css";

const TILES = [
  { key: "eleve", label: "Élèves", tone: "sky", icon: "school" },
  { key: "parent", label: "Parents", tone: "peach", icon: "users" },
  { key: "professeur", label: "Professeurs", tone: "mint", icon: "book" },
  { key: "staff", label: "Personnel et administration", tone: "lilac", icon: "shield" }
];

const ACTIONS = [
  { to: "/annonces", icon: "megaphone", label: "Publier une annonce", text: "Informer une ou plusieurs classes." },
  {
    to: "/administration/utilisateurs",
    icon: "user",
    label: "Ajouter un compte",
    text: "Parent, professeur ou personnel."
  },
  {
    to: "/administration/groupes",
    icon: "group",
    label: "Créer un groupe",
    text: "Une classe, une option, un projet."
  },
  { to: "/administration/signalements", icon: "flag", label: "Signalements", text: "Traiter ce qui a été signalé." }
];

function dayLabel(iso) {
  return new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "");
}

function Activity({ days }) {
  const max = Math.max(1, ...days.map((day) => day.messages));
  const total = days.reduce((sum, day) => sum + day.messages, 0);
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h2>Messages sur 7 jours</h2>
        <span className={styles.big}>{total}</span>
      </div>
      <div className={styles.chart} role="img" aria-label={`Messages par jour sur 7 jours, ${total} au total`}>
        {days.map((day) => (
          <div key={day.jour} className={styles.column}>
            <span className={styles.barWrap}>
              <span
                className={styles.bar}
                style={{ height: `${Math.max(day.messages ? 6 : 2, (day.messages / max) * 100)}%` }}
              />
              <span className={styles.tip}>
                {day.messages} message{day.messages > 1 ? "s" : ""}
              </span>
            </span>
            <span className={styles.day}>{dayLabel(day.jour)}</span>
          </div>
        ))}
      </div>
      <table className="visually-hidden">
        <caption>Messages par jour</caption>
        <tbody>
          {days.map((day) => (
            <tr key={day.jour}>
              <th scope="row">{day.jour}</th>
              <td>{day.messages}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function RecentAnnouncements() {
  const list = useResource(() => api.announcements.list(), []);
  const items = (list.data ?? []).slice(0, 3);
  return (
    <section className={styles.card}>
      <div className={styles.cardHead}>
        <h2>Dernières annonces</h2>
        <Link to="/annonces" className={styles.more}>
          Tout voir
          <Icon name="chevronRight" size={16} />
        </Link>
      </div>
      {list.loading && !list.data && <Spinner label="Chargement des annonces" />}
      {list.data && items.length === 0 && <p className={styles.muted}>Aucune annonce publiée pour le moment.</p>}
      <ul className={styles.announcements}>
        {items.map((item) => (
          <li key={item.id}>
            <b>{item.titre}</b>
            <span>
              {item.cibles.map((target) => target.nom).join(", ")} · lu par {item.lus}/{item.destinataires}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}

export function Dashboard() {
  const { user, etablissement } = useAuth();
  const overview = useResource(() => api.admin.overview(), []);
  const data = overview.data;
  const roles = data?.roles ?? {};
  const counts = { ...roles, staff: (roles.personnel ?? 0) + (roles.admin ?? 0) };

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.kicker}>{etablissement?.nom}</p>
        <h1 className={styles.title}>Bonjour {user.nom.split(" ")[0]}</h1>
      </header>

      {overview.loading && !data && <Spinner label="Chargement du tableau de bord" />}

      {data && (
        <>
          <div className={styles.tiles}>
            {TILES.map((tile) => (
              <Link key={tile.key} to="/administration/utilisateurs" className={styles.tile} data-tone={tile.tone}>
                <span className={styles.tileIcon}>
                  <Icon name={tile.icon} size={18} />
                </span>
                <span className={styles.tileValue}>{counts[tile.key] ?? 0}</span>
                <span className={styles.tileLabel}>{tile.label}</span>
              </Link>
            ))}
          </div>

          <div className={styles.grid}>
            <Activity days={data.activite} />
            <section className={styles.card}>
              <h2>En bref</h2>
              <dl className={styles.facts}>
                <div>
                  <dt>Actifs cette semaine</dt>
                  <dd>{data.actifs7j}</dd>
                </div>
                <div>
                  <dt>Groupes</dt>
                  <dd>{data.groupes}</dd>
                </div>
                <div>
                  <dt>Annonces publiées</dt>
                  <dd>{data.annonces}</dd>
                </div>
                <div>
                  <dt>Appareils notifiés</dt>
                  <dd>{data.appareils}</dd>
                </div>
                <div className={styles.alertFact} data-active={data.signalements > 0}>
                  <dt>
                    <Link to="/administration/signalements">Signalements à traiter</Link>
                  </dt>
                  <dd>{data.signalements}</dd>
                </div>
              </dl>
            </section>
          </div>

          <div className={styles.grid}>
            <section className={styles.card}>
              <h2>Actions rapides</h2>
              <div className={styles.actions}>
                {ACTIONS.map((action) => (
                  <Link key={action.to} to={action.to} className={styles.action}>
                    <span className={styles.actionIcon}>
                      <Icon name={action.icon} size={18} />
                    </span>
                    <span>
                      <b>{action.label}</b>
                      <small>{action.text}</small>
                    </span>
                  </Link>
                ))}
              </div>
            </section>
            <RecentAnnouncements />
          </div>
        </>
      )}
    </div>
  );
}
