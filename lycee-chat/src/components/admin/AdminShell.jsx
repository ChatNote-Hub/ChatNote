import { useParams } from "react-router-dom";
import { AdminSidebar } from "./AdminSidebar";
import { StudentsPanel } from "./StudentsPanel";
import { GroupsPanel } from "./GroupsPanel";
import styles from "./AdminShell.module.css";

export function AdminShell() {
  const { section } = useParams();
  const activeSection = section === "groupes" ? "groupes" : "eleves";

  return (
    <div className={styles.shell}>
      <AdminSidebar activeSection={activeSection} />
      <main className={styles.content}>
        {activeSection === "eleves" ? <StudentsPanel /> : <GroupsPanel />}
      </main>
    </div>
  );
}
