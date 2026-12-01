import { useEffect } from "react";
import { NavLink, Outlet } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { ConversationsProvider, useConversations } from "../../context/ConversationsContext";
import { RealtimeProvider } from "../../context/RealtimeContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { disablePush } from "../../lib/push";
import { NotificationsToggle } from "./NotificationsToggle";
import styles from "./AppLayout.module.css";

function NavItem({ to, icon, label, badge }) {
  return (
    <NavLink to={to} className={({ isActive }) => [styles.navItem, isActive ? styles.active : ""].join(" ")}>
      <Icon name={icon} size={20} />
      <span className={styles.navLabel}>{label}</span>
      {badge > 0 && <span className={styles.badge}>{badge > 99 ? "99+" : badge}</span>}
    </NavLink>
  );
}

function useUnreadTitle(unreadTotal) {
  const { app } = useConfig();
  useEffect(() => {
    document.title = unreadTotal > 0 ? `(${unreadTotal}) ${app}` : app;
    return () => {
      document.title = app;
    };
  }, [unreadTotal, app]);
}

function Rail() {
  const { user, etablissement, isAdmin, logout } = useAuth();
  const { unreadTotal } = useConversations();
  useUnreadTitle(unreadTotal);

  const signOut = async () => {
    await disablePush().catch(() => undefined);
    await logout();
  };

  return (
    <aside className={styles.rail}>
      <div className={styles.brand}>
        <span className={styles.brandName}>{etablissement?.nom ?? "ChatNote"}</span>
        {etablissement?.ville && <span className={styles.brandCity}>{etablissement.ville}</span>}
      </div>

      <nav className={styles.nav} aria-label="Navigation principale">
        <NavItem to="/messagerie" icon="chat" label="Messagerie" badge={unreadTotal} />
        <NavItem to="/emploi-du-temps" icon="calendar" label="Emploi du temps" />
        <NavItem to="/devoirs" icon="book" label="Devoirs" />
        {isAdmin && <NavItem to="/administration" icon="shield" label="Administration" />}
        <span className={styles.navSpacer} />
        <NotificationsToggle />
      </nav>

      <div className={styles.profile}>
        <Avatar initials={user.avatarInitials} seed={user.id} size="sm" />
        <div className={styles.profileText}>
          <span className={styles.profileName}>{user.nom}</span>
          <span className={styles.profileDetail}>{user.detail}</span>
        </div>
        <ThemeToggle />
        <button className={styles.logout} type="button" onClick={signOut} title="Se déconnecter">
          <Icon name="logout" />
          <span className="visually-hidden">Se déconnecter</span>
        </button>
      </div>
    </aside>
  );
}

export function AppLayout() {
  return (
    <RealtimeProvider>
      <ConversationsProvider>
        <div className={styles.shell}>
          <Rail />
          <main className={styles.content}>
            <Outlet />
          </main>
        </div>
      </ConversationsProvider>
    </RealtimeProvider>
  );
}
