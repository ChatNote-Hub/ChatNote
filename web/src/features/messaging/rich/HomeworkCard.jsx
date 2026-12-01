import { Icon } from "../../../components/ui/Icon";
import { difficultyLabel, dueLabel, durationLabel, shortDate } from "../../../lib/homework";
import styles from "./rich.module.css";

export function HomeworkMeta({ homework }) {
  const difficulty = difficultyLabel(homework.difficulte);
  const duration = durationLabel(homework.dureeMinutes);
  if (!difficulty && !duration && !homework.donneLe) {
    return null;
  }
  return (
    <div className={styles.badges}>
      {homework.donneLe && <span className={styles.badge}>Donné le {shortDate(homework.donneLe)}</span>}
      {difficulty && <span className={styles.badge}>{difficulty}</span>}
      {duration && (
        <span className={styles.badge}>
          <Icon name="clock" size={11} /> {duration}
        </span>
      )}
    </div>
  );
}

export function HomeworkCard({ homework }) {
  return (
    <article
      className={[styles.card, styles.lesson].join(" ")}
      style={{ "--lesson-color": homework.couleur ?? "var(--accent)" }}
    >
      <span className={styles.kicker}>
        <Icon name="book" size={13} />
        Devoir partagé
      </span>
      <h4 className={styles.lessonTitle}>{homework.matiere ?? "Devoir"}</h4>
      <p className={`${styles.lessonWhen} ${styles.capitalize}`}>{dueLabel(homework.pourLe)}</p>
      {homework.description && <p className={styles.homeworkText}>{homework.description}</p>}
      <HomeworkMeta homework={homework} />
    </article>
  );
}
