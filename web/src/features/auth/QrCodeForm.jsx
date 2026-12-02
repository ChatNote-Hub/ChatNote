import { useCallback, useEffect, useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { useMediaQuery } from "../../hooks/useMediaQuery";
import { decodeImageFile, parsePronoteQr, scanVideo } from "./qrcode";
import styles from "./QrCodeForm.module.css";

const NOT_PRONOTE = "Ce QR code ne vient pas de PRONOTE. Génère-le depuis PRONOTE, icône QR code.";
const NO_QR = "Aucun QR code trouvé sur cette image. Recadre la capture sur le QR code et réessaie.";
const ENT_NAMES = [
  [/lyceeconnecte/, "Lycée connecté"],
  [/educonnect/, "ÉduConnect"],
  [/monlycee\.net/, "monlycée.net"],
  [/ecollege|e-college/, "l'ENT du collège"],
  [/skolengo|kosmos|mon-ent-occitanie|mon\.ent/, "ton ENT"],
  [/itslearning/, "itslearning"]
];

function entName(url) {
  if (!url) {
    return null;
  }
  const host = new URL(url).hostname;
  return ENT_NAMES.find(([pattern]) => pattern.test(host))?.[1] ?? host.replace(/^www\./, "");
}

function isMac() {
  return /Mac|iPhone|iPad/.test(navigator.platform || navigator.userAgent);
}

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
      .catch(() => setError("Impossible d'accéder à la caméra. Autorise-la ou importe une capture du QR code."));
    return () => {
      stopScan();
      stream?.getTracks().forEach((track) => track.stop());
    };
  }, [onDetected]);

  return (
    <div className={styles.camera}>
      {error ? (
        <p className={styles.error}>{error}</p>
      ) : (
        <video ref={video} className={styles.video} playsInline muted />
      )}
      <span className={styles.viewfinder} aria-hidden="true" />
      <button className="btn btn-ghost btn-sm" type="button" onClick={onClose}>
        Fermer la caméra
      </button>
    </div>
  );
}

function PronoteBarIllustration() {
  return (
    <div className={styles.illustration} aria-hidden="true">
      <div className={styles.fakeBar}>
        <span className={styles.fakeLogo}>PRONOTE</span>
        <span className={styles.fakeSpacer} />
        <span className={styles.fakeQr}>
          <Icon name="qr" size={16} />
        </span>
        <span className={styles.fakeIcon} />
        <span className={styles.fakeName}>Ton nom</span>
      </div>
      <span className={styles.fakeHint}>
        <Icon name="chevronRight" size={14} />
        icône QR code, en haut à droite
      </span>
    </div>
  );
}

function Step({ number, state, title, children }) {
  return (
    <li className={styles.step} data-state={state}>
      <span className={styles.stepNumber}>
        {state === "done" ? <Icon name="check" size={14} strokeWidth={3} /> : number}
      </span>
      <div className={styles.stepBody}>
        <h3 className={styles.stepTitle}>{title}</h3>
        {state !== "todo" && children}
      </div>
    </li>
  );
}

