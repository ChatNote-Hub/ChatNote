import styles from "./MessageBubble.module.css";

function formatTime(horodatage) {
  return new Date(horodatage).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function MessageBubble({ message }) {
  const isMine = message.auteur === "moi";

  return (
    <div className={[styles.row, isMine ? styles.rowMine : ""].join(" ")}>
      <div className={[styles.bubble, isMine ? styles.bubbleMine : ""].join(" ")}>
        {message.expediteur && <span className={styles.sender}>{message.expediteur}</span>}
        <p className={styles.content}>{message.contenu}</p>
        <span className={styles.time}>{formatTime(message.horodatage)}</span>
      </div>
    </div>
  );
}
