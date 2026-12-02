import { useEffect, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import styles from "../messaging/MuteMenu.module.css";

export function ConversationMenu({ person, blocked, onBlock, onUnblock, onReport }) {
  const [open, setOpen] = useState(false);
  const root = useRef(null);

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

  const run = (action) => () => {
    setOpen(false);
    action();
  };

  return (
    <div className={styles.root} ref={root} style={{ marginLeft: 0 }}>
      <button
        type="button"
        className={styles.trigger}
        onClick={() => setOpen((value) => !value)}
        aria-expanded={open}
        aria-haspopup="menu"
        title="Plus d'options"
      >
        <Icon name="more" size={20} strokeWidth={3} />
        <span className="visually-hidden">Plus d'options</span>
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          <p className={styles.heading}>{person.nom}</p>
          <button type="button" role="menuitem" className={styles.item} onClick={run(onReport)}>
            <Icon name="flag" size={16} />
            Signaler
          </button>
          {blocked ? (
            <button type="button" role="menuitem" className={styles.item} onClick={run(onUnblock)}>
              <Icon name="lock" size={16} />
              Débloquer
            </button>
          ) : (
            <button type="button" role="menuitem" className={styles.item} onClick={run(onBlock)}>
              <Icon name="lock" size={16} />
              Bloquer
            </button>
          )}
          <p className={styles.note}>
            Bloquer empêche cette personne de t'écrire en privé et masque ses messages dans les groupes.
          </p>
        </div>
      )}
    </div>
  );
}
