import { useEffect, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { decodeImageFile, parsePronoteQr, scanVideo } from "./qrcode";
import styles from "./auth.module.css";

const NOT_PRONOTE = "Ce QR code ne vient pas de PRONOTE. Génère-le depuis PRONOTE sur un ordinateur.";

function CameraScanner({ onDetected, onClose }) {
  const video = useRef(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let stream;
    let stopScan = () => undefined;
    navigator.mediaDevices
      .getUserMedia({ video: { facingMode: "environment" }, audio: false })
      .then((media) => {
        stream = media;
        video.current.srcObject = media;
        return video.current.play();
      })
      .then(() => {
        stopScan = scanVideo(video.current, (text) => {
          const parsed = parsePronoteQr(text);
          if (parsed) {
            onDetected(parsed);
            return true;
          }
          return false;
        });
      })
      .catch(() => setError("Impossible d'accéder à la caméra. Autorise-la ou importe une photo du QR code."));
    return () => {
      stopScan();
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onDetected]);

  return (
    <div className={styles.camera}>
      {error ? <p className={styles.error}>{error}</p> : <video ref={video} className={styles.video} playsInline muted />}
      <span className={styles.viewfinder} aria-hidden="true" />
      <button className="btn btn-ghost btn-sm" type="button" onClick={onClose}>
        Fermer la caméra
      </button>
    </div>
  );
}

export function QrCodeForm({ onSubmit }) {
  const [qr, setQr] = useState(null);
  const [pin, setPin] = useState("");
  const [source, setSource] = useState(null);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInput = useRef(null);
  const pinInput = useRef(null);
  const canUseCamera = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);

  const accept = (parsed) => {
    setQr(parsed);
    setSource(null);
    setError(null);
    window.setTimeout(() => pinInput.current?.focus(), 0);
  };

  const onFile = async (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file) {
      return;
    }
    try {
      const text = await decodeImageFile(file);
      const parsed = text && parsePronoteQr(text);
      if (parsed) {
        accept(parsed);
      } else {
        setError(text ? NOT_PRONOTE : "Aucun QR code trouvé sur cette image.");
      }
    } catch (failure) {
      setError(failure.message);
    }
  };

  const onPaste = (value) => {
    setPasted(value);
    const parsed = parsePronoteQr(value.trim());
    if (parsed) {
      accept(parsed);
    }
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!qr || !/^\d{4}$/.test(pin)) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(qr.raw, pin);
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit}>
      <ol className={styles.instructions}>
        <li>Ouvre PRONOTE dans un navigateur et connecte-toi (avec ton ENT si besoin).</li>
        <li>Clique sur l'icône QR code en haut de la page et choisis un code à 4 chiffres.</li>
        <li>Scanne ou importe le QR code ici, puis saisis ton code.</li>
      </ol>

      {qr ? (
        <div className={styles.qrReady}>
          <Icon name="check" size={18} />
          <span>
            QR code détecté pour <strong>{qr.host}</strong>
          </span>
          <button type="button" className={styles.textButton} onClick={() => setQr(null)}>
            Changer
          </button>
        </div>
      ) : (
        <>
          {source === "camera" && <CameraScanner onDetected={accept} onClose={() => setSource(null)} />}
          {source === "paste" && (
            <label className="field">
              <span className="field-label">Contenu du QR code</span>
              <textarea
                className={`input ${styles.textarea}`}
                rows={3}
                value={pasted}
                onChange={(event) => onPaste(event.target.value)}
                placeholder='{"jeton":"…","login":"…","url":"https://…"}'
                autoFocus
              />
            </label>
          )}
          {source !== "camera" && (
            <div className={styles.qrSources}>
              {canUseCamera && (
                <button className="btn btn-ghost" type="button" onClick={() => setSource("camera")}>
                  <Icon name="qr" size={16} />
                  Scanner
                </button>
              )}
              <button className="btn btn-ghost" type="button" onClick={() => fileInput.current?.click()}>
                <Icon name="upload" size={16} />
                Importer une image
              </button>
              <button className="btn btn-ghost" type="button" onClick={() => setSource("paste")}>
                <Icon name="edit" size={16} />
                Coller
              </button>
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={onFile} />
            </div>
          )}
        </>
      )}

      <label className="field">
        <span className="field-label">Code à 4 chiffres</span>
        <input
          ref={pinInput}
          className={`input ${styles.pin}`}
          type="password"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={4}
          value={pin}
          onChange={(event) => setPin(event.target.value.replace(/\D/g, "").slice(0, 4))}
          placeholder="••••"
        />
      </label>

      {error && (
        <p className={styles.error} role="alert">
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}

      <button
        className={`btn btn-primary ${styles.submit}`}
        type="submit"
        disabled={!qr || pin.length !== 4 || submitting}
      >
        {submitting ? "Connexion en cours…" : "Se connecter"}
      </button>
    </form>
  );
}
