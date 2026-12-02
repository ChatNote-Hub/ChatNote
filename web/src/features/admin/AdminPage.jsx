import { useParams } from "react-router-dom";
import { Dashboard } from "./Dashboard";
import { UsersPanel } from "./UsersPanel";
import { GroupsPanel } from "./GroupsPanel";
import { ModerationPanel } from "./ModerationPanel";
import { ReportsPanel } from "./ReportsPanel";
import styles from "./AdminPage.module.css";

const SECTIONS = {
  utilisateurs: {
    title: "Utilisateurs",
    subtitle: "Élèves, parents, professeurs et personnel de l'établissement.",
    Panel: UsersPanel
  },
  signalements: {
    title: "Signalements",
    subtitle: "Messages et personnes signalés par les utilisateurs.",
    Panel: ReportsPanel
  },
  groupes: { title: "Groupes", subtitle: "Classes et groupes de discussion.", Panel: GroupsPanel },
  moderation: { title: "Modération", subtitle: "Toutes les conversations de l'établissement.", Panel: ModerationPanel }
};

export function AdminPage() {
  const { section } = useParams();
  const active = SECTIONS[section];

  if (!active) {
    return <Dashboard />;
  }

  const { Panel } = active;
  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>{active.title}</h1>
        <p className={styles.subtitle}>{active.subtitle}</p>
      </header>
      <div className={styles.body}>
        <Panel />
      </div>
    </div>
  );
}