export function QrCodeForm({ onSubmit, pronoteUrl, entUrl }) {
  const coarse = useMediaQuery("(pointer: coarse)");
  const [device, setDevice] = useState(null);
  const mobile = (device ?? (coarse ? "mobile" : "pc")) === "mobile";
  const [opened, setOpened] = useState(false);
  const [shown, setShown] = useState(false);
  const [qr, setQr] = useState(null);
  const [pin, setPin] = useState("");
  const [source, setSource] = useState(null);
  const [pasted, setPasted] = useState("");
  const [error, setError] = useState(null);
  const [dragging, setDragging] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const fileInput = useRef(null);
  const pinInput = useRef(null);
  const ent = entName(entUrl);
  const canUseCamera = typeof navigator !== "undefined" && Boolean(navigator.mediaDevices?.getUserMedia);
  const shortcut = isMac() ? "⌘ + Maj + 4" : "⊞ Win + Maj + S";
  const paste = isMac() ? "⌘ + V" : "Ctrl + V";

  const accept = useCallback((parsed) => {
    setQr(parsed);
    setSource(null);
    setError(null);
    setOpened(true);
    setShown(true);
    window.setTimeout(() => pinInput.current?.focus(), 50);
  }, []);

  const readImage = useCallback(
    async (file) => {
      setError(null);
      try {
        const text = await decodeImageFile(file);
        const parsed = text && parsePronoteQr(text);
        if (parsed) {
          accept(parsed);
        } else {
          setError(text ? NOT_PRONOTE : NO_QR);
        }
      } catch (failure) {
        setError(failure.message);
      }
    },
    [accept]
  );

  useEffect(() => {
    if (qr) {
      return undefined;
    }
    const onPaste = (event) => {
      const items = [...(event.clipboardData?.items ?? [])];
      const image = items.find((item) => item.type.startsWith("image/"))?.getAsFile();
      if (image) {
        event.preventDefault();
        readImage(image);
        return;
      }
      const text = event.clipboardData?.getData("text") ?? "";
      const parsed = parsePronoteQr(text.trim());
      if (parsed) {
        event.preventDefault();
        accept(parsed);
      }
    };
    document.addEventListener("paste", onPaste);
    return () => document.removeEventListener("paste", onPaste);
  }, [qr, readImage, accept]);

  const onFile = (event) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (file) {
      readImage(file);
    }
  };

  const onDrop = (event) => {
    event.preventDefault();
    setDragging(false);
    const file = event.dataTransfer?.files?.[0];
    if (file) {
      readImage(file);
    }
  };

  const login = async (code) => {
    if (!qr || !/^\d{4}$/.test(code)) {
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(qr.raw, code);
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  };

  const onPin = (value) => {
    const digits = value.replace(/\D/g, "").slice(0, 4);
    setPin(digits);
    if (digits.length === 4 && qr && !submitting) {
      login(digits);
    }
  };

  const stepState = (index) => {
    const done = [opened, shown, Boolean(qr), false];
    const current = done.findIndex((value) => !value);
    if (done[index]) {
      return "done";
    }
    return index === current ? "current" : "todo";
  };

  return (
    <form
      className={styles.form}
      onSubmit={(event) => {
        event.preventDefault();
        login(pin);
      }}
    >
      <div className={styles.device} role="radiogroup" aria-label="Appareil utilisé">
        <span>Je suis sur</span>
        {[
          ["pc", "ordinateur"],
          ["mobile", "téléphone"]
        ].map(([id, label]) => (
          <button
            key={id}
            type="button"
            role="radio"
            aria-checked={mobile === (id === "mobile")}
            className={[styles.deviceOption, mobile === (id === "mobile") ? styles.deviceActive : ""].join(" ")}
            onClick={() => setDevice(id)}
          >
            {label}
          </button>
        ))}
      </div>

      <ol className={styles.steps}>
        <Step number={1} state={stepState(0)} title="Ouvre PRONOTE et connecte-toi">
          <p className={styles.text}>
            {ent
              ? `PRONOTE t'enverra sur la page ${ent} : connecte-toi avec tes identifiants habituels.`
              : "Connecte-toi avec tes identifiants PRONOTE habituels."}
            {mobile && " Garde ChatNote ouvert dans un autre onglet."}
          </p>
          <div className={styles.actions}>
            {pronoteUrl && (
              <a
                className="btn btn-primary"
                href={pronoteUrl}
                target="_blank"
                rel="noopener noreferrer"
                onClick={() => setOpened(true)}
              >
                <Icon name="link" size={16} />
                {ent ? `Ouvrir PRONOTE (${ent})` : "Ouvrir PRONOTE"}
              </a>
            )}
            <button type="button" className={styles.link} onClick={() => setOpened(true)}>
              {pronoteUrl ? "Déjà connecté" : "C'est fait"}
            </button>
          </div>
        </Step>

        <Step number={2} state={stepState(1)} title="Affiche le QR code">
          <PronoteBarIllustration />
          <p className={styles.text}>
            Dans PRONOTE, clique sur l'<b>icône QR code</b> en haut à droite, choisis un <b>code à 4 chiffres</b> de ton
            choix puis valide. Le QR code reste valable environ 10 minutes.
          </p>
          {mobile && (
            <p className={styles.tip}>
              <Icon name="alert" size={14} />
              Pas d'icône QR code sur téléphone ? Dans le menu du navigateur, active « Version pour ordinateur ».
            </p>
          )}
          <div className={styles.actions}>
            <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShown(true)}>
              Le QR code est affiché
            </button>
          </div>
        </Step>

        <Step
          number={3}
          state={stepState(2)}
          title={mobile ? "Fais une capture et importe-la" : "Colle une capture du QR code"}
        >
          {qr ? (
            <div className={styles.ready}>
              <Icon name="check" size={18} />
              <span>
                QR code reconnu pour <strong>{qr.host}</strong>
              </span>
              <button type="button" className={styles.link} onClick={() => setQr(null)}>
                Changer
              </button>
            </div>
          ) : (
            <>
              {source === "camera" && <CameraScanner onDetected={accept} onClose={() => setSource(null)} />}
              {source !== "camera" &&
                (mobile ? (
                  <div className={styles.mobileImport}>
                    <p className={styles.text}>
                      Fais une <b>capture d'écran</b> du QR code dans PRONOTE, reviens ici et importe-la.
                    </p>
                    <button
                      className={`btn btn-primary ${styles.big}`}
                      type="button"
                      onClick={() => fileInput.current?.click()}
                    >
                      <Icon name="image" size={18} />
                      Importer la capture
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    className={[styles.dropzone, dragging ? styles.dropzoneActive : ""].join(" ")}
                    onClick={() => fileInput.current?.click()}
                    onDragOver={(event) => {
                      event.preventDefault();
                      setDragging(true);
                    }}
                    onDragLeave={() => setDragging(false)}
                    onDrop={onDrop}
                  >
                    <Icon name="upload" size={22} />
                    <span>
                      Capture le QR code avec <kbd>{shortcut}</kbd>, puis colle-la ici avec <kbd>{paste}</kbd>
                    </span>
                    <small>ou glisse une image, ou clique pour la choisir</small>
                  </button>
                ))}
              {source !== "camera" && (
                <div className={styles.alternatives}>
                  {canUseCamera && (
                    <button type="button" className={styles.link} onClick={() => setSource("camera")}>
                      <Icon name="qr" size={15} />
                      {mobile ? "Le QR code est sur un ordinateur ? Scanne-le" : "Scanner avec la webcam"}
                    </button>
                  )}
                  <button
                    type="button"
                    className={styles.link}
                    onClick={() => setSource(source === "paste" ? null : "paste")}
                  >
                    <Icon name="edit" size={15} />
                    Coller le contenu du QR code
                  </button>
                </div>
              )}
              {source === "paste" && (
                <textarea
                  className={`input ${styles.textarea}`}
                  rows={3}
                  value={pasted}
                  onChange={(event) => {
                    setPasted(event.target.value);
                    const parsed = parsePronoteQr(event.target.value.trim());
                    if (parsed) {
                      accept(parsed);
                    }
                  }}
                  placeholder='{"jeton":"…","login":"…","url":"https://…"}'
                  aria-label="Contenu du QR code"
                  autoFocus
                />
              )}
              <input ref={fileInput} type="file" accept="image/*" hidden onChange={onFile} />
            </>
          )}
        </Step>

        <Step number={4} state={stepState(3)} title="Saisis ton code à 4 chiffres">
          <p className={styles.text}>Celui que tu as choisi dans PRONOTE en créant le QR code.</p>
          <input
            ref={pinInput}
            className={`input ${styles.pin}`}
            type="password"
            inputMode="numeric"
            autoComplete="one-time-code"
            maxLength={4}
            value={pin}
            onChange={(event) => onPin(event.target.value)}
            placeholder="••••"
            aria-label="Code à 4 chiffres"
            disabled={!qr || submitting}
          />
        </Step>
      </ol>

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
