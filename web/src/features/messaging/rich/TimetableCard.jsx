import { useState } from "react";
import { dayLabel, lessonTimeRange, lessonTitle } from "../../../lib/lessons";
import { plural } from "../../../lib/format";
import { LessonBadges } from "./LessonCard";
import styles from "./rich.module.css";

const COLLAPSED_DAYS = 2;

export function TimetableCard({ days }) {
  const [expanded, setExpanded] = useState(false);
  const withLessons = days.filter((day) => day.cours.length > 0);
  const visible = expanded ? withLessons : withLessons.slice(0, COLLAPSED_DAYS);
  const lessonCount = withLessons.reduce((sum, day) => sum + day.cours.length, 0);

  return (
    <article className={styles.card}>
      <span className={styles.kicker}>Emploi du temps partagé</span>
      <h4 className={styles.lessonTitle}>
        {withLessons.length === 1
          ? dayLabel(withLessons[0].date)
          : `${dayLabel(withLessons[0].date, { day: "numeric", month: "short" })} → ${dayLabel(
              withLessons[withLessons.length - 1].date,
              { day: "numeric", month: "short" }
            )}`}
      </h4>
      <p className={styles.muted}>{plural(lessonCount, "cours", "cours")}</p>

      <div className={styles.days}>
        {visible.map((day) => (
          <section key={day.date} className={styles.day}>
            <h5 className={`${styles.dayTitle} ${styles.capitalize}`}>
              {dayLabel(day.date, { weekday: "long", day: "numeric" })}
            </h5>
            <ul className={styles.slots}>
              {day.cours.map((lesson) => (
                <li
                  key={`${lesson.debut}-${lesson.matiere}`}
                  className={[styles.slot, lesson.annule ? styles.canceled : ""].join(" ")}
                  style={{ "--lesson-color": lesson.couleur ?? "var(--accent)" }}
                >
                  <span className={styles.slotTime}>{lessonTimeRange(lesson)}</span>
                  <span className={styles.slotName}>
                    {lessonTitle(lesson)}
                    {lesson.salles.length > 0 && <span className={styles.muted}> · {lesson.salles.join(", ")}</span>}
                  </span>
                  <span className={styles.slotBadges}>
                    <LessonBadges lesson={lesson} />
                  </span>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>

      {withLessons.length > COLLAPSED_DAYS && (
        <button type="button" className={styles.link} onClick={() => setExpanded(!expanded)}>
          {expanded ? "Réduire" : `Voir les ${withLessons.length} jours`}
        </button>
      )}
    </article>
  );
}
