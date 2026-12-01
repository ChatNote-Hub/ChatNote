import { NavLink, useParams } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import { UsersPanel } from "./UsersPanel";
import { GroupsPanel } from "./GroupsPanel";
import { ModerationPanel } from "./ModerationPanel";
import styles from "./AdminPage.module.css";

const SECTIONS = [
  { id: "utilisateurs", label: "Utilisateurs", icon: "users", Panel: UsersPanel },
  { id: "groupes", label: "Groupes", icon: "group", Panel: GroupsPanel },
  { id: "moderation", label: "Modération", icon: "messages", Panel: ModerationPanel }
];

export function AdminPage() {
  const { section } = useParams();
  const active = SECTIONS.find((item) => item.id === section) ?? SECTIONS[0];
  const { Panel } = active;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <h1 className={styles.title}>Administration</h1>
        <nav className={styles.tabs} aria-label="Sections d'administration">
          {SECTIONS.map((item) => (
            <NavLink
              key={item.id}
              to={`/administration/${item.id}`}
              className={[styles.tab, item.id === active.id ? styles.tabActive : ""].join(" ")}
            >
              <Icon name={item.icon} size={17} />
              {item.label}
            </NavLink>
          ))}
        </nav>
      </header>
      <div className={styles.body}>
        <Panel />
      </div>
    </div>
  );
}
