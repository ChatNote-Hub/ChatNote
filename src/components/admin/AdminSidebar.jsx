import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ESTABLISHMENT } from "../../data/mockData";
import styles from "./AdminSidebar.module.css";

export function AdminSidebar({ activeSection }) {
  const { user, logout } = useAuth();

  return (
    <aside className={styles.sidebar}>
      <div className={styles.header}>
        <span className={styles.establishment}>{ESTABLISHMENT.name}</span>
        <span className={styles.city}>Administration</span>
      </div>

      <div className={styles.userCard}>
        <div className={styles.userAvatar}>{user.avatarInitials}</div>
        <div className={styles.userInfo}>
          <span className={styles.userName}>{user.nom}</span>
          <span className={styles.userRole}>{user.classe}</span>
        </div>
        <button className={styles.logoutButton} onClick={logout} type="button">
          Déconnexion
        </button>
      </div>

      <nav className={styles.nav}>
        <NavLink
          to="/administration/eleves"
          className={[styles.navItem, activeSection === "eleves" ? styles.navItemActive : ""].join(" ")}
        >
          Élèves
        </NavLink>
        <NavLink
          to="/administration/groupes"
          className={[styles.navItem, activeSection === "groupes" ? styles.navItemActive : ""].join(" ")}
        >
          Groupes
        </NavLink>
        <NavLink
          to="/administration/messages"
          className={[styles.navItem, activeSection === "messages" ? styles.navItemActive : ""].join(" ")}
        >
          Messages
        </NavLink>
      </nav>

      <NavLink to="/messagerie" className={styles.backLink}>
        Retour à la messagerie
      </NavLink>
    </aside>
  );
}
