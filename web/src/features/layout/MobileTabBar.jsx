import { useState } from "react";
import { NavLink } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConversations } from "../../context/ConversationsContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { AccountSheet } from "./AccountSheet";
import styles from "./MobileTabBar.module.css";

function Tab({ to, icon, label, badge }) {
  return (
    <NavLink to={to} className={({ isActive }) => [styles.tab, isActive ? styles.active : ""].join(" ")}>
      <span className={styles.icon}>
        <Icon name={icon} size={22} />
        {badge > 0 && <span className={styles.badge}>{badge > 99 ? "99+" : badge}</span>}
      </span>
      <span className={styles.label}>{label}</span>
    </NavLink>
  );
}

export function MobileTabBar() {
  const { user } = useAuth();
  const { unreadTotal } = useConversations();
  const [account, setAccount] = useState(false);

  return (
    <>
      <nav className={styles.bar} aria-label="Navigation principale" data-tabbar="">
        <Tab to="/messagerie" icon="chat" label="Messages" badge={unreadTotal} />
        <Tab to="/emploi-du-temps" icon="calendar" label="Cours" />
        <Tab to="/devoirs" icon="book" label="Devoirs" />
        <button
          type="button"
          className={[styles.tab, account ? styles.active : ""].join(" ")}
          onClick={() => setAccount(true)}
        >
          <span className={styles.icon}>
            <Avatar initials={user.avatarInitials} seed={user.id} size="xs" />
          </span>
          <span className={styles.label}>Moi</span>
        </button>
      </nav>
      {account && <AccountSheet onClose={() => setAccount(false)} />}
    </>
  );
}
