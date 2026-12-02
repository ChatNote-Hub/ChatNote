import { useEffect, useRef, useState } from "react";
import { api } from "../../api/endpoints";
import { Icon } from "../../components/ui/Icon";
import styles from "./MuteMenu.module.css";

const OPTIONS = [
  { id: "1h", label: "Pendant 1 heure" },
  { id: "8h", label: "Pendant 8 heures" },
  { id: "24h", label: "Jusqu'à demain" },
  { id: "semaine", label: "Pendant une semaine" },
  { id: "toujours", label: "Jusqu'à ce que je les réactive" }
];

function muteLabel(sourdine) {
  if (!sourdine) {
    return null;
  }
  if (sourdine === "toujours") {
    return "Notifications coupées";
  }
  const until = new Date(sourdine);
  const sameDay = until.toDateString() === new Date().toDateString();
  return `Coupées jusqu'à ${until.toLocaleString("fr-FR", sameDay ? { hour: "2-digit", minute: "2-digit" } : { weekday: "short", hour: "2-digit", minute: "2-digit" })}`;
}

export function MuteMenu({ conversation, onChanged }) {
  const [open, setOpen] = useState(false);
  const [error, setError] = useState(null);
  const root = useRef(null);
  const muted = Boolean(conversation.sourdine);

  useEffect(() => {
    if (!open) {
      return undefined;
    }
    const close = (event) => {
      if (!root.current?.contains(event.target)) {
        setOpen(false);
      }
    };
    const escape = (event) => event.key === "Escape" && setOpen(false);
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  const choose = async (duree) => {
    setOpen(false);
    setError(null);
    try {
      await api.conversations.mute(conversation.id, duree);
      onChanged();
    } catch (failure) {
      setError(failure.message);
    }
  };

  return (
    <div className={styles.root} ref={root}>
      <button
        type="button"
        className={[styles.trigger, muted ? styles.triggerMuted : ""].join(" ")}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        title={muteLabel(conversation.sourdine) ?? "Couper les notifications"}
      >
        <Icon name={muted ? "bellOff" : "bell"} size={19} />
        <span className="visually-hidden">Notifications de la conversation</span>
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <p className={styles.heading}>{muteLabel(conversation.sourdine) ?? "Couper les notifications"}</p>
          {muted && (
            <button type="button" role="menuitem" className={styles.item} onClick={() => choose(null)}>
              <Icon name="bell" size={16} />
              Réactiver les notifications
            </button>
          )}
          {OPTIONS.map((option) => (
            <button
              key={option.id}
              type="button"
              role="menuitem"
              className={styles.item}
              onClick={() => choose(option.id)}
            >
              <Icon name="bellOff" size={16} />
              {option.label}
            </button>
          ))}
          <p className={styles.note}>Tu restes notifié·e quand on te mentionne.</p>
        </div>
      )}
      {error && (
        <span className="visually-hidden" role="alert">
          {error}
        </span>
      )}
    </div>
  );
}
