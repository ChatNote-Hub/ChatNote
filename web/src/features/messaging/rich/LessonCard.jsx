import { lessonDayLabel, lessonTimeRange, lessonTitle } from "../../../lib/lessons";
import styles from "./rich.module.css";

export function LessonBadges({ lesson }) {
  return (
    <>
      {lesson.annule && <span className={`${styles.badge} ${styles.badgeDanger}`}>{lesson.statut ?? "Annulé"}</span>}
      {!lesson.annule && lesson.statut && <span className={styles.badge}>{lesson.statut}</span>}
      {lesson.evaluation && <span className={`${styles.badge} ${styles.badgeAccent}`}>Évaluation</span>}
    </>
  );
}

export function LessonCard({ lesson }) {
  const details = [lesson.salles.join(", "), lesson.professeurs.join(", ")].filter(Boolean).join(" · ");
  return (
    <article
      className={[styles.card, styles.lesson, lesson.annule ? styles.canceled : ""].join(" ")}
      style={{ "--lesson-color": lesson.couleur ?? "var(--accent)" }}
    >
      <span className={styles.kicker}>Cours partagé</span>
      <h4 className={styles.lessonTitle}>{lessonTitle(lesson)}</h4>
      <p className={styles.lessonWhen}>
        <span className={styles.capitalize}>{lessonDayLabel(lesson)}</span> · {lessonTimeRange(lesson)}
      </p>
      {details && <p className={styles.muted}>{details}</p>}
      <div className={styles.badges}>
        <LessonBadges lesson={lesson} />
      </div>
    </article>
  );
}
