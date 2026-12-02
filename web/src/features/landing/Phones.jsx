import { Icon } from "../../components/ui/Icon";
import styles from "./LandingPage.module.css";

export function Phones() {
  return (
    <div className={styles.phones} aria-hidden="true">
      <div className={styles.phone}>
        <div className={styles.phoneHead}>
          <b>Messagerie</b>
          <small>Lycée Jean Moulin</small>
        </div>
        {[
          ["TG", "sky", "Terminale G3", "Inès : je les envoie", 4, true],
          ["MG", "peach", "Mme Girard", "DM pour lundi", 1, false],
          ["CD", "mint", "CDI", "Horaires de la semaine", 0, false],
          ["VS", "butter", "Vie scolaire", "Sortie du 12", 0, false]
        ].map(([initials, tone, name, preview, unread, active]) => (
          <div key={name} className={`${styles.row} ${active ? styles.rowActive : ""}`}>
            <span className={styles.av} data-tone={tone}>
              {initials}
            </span>
            <span className={styles.rowText}>
              <b>{name}</b>
              <small>{preview}</small>
            </span>
            {unread > 0 && <span className={styles.unread}>{unread}</span>}
          </div>
        ))}
      </div>
      <div className={styles.phone}>
        <div className={styles.phoneHead}>
          <b>Mme Girard</b>
          <small>Mathématiques</small>
        </div>
        <p className={styles.phoneBubble}>
          <b>Mme Girard</b>Le sujet du DM est dans les devoirs, à rendre lundi.
        </p>
        <p className={`${styles.phoneBubble} ${styles.bubbleMine}`}>Merci, on peut faire l'exercice 7 à deux ?</p>
        <p className={styles.phoneBubble}>
          <b>Mme Girard</b>Oui, rendez une seule copie.
        </p>
      </div>
      <div className={styles.phone}>
        <div className={styles.phoneHead}>
          <b>Cette semaine</b>
          <small>Devoirs PRONOTE</small>
        </div>
        {[
          ["DM de maths, ex. 4 à 7", "lun.", true],
          ["Fiche SES, chapitre 3", "ven.", false],
          ["Oral d'anglais", "ven.", false]
        ].map(([label, day, done]) => (
          <div key={label} className={styles.task}>
            <span className={`${styles.box} ${done ? styles.boxDone : ""}`}>
              {done && <Icon name="check" size={12} />}
            </span>
            <span className={styles.taskLabel}>{label}</span>
            <small>{day}</small>
          </div>
        ))}
        <div className={styles.slot}>
          <b>Mathématiques</b>
          <small>Mer. 08:00 · B204</small>
        </div>
      </div>
    </div>
  );
}
