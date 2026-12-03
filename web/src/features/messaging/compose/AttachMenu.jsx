import { useState } from "react";
import { Icon } from "../../../components/ui/Icon";
import styles from "../MessageComposer.module.css";

const CAN_RECORD =
  typeof window !== "undefined" && "MediaRecorder" in window && Boolean(navigator.mediaDevices?.getUserMedia);

const ITEMS = [
  { id: "image", label: "Photo", icon: "image" },
  { id: "fichier", label: "Fichier", icon: "file" },
  { id: "vocal", label: "Message vocal", icon: "mic", hidden: !CAN_RECORD },
  { id: "sondage", label: "Sondage", icon: "poll" },
  { id: "emploi_du_temps", label: "Emploi du temps", icon: "calendar" },
  { id: "devoir", label: "Devoir", icon: "book" }
];

export function AttachMenu({ disabled, onChoose, hidden = [] }) {
  const [open, setOpen] = useState(false);

  return (
    <div
      className={styles.attach}
      onBlur={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) {
          setOpen(false);
        }
      }}
      onKeyDown={(event) => event.key === "Escape" && setOpen(false)}
    >
      <button
        type="button"
        className={`btn btn-ghost btn-icon ${styles.attachButton}`}
        onClick={() => setOpen(!open)}
        disabled={disabled}
        aria-haspopup="menu"
        aria-expanded={open}
        title="Ajouter"
      >
        <Icon name="plus" />
        <span className="visually-hidden">
          Ajouter une photo, un fichier, un vocal, un sondage, un emploi du temps ou un devoir
        </span>
      </button>
      {open && (
        <div className={styles.menu} role="menu">
          {ITEMS.filter((item) => !item.hidden && !hidden.includes(item.id)).map((item) => (
            <button
              key={item.id}
              type="button"
              role="menuitem"
              className={styles.menuItem}
              onClick={() => {
                setOpen(false);
                onChoose(item.id);
              }}
            >
              <Icon name={item.icon} size={16} />
              {item.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
