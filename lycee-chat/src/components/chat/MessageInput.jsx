import { useState } from "react";
import styles from "./MessageInput.module.css";

export function MessageInput({ onSend }) {
  const [value, setValue] = useState("");

  const handleSubmit = (event) => {
    event.preventDefault();
    const trimmed = value.trim();
    if (!trimmed) {
      return;
    }
    onSend(trimmed);
    setValue("");
  };

  return (
    <form className={styles.bar} onSubmit={handleSubmit}>
      <input
        className={styles.input}
        type="text"
        value={value}
        onChange={(event) => setValue(event.target.value)}
        placeholder="Écrire un message…"
      />
      <button className={styles.send} type="submit" disabled={!value.trim()}>
        Envoyer
      </button>
    </form>
  );
}
