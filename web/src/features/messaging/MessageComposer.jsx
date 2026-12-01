import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { useConfig } from "../../context/ConfigContext";
import { PollDialog } from "./compose/PollDialog";
import { TimetablePickerDialog } from "./compose/TimetablePickerDialog";
import { VoiceRecorder } from "./compose/VoiceRecorder";
import styles from "./MessageComposer.module.css";

const MAX_LENGTH = 4000;
const WARN_AT = 3600;

const ATTACHMENTS = [
  { id: "image", label: "Photo", icon: "image" },
  { id: "fichier", label: "Fichier", icon: "file" },
  { id: "vocal", label: "Message vocal", icon: "mic" },
  { id: "sondage", label: "Sondage", icon: "poll" },
  { id: "emploi_du_temps", label: "Emploi du temps", icon: "calendar" }
];

const FILE_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.md,.zip";
const CAN_RECORD = typeof window !== "undefined" && "MediaRecorder" in window && Boolean(navigator.mediaDevices?.getUserMedia);

export function MessageComposer({ onSend, onSendMedia, onPickMedia, disabled }) {
  const { medias } = useConfig();
  const [recording, setRecording] = useState(false);
  const imageInput = useRef(null);
  const fileInput = useRef(null);
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [dialog, setDialog] = useState(null);
  const textarea = useRef(null);

  const fitHeight = () => {
    const element = textarea.current;
    if (element) {
      element.style.height = "auto";
      element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
    }
  };

  useLayoutEffect(fitHeight, [value, recording]);

  useEffect(() => {
    const element = textarea.current;
    if (!element || !("ResizeObserver" in window)) {
      return undefined;
    }
    let width = -1;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth !== width) {
        width = element.clientWidth;
        fitHeight();
      }
    });
    observer.observe(element);
    document.fonts?.ready.then(fitHeight);
    return () => observer.disconnect();
  }, [recording]);

  const canSend = !disabled && !sending && value.trim().length > 0 && value.length <= MAX_LENGTH;

  const submit = async (event) => {
    event?.preventDefault();
    if (!canSend) {
      return;
    }
    setSending(true);
    setError(null);
    try {
      await onSend({ type: "texte", contenu: value.trim() });
      setValue("");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSending(false);
      textarea.current?.focus();
    }
  };

  const choose = (id) => {
    setMenuOpen(false);
    if (id === "image") {
      imageInput.current?.click();
    } else if (id === "fichier") {
      fileInput.current?.click();
    } else if (id === "vocal") {
      setRecording(true);
    } else {
      setDialog(id);
    }
  };

  const picked = (kind) => (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      onPickMedia(file, kind);
    }
  };

  const sendVoice = async (file, durationMs) => {
    await onSendMedia({ file, type: "vocal", dureeMs: durationMs });
    setRecording(false);
  };

  const sendRich = async (body) => {
    await onSend(body);
    setDialog(null);
  };

  return (
    <>
    <form className={styles.composer} onSubmit={submit}>
      {error && <p className={styles.error}>{error}</p>}
      <div className={styles.bar}>
        <div
          className={styles.attach}
          onBlur={(event) => {
            if (!event.currentTarget.contains(event.relatedTarget)) {
              setMenuOpen(false);
            }
          }}
        >
          <button
            type="button"
            className={`btn btn-ghost btn-icon ${styles.attachButton}`}
            onClick={() => setMenuOpen(!menuOpen)}
            disabled={disabled}
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            title="Ajouter"
          >
            <Icon name="plus" />
            <span className="visually-hidden">Ajouter un sondage ou un emploi du temps</span>
          </button>
          {menuOpen && (
            <div className={styles.menu} role="menu">
              {ATTACHMENTS.filter((item) => item.id !== "vocal" || CAN_RECORD).map((item) => (
                <button
                  key={item.id}
                  type="button"
                  role="menuitem"
                  className={styles.menuItem}
                  onClick={() => choose(item.id)}
                >
                  <Icon name={item.icon} size={16} />
                  {item.label}
                </button>
              ))}
            </div>
          )}
        </div>
        <input ref={imageInput} type="file" accept="image/jpeg,image/png,image/webp,image/gif" hidden onChange={picked("image")} />
        <input ref={fileInput} type="file" accept={FILE_ACCEPT} hidden onChange={picked("fichier")} />
        {recording ? (
          <VoiceRecorder maxSeconds={medias.maxVocalSecondes} onCancel={() => setRecording(false)} onSend={sendVoice} />
        ) : (
        <>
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
        </>
        )}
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
    {dialog === "sondage" && <PollDialog onClose={() => setDialog(null)} onSubmit={sendRich} />}
    {dialog === "emploi_du_temps" && <TimetablePickerDialog onClose={() => setDialog(null)} onSubmit={sendRich} />}
    </>
  );
}
