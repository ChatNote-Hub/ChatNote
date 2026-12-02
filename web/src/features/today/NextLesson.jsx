import { Icon } from "../../components/ui/Icon";
import { isoDay, relativeDay, timeLabel, untilLabel } from "./dates";
import styles from "./TodayPage.module.css";

function findNext(days, now) {
  for (const day of days) {
    const lesson = day.cours.find((slot) => slot.type === "cours" && !slot.annule && new Date(slot.fin) > now);
    if (lesson) {
      return lesson;
    }
  }
  return null;
}

function status(lesson, now) {
  const start = new Date(lesson.debut);
  if (start <= now) {
    return `En cours · jusqu'à ${timeLabel(lesson.fin)}`;
  }
  if (isoDay(start) === isoDay(now)) {
    return `Prochain cours · ${untilLabel(now, start)}`;
  }
  return `${relativeDay(lesson.debut, isoDay(now))} · ${timeLabel(lesson.debut)}`;
}

export function NextLesson({ days, now, loading }) {
  const lesson = findNext(days, now);
  if (!lesson) {
    return (
      <section className={styles.hero} data-empty="true">
        <span className={styles.heroStatus}>{loading ? "Chargement…" : "Rien de prévu"}</span>
        <p className={styles.heroSubject}>{loading ? "" : "Pas de cours cette semaine"}</p>
      </section>
    );
  }
  return (
    <section className={styles.hero} style={{ "--lesson-color": lesson.couleur ?? "var(--accent)" }}>
      <span className={styles.heroStatus}>{status(lesson, now)}</span>
      <p className={styles.heroSubject}>{lesson.matiere}</p>
      <div className={styles.heroMeta}>
        <span>
          <Icon name="clock" size={16} />
          {timeLabel(lesson.debut)} – {timeLabel(lesson.fin)}
        </span>
        {lesson.salles.length > 0 && (
          <span>
            <Icon name="pin" size={16} />
            {lesson.salles.join(", ")}
          </span>
        )}
        {lesson.professeurs.length > 0 && (
          <span>
            <Icon name="user" size={16} />
            {lesson.professeurs.join(", ")}
          </span>
        )}
      </div>
      {lesson.statut && <span className={styles.heroBadge}>{lesson.statut}</span>}
    </section>
  );
}
