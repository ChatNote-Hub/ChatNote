import { useEffect, useState } from "react";
import { NavLink, Outlet, useMatch, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { ConversationsProvider, useConversations } from "../../context/ConversationsContext";
import { RealtimeProvider } from "../../context/RealtimeContext";
import { PushProvider } from "../../context/PushContext";
import { E2eeProvider } from "../../context/E2eeContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { disablePush } from "../../lib/push";
import { setAppBadge, useInstall } from "../../lib/install";
import { InstallGuide } from "../pwa/InstallGuide";
import { NotificationsToggle } from "./NotificationsToggle";
import { MobileTabBar } from "./MobileTabBar";
import { AccountSheet } from "./AccountSheet";
import { LiveToasts } from "./LiveToasts";
import { ChildProvider } from "../family/ChildContext";
import styles from "./AppLayout.module.css";

function NavItem({ to, icon, label, badge, end }) {
  return (
    <NavLink to={to} end={end} className={({ isActive }) => [styles.navItem, isActive ? styles.active : ""].join(" ")}>
      <Icon name={icon} size={20} />
      <span className={styles.navLabel}>{label}</span>
      {badge > 0 && <span className={styles.badge}>{badge > 99 ? "99+" : badge}</span>}
    </NavLink>
  );
}

const ROLE_SPACES = {
  eleve: "Espace élève",
  parent: "Espace parents",
  professeur: "Espace professeur",
  personnel: "Espace personnel",
  admin: "Administration"
};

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
  const { user, etablissement, navigation, logout } = useAuth();
  const { unreadTotal } = useConversations();
  useUnreadTitle(unreadTotal);
  useServiceWorkerNavigation();
  const [account, setAccount] = useState(false);

  const signOut = async () => {
    await disablePush().catch(() => undefined);
    await logout();
  };

  return (
    <aside className={styles.rail}>
      <div className={styles.brand}>
        <span className={styles.brandName}>{etablissement?.nom ?? "ChatNote"}</span>
        <span className={styles.brandCity}>
          {[ROLE_SPACES[user.role], etablissement?.ville].filter(Boolean).join(" · ")}
        </span>
      </div>

      <nav className={styles.nav} aria-label="Navigation principale">
        {navigation.map((item) => (
          <NavItem
            key={item.id}
            to={item.to}
            icon={item.icon}
            label={item.label}
            end={item.end}
            badge={item.badge === "unread" ? unreadTotal : 0}
          />
        ))}
        <span className={styles.navSpacer} />
        <InstallItem />
        <NotificationsToggle />
      </nav>

      <div className={styles.profile}>
        <button type="button" className={styles.profileButton} onClick={() => setAccount(true)} title="Mon compte">
          <Avatar initials={user.avatarInitials} seed={user.id} size="sm" />
          <span className={styles.profileText}>
            <span className={styles.profileName}>{user.nom}</span>
            <span className={styles.profileDetail}>{user.detail}</span>
          </span>
        </button>
        <ThemeToggle />
        <button className={styles.logout} type="button" onClick={signOut} title="Se déconnecter">
          <Icon name="logout" />
          <span className="visually-hidden">Se déconnecter</span>
        </button>
      </div>
      {account && <AccountSheet onClose={() => setAccount(false)} withNavigation={false} />}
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
      <LiveToasts />
    </div>
  );
}

export function AppLayout() {
  return (
    <RealtimeProvider>
      <PushProvider>
        <E2eeProvider>
          <ConversationsProvider>
            <ChildProvider>
              <Shell />
            </ChildProvider>
          </ConversationsProvider>
        </E2eeProvider>
      </PushProvider>
    </RealtimeProvider>
  );
}
