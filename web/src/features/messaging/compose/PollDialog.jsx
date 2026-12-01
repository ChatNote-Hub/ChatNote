import { useState } from "react";
import { Icon } from "../../../components/ui/Icon";
import { Modal } from "../../../components/ui/Modal";
import styles from "./compose.module.css";

const MAX_OPTIONS = 10;

function validate(question, options, deadline) {
  const filled = options.map((option) => option.trim()).filter(Boolean);
  if (!question.trim()) {
    return "Écris la question du sondage.";
  }
  if (filled.length < 2) {
    return "Ajoute au moins deux réponses.";
  }
  if (new Set(filled.map((option) => option.toLowerCase())).size !== filled.length) {
    return "Les réponses doivent être différentes.";
  }
  if (deadline && new Date(deadline) <= new Date()) {
    return "La date de clôture doit être dans le futur.";
  }
  return null;
}

export function PollDialog({ onClose, onSubmit }) {
  const [question, setQuestion] = useState("");
  const [options, setOptions] = useState(["", ""]);
  const [anonyme, setAnonyme] = useState(false);
  const [multiple, setMultiple] = useState(false);
  const [deadline, setDeadline] = useState("");
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);

  const updateOption = (index, value) =>
    setOptions((current) => current.map((option, position) => (position === index ? value : option)));

  const submit = async (event) => {
    event.preventDefault();
    const problem = validate(question, options, deadline);
    if (problem) {
      setError(problem);
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onSubmit({
        type: "sondage",
        sondage: {
          question: question.trim(),
          options: options.map((option) => option.trim()).filter(Boolean),
          anonyme,
          multiple,
          clotureA: deadline ? new Date(deadline).toISOString() : null
        }
      });
    } catch (failure) {
      setError(failure.message);
      setSending(false);
    }
  };

  return (
    <Modal
      title="Nouveau sondage"
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Annuler
          </button>
          <button className="btn btn-primary" type="submit" form="poll-form" disabled={sending}>
            {sending ? "Envoi…" : "Publier le sondage"}
          </button>
        </>
      }
    >
      <form id="poll-form" className={styles.form} onSubmit={submit}>
        {error && <p className={styles.error}>{error}</p>}
        <label className="field">
          <span className="field-label">Question</span>
          <input
            className="input"
            value={question}
            maxLength={300}
            onChange={(event) => setQuestion(event.target.value)}
            placeholder="On révise quand ?"
            autoFocus
          />
        </label>

        <div className="field">
          <span className="field-label">Réponses</span>
          <ol className={styles.optionList}>
            {options.map((option, index) => (
              <li key={index} className={styles.optionRow}>
                <input
                  className="input"
                  value={option}
                  maxLength={120}
                  onChange={(event) => updateOption(index, event.target.value)}
                  placeholder={`Réponse ${index + 1}`}
                />
                {options.length > 2 && (
                  <button
                    type="button"
                    className="btn btn-ghost btn-icon"
                    onClick={() => setOptions(options.filter((_, position) => position !== index))}
                    aria-label={`Supprimer la réponse ${index + 1}`}
                  >
                    <Icon name="close" size={16} />
                  </button>
                )}
              </li>
            ))}
          </ol>
          {options.length < MAX_OPTIONS && (
            <button type="button" className={styles.textButton} onClick={() => setOptions([...options, ""])}>
              <Icon name="plus" size={16} />
              Ajouter une réponse
            </button>
          )}
        </div>

        <fieldset className={styles.toggles}>
          <legend className="visually-hidden">Options</legend>
          <label className={styles.toggle}>
            <input type="checkbox" checked={anonyme} onChange={(event) => setAnonyme(event.target.checked)} />
            <span>
              <strong>Vote anonyme</strong>
              <small>Personne ne voit qui a voté quoi, seulement les totaux.</small>
            </span>
          </label>
          <label className={styles.toggle}>
            <input type="checkbox" checked={multiple} onChange={(event) => setMultiple(event.target.checked)} />
            <span>
              <strong>Plusieurs réponses</strong>
              <small>Chacun peut cocher plusieurs réponses.</small>
            </span>
          </label>
        </fieldset>

        <label className="field">
          <span className="field-label">Clôture automatique (facultatif)</span>
          <input
            className="input"
            type="datetime-local"
            value={deadline}
            onChange={(event) => setDeadline(event.target.value)}
          />
        </label>
      </form>
    </Modal>
  );
}
