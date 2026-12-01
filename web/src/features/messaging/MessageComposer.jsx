import { useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import styles from "./MessageComposer.module.css";

const MAX_LENGTH = 4000;
const WARN_AT = 3600;

export function MessageComposer({ onSend, disabled }) {
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const textarea = useRef(null);

  useLayoutEffect(() => {
    const element = textarea.current;
    if (element) {
      element.style.height = "auto";
      element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
    }
  }, [value]);

  const canSend = !disabled && !sending && value.trim().length > 0 && value.length <= MAX_LENGTH;

  const submit = async (event) => {
    event?.preventDefault();
    if (!canSend) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onSend(value.trim());
      setValue("");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSending(false);
      textarea.current?.focus();
    }
  };

  return (
    <form className={styles.composer} onSubmit={submit}>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.bar}>
        <label className="visually-hidden" htmlFor="composer">
          Votre message
        </label>
        <textarea
          id="composer"
          ref={textarea}
          className={styles.input}
          rows={1}
          value={value}
          maxLength={MAX_LENGTH}
          disabled={disabled}
          placeholder="Écrire un message…"
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
              submit(event);
            }
          }}
        />
        <button className={`btn btn-primary ${styles.send}`} type="submit" disabled={!canSend}>
          <Icon name="send" />
          <span className={styles.sendLabel}>Envoyer</span>
        </button>
      </div>
      <div className={styles.hint}>
        <span>Entrée pour envoyer · Maj + Entrée pour aller à la ligne</span>
        {value.length >= WARN_AT && (
          <span className={styles.counter}>
            {value.length} / {MAX_LENGTH}
          </span>
        )}
      </div>
    </form>
  );
}
