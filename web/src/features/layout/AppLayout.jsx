import { useEffect, useState } from "react";
import { NavLink, Outlet, useMatch, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { ConversationsProvider, useConversations } from "../../context/ConversationsContext";
import { RealtimeProvider } from "../../context/RealtimeContext";
import { PushProvider } from "../../context/PushContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { disablePush } from "../../lib/push";
import { setAppBadge, useInstall } from "../../lib/install";
import { InstallGuide } from "../pwa/InstallGuide";
import { NotificationsToggle } from "./NotificationsToggle";
import { MobileTabBar } from "./MobileTabBar";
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
    setAppBadge(unreadTotal);
    return () => {
      document.title = app;
    };
  }, [unreadTotal, app]);
}

function useServiceWorkerNavigation() {
  const navigate = useNavigate();
  useEffect(() => {
    if (!("serviceWorker" in navigator)) {
      return undefined;
    }
    const onMessage = (event) => {
      if (event.data?.type === "navigate" && typeof event.data.url === "string" && event.data.url.startsWith("/")) {
        navigate(event.data.url);
      }
    };
    navigator.serviceWorker.addEventListener("message", onMessage);
    return () => navigator.serviceWorker.removeEventListener("message", onMessage);
  }, [navigate]);
}

function InstallItem() {
  const { app } = useConfig();
  const install = useInstall();
  const [guide, setGuide] = useState(false);
  if (!install.canPrompt && !install.needsManual) {
    return null;
  }
  return (
    <>
      <button
        type="button"
        className={`${styles.navItem} ${styles.installItem}`}
        onClick={() => (install.ios ? setGuide(true) : install.prompt())}
      >
        <Icon name="download" size={20} />
        <span className={styles.navLabel}>Installer l'appli</span>
      </button>
      {guide && <InstallGuide appName={app} onClose={() => setGuide(false)} />}
    </>
  );
}

function Rail() {
  const { user, etablissement, isAdmin, logout } = useAuth();
  const { unreadTotal } = useConversations();
  useUnreadTitle(unreadTotal);
  useServiceWorkerNavigation();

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
        <InstallItem />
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

function Shell() {
  const inConversation = useMatch("/messagerie/:conversationId");
  return (
    <div className={styles.shell} data-immersive={Boolean(inConversation)}>
      <Rail />
      <main className={styles.content}>
        <Outlet />
      </main>
      <MobileTabBar />
    </div>
  );
}

export function AppLayout() {
  return (
    <RealtimeProvider>
      <PushProvider>
        <ConversationsProvider>
          <Shell />
        </ConversationsProvider>
      </PushProvider>
    </RealtimeProvider>
  );
}
