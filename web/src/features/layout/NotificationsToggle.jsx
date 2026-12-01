import { useEffect, useState } from "react";
import { useConfig } from "../../context/ConfigContext";
import { Icon } from "../../components/ui/Icon";
import { currentSubscription, disablePush, enablePush, pushSupported } from "../../lib/push";
import styles from "./AppLayout.module.css";

const LABELS = {
  on: "Activées",
  off: "Désactivées",
  denied: "Bloquées",
  busy: "…"
};

export function NotificationsToggle() {
  const { push } = useConfig();
  const [state, setState] = useState("busy");
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!push || !pushSupported()) {
      return;
    }
    if (Notification.permission === "denied") {
      setState("denied");
      return;
    }
    currentSubscription()
      .then((subscription) => setState(subscription ? "on" : "off"))
      .catch(() => setState("off"));
  }, [push]);

  if (!push || !pushSupported()) {
    return null;
  }

  const toggle = async () => {
    setError(null);
    const previous = state;
    setState("busy");
    try {
      if (previous === "on") {
        await disablePush();
        setState("off");
      } else {
        await enablePush(push.clePublique);
        setState("on");
      }
    } catch (failure) {
      setError(failure.message);
      setState(Notification.permission === "denied" ? "denied" : previous);
    }
  };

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
