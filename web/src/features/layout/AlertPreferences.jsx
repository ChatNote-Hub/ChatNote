import { useEffect, useState } from "react";
import { api } from "../../api/endpoints";
import { useToast } from "../../components/feedback/ToastContext";
import { Icon } from "../../components/ui/Icon";
import { Switch } from "../../components/ui/Switch";
import styles from "./AccountSheet.module.css";

const ALERTS = [
  { key: "notes", label: "Nouvelles notes", icon: "star", tone: "butter" },
  { key: "devoirs", label: "Nouveaux devoirs", icon: "book", tone: "mint" },
  {
    key: "cours",
    label: "Cours annulés ou modifiés",
    icon: "calendar",
    tone: "sky"
  },
  {
    key: "vie_scolaire",
    label: "Absences, retards, sanctions",
    icon: "shield",
    tone: "peach"
  },
  {
    key: "rappel",
    label: "Rappel des devoirs à 18 h",
    icon: "clock",
    tone: "lilac"
  }
];

export function AlertPreferences() {
  const [prefs, setPrefs] = useState(null);
  const toast = useToast();

  useEffect(() => {
    let active = true;
    api.notifications
      .preferences()
      .then((view) => active && view.pronote && setPrefs(view.preferences))
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, []);

  if (!prefs) {
    return null;
  }

  const change = (key, value) => {
    const previous = prefs;
    setPrefs({ ...prefs, [key]: value });
    api.notifications
      .savePreferences({ [key]: value })
      .then((view) => setPrefs(view.preferences))
      .catch((failure) => {
        setPrefs(previous);
        toast.error("Préférence non enregistrée", { body: failure.message });
      });
  };

  return (
    <>
      <p className={styles.groupTitle}>Alertes PRONOTE</p>
      <div className={styles.group}>
        {ALERTS.map((alert) => (
          <div key={alert.key} className={styles.row}>
            <span className={styles.rowIcon} data-tone={alert.tone}>
              <Icon name={alert.icon} size={18} />
            </span>
            <span className={styles.rowLabel}>{alert.label}</span>
            <Switch checked={prefs[alert.key]} onChange={(value) => change(alert.key, value)} label={alert.label} />
          </div>
        ))}
      </div>
    </>
  );
}
