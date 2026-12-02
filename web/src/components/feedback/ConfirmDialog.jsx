import { useEffect, useRef } from "react";
import { Icon } from "../ui/Icon";
import styles from "./ConfirmDialog.module.css";

export function ConfirmDialog({
  title,
  message,
  confirmLabel = "Confirmer",
  cancelLabel = "Annuler",
  danger = false,
  icon,
  onAnswer
}) {
  const dialogRef = useRef(null);
  const cancelRef = useRef(null);
  const confirmRef = useRef(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    dialog?.showModal();
    (danger ? cancelRef : confirmRef).current?.focus();
    return () => dialog?.close();
  }, [danger]);

  return (
    <dialog
      ref={dialogRef}
      className={styles.dialog}
      aria-labelledby="confirm-title"
      aria-describedby={message ? "confirm-message" : undefined}
      onCancel={(event) => {
        event.preventDefault();
        onAnswer(false);
      }}
      onClick={(event) => {
        if (event.target === dialogRef.current) {
          onAnswer(false);
        }
      }}
    >
      <div className={styles.panel}>
        <span className={styles.icon} data-danger={danger}>
          <Icon name={icon ?? (danger ? "trash" : "alert")} size={22} />
        </span>
        <h2 id="confirm-title" className={styles.title}>
          {title}
        </h2>
        {message && (
          <p id="confirm-message" className={styles.message}>
            {message}
          </p>
        )}
        <div className={styles.actions}>
          <button ref={cancelRef} type="button" className="btn btn-ghost" onClick={() => onAnswer(false)}>
            {cancelLabel}
          </button>
          <button
            ref={confirmRef}
            type="button"
            className={`btn ${danger ? "btn-danger" : "btn-primary"}`}
            onClick={() => onAnswer(true)}
          >
            {confirmLabel}
          </button>
        </div>
      </div>
    </dialog>
  );
}
