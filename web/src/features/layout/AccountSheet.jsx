import { useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { usePush } from "../../context/PushContext";
import { Avatar } from "../../components/ui/Avatar";
import { Icon } from "../../components/ui/Icon";
import { Sheet } from "../../components/ui/Sheet";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { disablePush } from "../../lib/push";
import { useInstall } from "../../lib/install";
import { InstallGuide } from "../pwa/InstallGuide";
import { AlertPreferences } from "./AlertPreferences";
import { TAB_COUNT } from "../../lib/roles";
import styles from "./AccountSheet.module.css";

const PUSH_LABELS = {
  on: "Activées",
  off: "Désactivées",
  denied: "Bloquées",
  busy: "…"
};

export function AccountSheet({ onClose, withNavigation = true }) {
  const { user, etablissement, navigation, logout } = useAuth();
  const extra = withNavigation ? navigation.slice(TAB_COUNT) : [];
  const { app } = useConfig();
  const push = usePush();
  const install = useInstall();
  const [guide, setGuide] = useState(false);

  const signOut = async () => {
    await disablePush().catch(() => undefined);
    await logout();
  };

  if (guide) {
    return <InstallGuide appName={app} onClose={onClose} />;
  }

  return (
    <Sheet label="Mon compte" onClose={onClose}>
      <div className={styles.identity}>
        <Avatar initials={user.avatarInitials} seed={user.id} size="lg" />
        <div>
          <p className={styles.name}>{user.nom}</p>
          <p className={styles.detail}>{[user.detail, etablissement?.nom].filter(Boolean).join(" · ")}</p>
        </div>
      </div>

      {extra.length > 0 && (
        <div className={`${styles.group} ${styles.spaced}`}>
          {extra.map((item) => (
            <Link key={item.id} to={item.to} className={styles.row} onClick={onClose}>
              <span className={styles.rowIcon} data-tone="mint">
                <Icon name={item.icon} size={18} />
              </span>
              <span className={styles.rowLabel}>{item.label}</span>
              <Icon name="chevronRight" size={18} />
            </Link>
          ))}
        </div>
      )}

      <div className={styles.group}>
        {push.state !== "unsupported" && (
          <button
            type="button"
            className={styles.row}
            onClick={() => (push.state === "on" ? push.disable() : push.enable())}
            disabled={push.state === "busy" || push.state === "denied"}
          >
            <span className={styles.rowIcon} data-tone="butter">
              <Icon name={push.state === "on" ? "bell" : "bellOff"} size={18} />
            </span>
            <span className={styles.rowLabel}>Notifications</span>
            <span className={styles.rowValue}>{PUSH_LABELS[push.state]}</span>
          </button>
        )}
        <Link to="/confidentialite" className={styles.row} onClick={onClose}>
          <span className={styles.rowIcon} data-tone="mint">
            <Icon name="lock" size={18} />
          </span>
          <span className={styles.rowLabel}>Confidentialité</span>
          <Icon name="chevronRight" size={18} />
        </Link>
        <div className={styles.row}>
          <span className={styles.rowIcon} data-tone="lilac">
            <Icon name="moon" size={18} />
          </span>
          <span className={styles.rowLabel}>Thème sombre</span>
          <ThemeToggle />
        </div>
        {(install.canPrompt || install.needsManual) && (
          <button
            type="button"
            className={styles.row}
            onClick={() => (install.ios ? setGuide(true) : install.prompt().then(onClose))}
          >
            <span className={styles.rowIcon} data-tone="sky">
              <Icon name="download" size={18} />
            </span>
            <span className={styles.rowLabel}>Installer l'appli</span>
            <Icon name="chevronRight" size={18} />
          </button>
        )}
      </div>

      {push.state === "on" && <AlertPreferences />}

      {push.state === "denied" && (
        <p className={styles.hint}>Les notifications sont bloquées : autorise-les dans les réglages du téléphone.</p>
      )}

      <button type="button" className={styles.logout} onClick={signOut}>
        <Icon name="logout" size={18} />
        Se déconnecter
      </button>
    </Sheet>
  );
}
