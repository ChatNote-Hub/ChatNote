import { useEffect, useRef, useState } from "react";
import { Icon } from "../../../components/ui/Icon";
import { formatDuration } from "../../../lib/format";
import styles from "./voice.module.css";

const MIME_TYPES = ["audio/webm;codecs=opus", "audio/ogg;codecs=opus", "audio/mp4", "audio/webm"];

function pickMimeType() {
  return MIME_TYPES.find((type) => window.MediaRecorder?.isTypeSupported?.(type)) ?? "";
}

function extensionFor(type) {
  if (type.includes("ogg")) {
    return "ogg";
  }
  if (type.includes("mp4")) {
    return "m4a";
  }
  return "webm";
}

export function VoiceRecorder({ maxSeconds, onCancel, onSend }) {
  const [state, setState] = useState("starting");
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const recorder = useRef(null);
  const chunks = useRef([]);
  const startedAt = useRef(0);
  const discard = useRef(false);
  const sendRef = useRef(onSend);
  sendRef.current = onSend;

  useEffect(() => {
    let stream;
    let timer;
    navigator.mediaDevices
      .getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } })
      .then((media) => {
        stream = media;
        const mimeType = pickMimeType();
        const instance = new MediaRecorder(media, mimeType ? { mimeType, audioBitsPerSecond: 48000 } : undefined);
        recorder.current = instance;
        instance.ondataavailable = (event) => event.data.size && chunks.current.push(event.data);
        instance.onstop = async () => {
          stream.getTracks().forEach((track) => track.stop());
          window.clearInterval(timer);
          if (discard.current) {
            return;
          }
          const type = instance.mimeType || mimeType || "audio/webm";
          const blob = new Blob(chunks.current, { type });
          const file = new File([blob], `message-vocal.${extensionFor(type)}`, { type });
          setState("sending");
          try {
            await sendRef.current(file, Date.now() - startedAt.current);
          } catch (failure) {
            setError(failure.message);
            setState("failed");
          }
        };
        instance.start(250);
        startedAt.current = Date.now();
        setState("recording");
        timer = window.setInterval(() => {
          const seconds = (Date.now() - startedAt.current) / 1000;
          setElapsed(seconds);
          if (seconds >= maxSeconds) {
            instance.stop();
          }
        }, 200);
      })
      .catch(() => {
        setError("Micro inaccessible. Autorise-le dans ton navigateur.");
        setState("failed");
      });
    return () => {
      discard.current = true;
      window.clearInterval(timer);
      if (recorder.current?.state === "recording") {
        recorder.current.stop();
      }
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [maxSeconds]);

  const cancel = () => {
    discard.current = true;
    if (recorder.current?.state === "recording") {
      recorder.current.stop();
    }
    onCancel();
  };

  return (
    <div className={styles.recorder} role="group" aria-label="Enregistrement d'un message vocal">
      <button type="button" className="btn btn-ghost btn-icon" onClick={cancel} aria-label="Annuler l'enregistrement">
        <Icon name="trash" size={18} />
      </button>
      <div className={styles.status}>
        {state === "recording" && <span className={styles.dot} aria-hidden="true" />}
        {state === "starting" && <span>Ouverture du micro…</span>}
        {state === "recording" && (
          <span className={styles.time}>
            {formatDuration(elapsed * 1000)} / {formatDuration(maxSeconds * 1000)}
          </span>
        )}
        {state === "sending" && <span>Envoi du message vocal…</span>}
        {state === "failed" && <span className={styles.error}>{error}</span>}
      </div>
      <button
        type="button"
        className={`btn btn-primary ${styles.send}`}
        onClick={() => recorder.current?.state === "recording" && recorder.current.stop()}
        disabled={state !== "recording" || elapsed < 0.5}
      >
        <Icon name="send" size={16} />
        <span>Envoyer</span>
      </button>
    </div>
  );
}
