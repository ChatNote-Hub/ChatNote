import styles from "./Spinner.module.css";

export function Spinner({ label = "Chargement", fullscreen = false }) {
  return (
    <div className={fullscreen ? styles.fullscreen : styles.inline} role="status">
      <span className={styles.ring} aria-hidden="true" />
      <span className={styles.label}>{label}</span>
    </div>
  );
}
