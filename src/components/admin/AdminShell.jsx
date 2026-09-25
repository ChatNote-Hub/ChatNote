import { useParams } from "react-router-dom";
import { AdminSidebar } from "./AdminSidebar";
import { StudentsPanel } from "./StudentsPanel";
import { GroupsPanel } from "./GroupsPanel";
import { MessagesPanel } from "./MessagesPanel";
import styles from "./AdminShell.module.css";

const SECTIONS = ["eleves", "groupes", "messages"];

export function AdminShell() {
  const { section } = useParams();
  const activeSection = SECTIONS.includes(section) ? section : "eleves";

  return (
    <div className={styles.shell}>
      <AdminSidebar activeSection={activeSection} />
      <main className={styles.content}>
        {activeSection === "eleves" && <StudentsPanel />}
        {activeSection === "groupes" && <GroupsPanel />}
        {activeSection === "messages" && <MessagesPanel />}
      </main>
    </div>
  );
}
