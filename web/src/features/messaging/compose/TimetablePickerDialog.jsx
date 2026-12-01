import { useState } from "react";
import { api } from "../../../api/endpoints";
import { useResource } from "../../../hooks/useResource";
import { EmptyState } from "../../../components/ui/EmptyState";
import { Icon } from "../../../components/ui/Icon";
import { Modal } from "../../../components/ui/Modal";
import { Spinner } from "../../../components/ui/Spinner";
import { addDays, mondayOf, toIsoDate } from "../../../lib/format";
import { dayLabel, lessonTimeRange, lessonTitle, toDaysSnapshot, toLessonSnapshot } from "../../../lib/lessons";
import styles from "./compose.module.css";

const DAYS = 6;

export function TimetablePickerDialog({ onClose, onSubmit }) {
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const [comment, setComment] = useState("");
  const [error, setError] = useState(null);
  const [sending, setSending] = useState(false);
  const start = toIsoDate(monday);
  const timetable = useResource(() => api.timetable(start, DAYS), [start]);
  const days = (timetable.data?.jours ?? []).filter((day) => day.cours.length > 0);

  const share = async (body) => {
    setSending(true);
    setError(null);
    try {
      await onSubmit({ ...body, contenu: comment.trim() });
    } catch (failure) {
      setError(failure.message);
      setSending(false);
    }
  };

  return (
    <Modal title="Partager l'emploi du temps" onClose={onClose}>
      <div className={styles.form}>
        <div className={styles.weekNav}>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setMonday(addDays(monday, -7))}
            aria-label="Semaine précédente"
          >
            <Icon name="chevronLeft" />
          </button>
          <span className={styles.weekLabel}>Semaine du {dayLabel(start, { day: "numeric", month: "long" })}</span>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            onClick={() => setMonday(addDays(monday, 7))}
            aria-label="Semaine suivante"
          >
            <Icon name="chevronRight" />
          </button>
        </div>

        {timetable.loading && !timetable.data && <Spinner label="Chargement de l'emploi du temps" />}
        {timetable.error && <p className={styles.error}>{timetable.error.message}</p>}
        {timetable.data && days.length === 0 && (
          <EmptyState icon="calendar" title="Aucun cours cette semaine" />
        )}

        {days.length > 0 && (
          <>
            <button
              type="button"
              className="btn btn-primary"
              disabled={sending}
              onClick={() => share({ type: "emploi_du_temps", jours: toDaysSnapshot(timetable.data.jours) })}
            >
              <Icon name="share" size={16} />
              Partager toute la semaine
            </button>

            <div className={styles.pickerDays}>
              {days.map((day) => (
                <section key={day.date} className={styles.pickerDay}>
                  <header className={styles.pickerDayHeader}>
                    <h3 className={styles.pickerDayTitle}>{dayLabel(day.date)}</h3>
                    <button
                      type="button"
                      className={styles.textButton}
                      disabled={sending}
                      onClick={() => share({ type: "emploi_du_temps", jours: toDaysSnapshot([day]) })}
                    >
                      Partager la journée
                    </button>
                  </header>
                  <ul className={styles.pickerLessons}>
                    {day.cours.map((lesson) => (
                      <li key={`${lesson.debut}-${lesson.matiere}`}>
                        <button
                          type="button"
                          className={styles.pickerLesson}
                          style={{ "--lesson-color": lesson.couleur ?? "var(--accent)" }}
                          disabled={sending}
                          onClick={() => share({ type: "cours", cours: toLessonSnapshot(lesson) })}
                        >
                          <span className={styles.pickerTime}>{lessonTimeRange(lesson)}</span>
                          <span className={styles.pickerName}>
                            {lessonTitle(lesson)}
                            {lesson.annule && <em> · annulé</em>}
                          </span>
                          <Icon name="share" size={14} />
                        </button>
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          </>
        )}

        <label className="field">
          <span className="field-label">Message (facultatif)</span>
          <input
            className="input"
            value={comment}
            maxLength={4000}
            onChange={(event) => setComment(event.target.value)}
            placeholder="Contrôle de maths mardi !"
          />
        </label>
        {error && <p className={styles.error}>{error}</p>}
      </div>
    </Modal>
  );
}
