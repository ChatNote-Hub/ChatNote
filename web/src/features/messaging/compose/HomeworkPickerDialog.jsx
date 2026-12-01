import { useState } from "react";
import { api } from "../../../api/endpoints";
import { useResource } from "../../../hooks/useResource";
import { EmptyState } from "../../../components/ui/EmptyState";
import { Icon } from "../../../components/ui/Icon";
import { Modal } from "../../../components/ui/Modal";
import { Spinner } from "../../../components/ui/Spinner";
import { toIsoDate } from "../../../lib/format";
import { dueLabel, groupByDue, toHomeworkSnapshot } from "../../../lib/homework";
import styles from "./compose.module.css";

export function HomeworkPickerDialog({ onClose, onSubmit }) {
  const [comment, setComment] = useState("");
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const homework = useResource(() => api.homework.list(toIsoDate(new Date()), 14), []);
  const groups = groupByDue(homework.data?.devoirs ?? []);

  const share = async (item) => {
    setSending(true);
    setError(null);
    try {
      await onSubmit({ type: "devoir", contenu: comment.trim(), devoir: toHomeworkSnapshot(item) });
    } catch (failure) {
      setError(failure.message);
      setSending(false);
    }
  };

  return (
    <Modal title="Partager un devoir" onClose={onClose}>
      <div className={styles.form}>
        <label className="field">
          <span className="field-label">Message (facultatif)</span>
          <input
            className="input"
            value={comment}
            maxLength={4000}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Quelqu'un a compris l'exercice 3 ?"
          />
        </label>
        {homework.loading && !homework.data && <Spinner label="Chargement des devoirs" />}
        {homework.error && <p className={styles.error}>{homework.error.message}</p>}
        {homework.data && groups.length === 0 && <EmptyState icon="book" title="Aucun devoir à venir" />}
        <div className={styles.pickerDays}>
          {groups.map((group) => (
            <section key={group.date}>
              <h3 className={styles.pickerDayTitle}>{dueLabel(group.date)}</h3>
              <ul className={styles.pickerLessons}>
                {group.items.map((item) => (
                  <li key={item.id}>
                    <button
                      type="button"
                      className={styles.pickerLesson}
                      style={{ "--lesson-color": item.couleur ?? "var(--accent)" }}
                      disabled={sending}
                      onClick={() => share(item)}
                    >
                      <span className={styles.pickerName}>
                        {item.matiere ?? "Devoir"}
                        <small className={styles.pickerSnippet}>{item.description}</small>
                      </span>
                      <Icon name="share" size={14} />
                    </button>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  );
}
