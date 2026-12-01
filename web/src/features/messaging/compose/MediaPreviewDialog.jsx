import { useEffect, useMemo, useState } from "react";
import { Icon } from "../../../components/ui/Icon";
import { Modal } from "../../../components/ui/Modal";
import { formatBytes } from "../../../lib/format";
import styles from "./compose.module.css";

export function MediaPreviewDialog({ file, kind, onClose, onSend }) {
  const [caption, setCaption] = useState("");
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState(null);
  const preview = useMemo(() => (kind === "image" ? URL.createObjectURL(file) : null), [file, kind]);

  useEffect(() => () => preview && URL.revokeObjectURL(preview), [preview]);

  const send = async (event) => {
    event.preventDefault();
    setError(null);
    setProgress(0);
    try {
      await onSend(caption.trim(), setProgress);
      onClose();
    } catch (failure) {
      setError(failure.message);
      setProgress(null);
    }
  };

  const sending = progress !== null;

  return (
    <Modal
      title={kind === "image" ? "Envoyer une photo" : "Envoyer un fichier"}
      onClose={sending ? () => undefined : onClose}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onClose} disabled={sending}>
            Annuler
          </button>
          <button className="btn btn-primary" type="submit" form="media-form" disabled={sending}>
            {sending ? `Envoi… ${Math.round(progress * 100)} %` : "Envoyer"}
          </button>
        </>
      }
    >
      <form id="media-form" className={styles.form} onSubmit={send}>
        {preview ? (
          <img className={styles.mediaPreview} src={preview} alt="" />
        ) : (
          <div className={styles.filePreview}>
            <Icon name="file" size={28} />
            <span className={styles.filePreviewText}>
              <strong>{file.name}</strong>
              <small>{formatBytes(file.size)}</small>
            </span>
          </div>
        )}
        {kind === "image" && (
          <p className={styles.notice}>
            <Icon name="lock" size={14} />
            La position GPS et les autres informations cachées de la photo sont supprimées.
          </p>
        )}
        <label className="field">
          <span className="field-label">Légende (facultatif)</span>
          <input
            className="input"
            value={caption}
            maxLength={4000}
            onChange={(event) => setCaption(event.target.value)}
            disabled={sending}
          />
        </label>
        {sending && (
          <div className={styles.progress} role="progressbar" aria-valuenow={Math.round(progress * 100)}>
            <span style={{ width: `${Math.round(progress * 100)}%` }} />
          </div>
        )}
        {error && <p className={styles.error}>{error}</p>}
      </form>
    </Modal>
  );
}
