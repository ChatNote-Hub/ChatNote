import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { useConfig } from "../../context/ConfigContext";
import { AttachMenu } from "./compose/AttachMenu";
import { HomeworkPickerDialog } from "./compose/HomeworkPickerDialog";
import { MentionMenu } from "./compose/MentionMenu";
import { PollDialog } from "./compose/PollDialog";
import { TimetablePickerDialog } from "./compose/TimetablePickerDialog";
import { VoiceRecorder } from "./compose/VoiceRecorder";
import { EVERYONE, collectMentions, findTrigger, insertMention, suggestions } from "./compose/mentions";
import styles from "./MessageComposer.module.css";

const MAX_LENGTH = 4000;
const WARN_AT = 3600;
const MAX_HEIGHT = 160;
const IMAGE_ACCEPT = "image/jpeg,image/png,image/webp,image/gif";
const FILE_ACCEPT = ".pdf,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.odt,.ods,.odp,.txt,.csv,.md,.zip";

function useAutoHeight(textarea, deps) {
  const fit = () => {
    const element = textarea.current;
    if (element) {
      element.style.height = "auto";
      element.style.height = `${Math.min(element.scrollHeight, MAX_HEIGHT)}px`;
    }
  };

  useLayoutEffect(fit, deps);

  useEffect(() => {
    const element = textarea.current;
    if (!element || !("ResizeObserver" in window)) {
      return undefined;
    }
    let width = -1;
    const observer = new ResizeObserver(() => {
      if (element.clientWidth !== width) {
        width = element.clientWidth;
        fit();
      }
    });
    observer.observe(element);
    document.fonts?.ready.then(fit);
    return () => observer.disconnect();
  }, [deps[deps.length - 1]]);
}

export function MessageComposer({ members = [], isGroup = false, onSend, onSendMedia, onPickMedia, onTyping, disabled }) {
  const { medias } = useConfig();
  const [value, setValue] = useState("");
  const [sending, setSending] = useState(false);
  const [error, setError] = useState(null);
  const [dialog, setDialog] = useState(null);
  const [recording, setRecording] = useState(false);
  const [trigger, setTrigger] = useState(null);
  const [active, setActive] = useState(0);
  const [picked, setPicked] = useState([]);
  const textarea = useRef(null);
  const imageInput = useRef(null);
  const fileInput = useRef(null);

  useAutoHeight(textarea, [value, recording]);

  const candidates = useMemo(() => (isGroup ? [EVERYONE, ...members] : members), [isGroup, members]);
  const options = trigger ? suggestions(candidates, trigger.query) : [];
  const canSend = !disabled && !sending && value.trim().length > 0 && value.length <= MAX_LENGTH;

  const updateTrigger = (text, caret) => {
    const found = findTrigger(text, caret);
    setTrigger(found);
    if (!found || found.query !== trigger?.query) {
      setActive(0);
    }
  };

  const pick = (person) => {
    if (!trigger) {
      return;
    }
    const next = insertMention(value, trigger, person);
    setValue(next.text);
    setPicked((current) => [...current, person]);
    setTrigger(null);
    window.requestAnimationFrame(() => {
      textarea.current?.focus();
      textarea.current?.setSelectionRange(next.caret, next.caret);
    });
  };

  const submit = async (event) => {
    event?.preventDefault();
    if (!canSend) {
      return;
    }
    const text = value.trim();
    const { mentions, mentionTous } = collectMentions(text, picked);
    setSending(true);
    setError(null);
    try {
      await onSend({ type: "texte", contenu: text, mentions, mentionTous: isGroup && mentionTous });
      setValue("");
      setPicked([]);
      setTrigger(null);
    } catch (failure) {
      setError(failure.message);
    } finally {
      setSending(false);
      textarea.current?.focus();
    }
  };

  const onKeyDown = (event) => {
    if (options.length > 0) {
      if (event.key === "ArrowDown" || event.key === "ArrowUp") {
        event.preventDefault();
        const step = event.key === "ArrowDown" ? 1 : -1;
        setActive((current) => (current + step + options.length) % options.length);
        return;
      }
      if (event.key === "Enter" || event.key === "Tab") {
        event.preventDefault();
        pick(options[active] ?? options[0]);
        return;
      }
      if (event.key === "Escape") {
        event.preventDefault();
        setTrigger(null);
        return;
      }
    }
    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      submit(event);
    }
  };

  const choose = (id) => {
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

  const onFile = (kind) => (event) => {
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
          <AttachMenu disabled={disabled || recording} onChoose={choose} />
          <input ref={imageInput} type="file" accept={IMAGE_ACCEPT} hidden onChange={onFile("image")} />
          <input ref={fileInput} type="file" accept={FILE_ACCEPT} hidden onChange={onFile("fichier")} />
          {recording ? (
            <VoiceRecorder maxSeconds={medias.maxVocalSecondes} onCancel={() => setRecording(false)} onSend={sendVoice} />
          ) : (
            <>
              <div className={styles.field}>
                <MentionMenu options={options} active={active} onPick={pick} onHover={setActive} />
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
                  placeholder={isGroup ? "Écrire un message… (@ pour mentionner)" : "Écrire un message…"}
                  aria-autocomplete="list"
                  aria-expanded={options.length > 0}
                  onChange={(event) => {
                    setValue(event.target.value);
                    updateTrigger(event.target.value, event.target.selectionStart);
                    if (event.target.value) {
                      onTyping?.();
                    }
                  }}
                  onSelect={(event) => updateTrigger(event.currentTarget.value, event.currentTarget.selectionStart)}
                  onBlur={() => setTrigger(null)}
                  onKeyDown={onKeyDown}
                />
              </div>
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
      {dialog === "devoir" && <HomeworkPickerDialog onClose={() => setDialog(null)} onSubmit={sendRich} />}
    </>
  );
}
