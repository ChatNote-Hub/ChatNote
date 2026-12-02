import { Icon } from "../../components/ui/Icon";
import styles from "./LandingPage.module.css";

const POLL = [
  ["Au CDI", 18, 72],
  ["En visio", 5, 22],
  ["Pas dispo", 1, 6]
];

export function HeroCollage() {
  return (
    <div className={styles.collage} aria-hidden="true">
      <div className={`${styles.piece} ${styles.pieceChat}`}>
        <p className={styles.kicker}>Terminale G3</p>
        <p className={styles.bubble}>
          <b>Lucas</b>Quelqu'un a les photos du tableau de SES ?
        </p>
        <p className={styles.bubble}>
          <b>Inès</b>Je les envoie ce midi.
        </p>
        <p className={`${styles.bubble} ${styles.bubbleMine}`}>Merci ! Révision mercredi ?</p>
        <p className={styles.typing}>
          <i />
          <i />
          <i />
        </p>
      </div>
      <div className={`${styles.piece} ${styles.pieceCount}`}>
        <p className={styles.kicker}>Devoirs</p>
        <p className={styles.count}>
          3<small>à rendre cette semaine</small>
        </p>
      </div>
      <div className={`${styles.piece} ${styles.pieceDay}`}>
        <p className={styles.kicker}>Mercredi</p>
        <div className={styles.lesson}>
          <span className={styles.lessonTime}>08:00</span>
          <span>
            <b>Mathématiques</b>
            <small>B204 · M. Lefèvre</small>
          </span>
        </div>
        <div className={styles.lesson}>
          <span className={styles.lessonTime}>13:30</span>
          <span>
            <b>SES</b>
            <small>A112 · Mme Girard</small>
          </span>
        </div>
      </div>
      <div className={`${styles.piece} ${styles.piecePoll}`}>
        <p className={styles.kicker}>Sondage</p>
        <p className={styles.pollTitle}>On révise où ?</p>
        {POLL.map(([label, votes, share]) => (
          <p key={label} className={styles.option}>
            <i style={{ "--share": `${share}%` }} />
            <span>{label}</span>
            <span>{votes}</span>
          </p>
        ))}
      </div>
      <div className={styles.notification}>
        <span className={styles.notificationIcon}>
          <Icon name="star" size={16} />
        </span>
        <span>
          <b>Nouvelle note en Mathématiques</b>
          <small>17/20 · Contrôle sur les suites</small>
        </span>
      </div>
    </div>
  );
}
