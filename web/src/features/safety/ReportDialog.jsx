import { useState } from "react";
import { api } from "../../api/endpoints";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import styles from "./safety.module.css";

export const REASONS = [
  ["harcelement", "Harcèlement"],
  ["insultes", "Insultes ou menaces"],
  ["contenu_inapproprie", "Contenu choquant ou inapproprié"],
  ["spam", "Spam"],
  ["autre", "Autre chose"]
];

export function ReportDialog({ target, onClose }) {
  const [reason, setReason] = useState(null);
  const [details, setDetails] = useState("");
  const [pending, setPending] = useState(false);
  const [error, setError] = useState(null);
  const [sent, setSent] = useState(false);

  const submit = async () => {
    setPending(true);
    setError(null);
    try {
      await api.reports.create({
        cible: target.messageId ? "message" : "utilisateur",
        ...(target.messageId ? { messageId: target.messageId } : { utilisateurId: target.userId }),
        motif: reason,
        details: details.trim(),
        ...(target.chiffre ? { extrait: target.excerpt.slice(0, 500) } : {})
      });
      setSent(true);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setPending(false);
    }
  };

  if (sent) {
    return (
      <Modal
        title="Signalement envoyé"
        onClose={onClose}
        footer={
          <button className="btn btn-primary" type="button" onClick={onClose}>
            Fermer
          </button>
        }
      >
        <div className={styles.thanks}>
          <span className={styles.thanksIcon}>
            <Icon name="check" size={22} />
          </span>
          <p>
            Merci. L'administration de l'établissement va examiner ton signalement. La personne signalée n'est pas
            prévenue.
          </p>
          {target.canBlock && <p className={styles.hint}>Tu peux aussi la bloquer depuis la conversation.</p>}
        </div>
      </Modal>
    );
  }

  return (
    <Modal
      title={target.messageId ? "Signaler ce message" : `Signaler ${target.name}`}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" type="button" disabled={!reason || pending} onClick={submit}>
            {pending ? "Envoi…" : "Envoyer le signalement"}
          </button>
        </>
      }
    >
      <div className={styles.form}>
        {target.excerpt && <blockquote className={styles.excerpt}>{target.excerpt}</blockquote>}
        <p className={styles.label}>Que se passe-t-il ?</p>
        <div className={styles.reasons} role="radiogroup" aria-label="Motif">
          {REASONS.map(([id, label]) => (
            <button
              key={id}
              type="button"
              role="radio"
              aria-checked={reason === id}
              className={[styles.reason, reason === id ? styles.reasonActive : ""].join(" ")}
              onClick={() => setReason(id)}
            >
              {label}
            </button>
          ))}
        </div>
        <label className="field">
          <span className="field-label">Précisions (facultatif)</span>
          <textarea
            className={`input ${styles.textarea}`}
            value={details}
            maxLength={1000}
            onChange={(event) => setDetails(event.target.value)}
            placeholder="Ce qui s'est passé, depuis quand…"
          />
        </label>
        <p className={styles.hint}>
          Seule l'administration voit ton signalement. En cas de danger, parles-en aussi à un adulte de confiance ou
          appelle le 3018.
        </p>
        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  );
}
