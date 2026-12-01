import { usePush } from "../../context/PushContext";
import { Icon } from "../../components/ui/Icon";
import styles from "./AppLayout.module.css";

const LABELS = {
  on: "Activées",
  off: "Désactivées",
  denied: "Bloquées",
  busy: "…"
};

export function NotificationsToggle() {
  const { state, error, enable, disable } = usePush();

  if (state === "unsupported") {
    return null;
  }

  const toggle = () => (state === "on" ? disable() : enable());

  return (
    <button
      type="button"
      className={styles.navItem}
      onClick={toggle}
      disabled={state === "busy" || state === "denied"}
      title={error ?? (state === "denied" ? "Autorise les notifications dans les réglages du navigateur" : undefined)}
      aria-pressed={state === "on"}
    >
      <Icon name={state === "on" ? "bell" : "bellOff"} size={20} />
      <span className={styles.navLabel}>Notifications</span>
      <span className={[styles.pill, state === "on" ? styles.pillOn : ""].join(" ")}>{LABELS[state]}</span>
    </button>
  );
}
