import { useState } from "react";
import { useE2ee } from "../../context/E2eeContext";
import { useToast } from "../../components/feedback/ToastContext";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import styles from "./e2ee.module.css";

const MIN_LENGTH = 8;

const MODES = {
  setup: {
    title: "Activer le chiffrement de bout en bout",
    intro:
      "Tes conversations privées seront chiffrées sur ton appareil : ni le serveur, ni l'administration, ni personne d'autre que vous deux ne pourra les lire.",
    submit: "Activer",
    confirm: true,
    done: "Chiffrement de bout en bout activé"
  },
  unlock: {
    title: "Déverrouiller sur cet appareil",
    intro: "Entre ton code secret de chiffrement pour lire et écrire tes conversations chiffrées sur cet appareil.",
    submit: "Déverrouiller",
    confirm: false,
    done: "Chiffrement déverrouillé"
  },
  change: {
    title: "Changer de code secret",
    intro: "Tes messages restent lisibles : seul le code qui protège ta clé change.",
    submit: "Changer le code",
    confirm: true,
    old: true,
    done: "Code secret changé"
  },
  reset: {
    title: "Réinitialiser le chiffrement",
    intro:
      "À utiliser seulement si tu as oublié ton code. Une nouvelle clé est créée : tes anciens messages chiffrés deviendront illisibles pour toi, et tes contacts verront que ta clé a changé.",
    submit: "Créer une nouvelle clé",
    confirm: true,
    danger: true,
    done: "Nouvelle clé créée"
  }
};

export function E2eeDialog({ mode, onClose }) {
  const e2ee = useE2ee();
  const toast = useToast();
  const config = MODES[mode];
  const [old, setOld] = useState("");
  const [passphrase, setPassphrase] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  const tooShort = config.confirm && passphrase.length < MIN_LENGTH;
  const mismatch = config.confirm && confirmation !== passphrase;
  const invalid = !passphrase || tooShort || mismatch || (config.old && !old);

  const submit = async (event) => {
    event.preventDefault();
    if (invalid) {
      return;
    }
    setBusy(true);
    setError(null);
    try {
      if (mode === "setup" || mode === "reset") {
        await e2ee.setup(passphrase);
      } else if (mode === "unlock") {
        await e2ee.unlock(passphrase);
      } else {
        await e2ee.changePassphrase(old, passphrase);
      }
      toast.success(config.done, { icon: "lock" });
      onClose();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <Modal
      title={config.title}
      onClose={onClose}
      footer={
        <>
          <button className="btn btn-ghost" type="button" onClick={onClose}>
            Annuler
          </button>
          <button
            className={`btn ${config.danger ? "btn-danger" : "btn-primary"}`}
            type="submit"
            form="e2ee-form"
            disabled={busy || invalid}
          >
            {busy ? "Un instant…" : config.submit}
          </button>
        </>
      }
    >
      <form id="e2ee-form" className={styles.form} onSubmit={submit}>
        <p className={styles.intro}>{config.intro}</p>
        {config.old && (
          <label className="field">
            <span className="field-label">Code actuel</span>
            <input
              className="input"
              type="password"
              autoComplete="current-password"
              value={old}
              onChange={(event) => setOld(event.target.value)}
            />
          </label>
        )}
        <label className="field">
          <span className="field-label">{config.old ? "Nouveau code secret" : "Code secret"}</span>
          <input
            className="input"
            type="password"
            autoComplete={config.confirm ? "new-password" : "current-password"}
            value={passphrase}
            onChange={(event) => setPassphrase(event.target.value)}
          />
          {config.confirm && (
            <span className={styles.hint} data-ok={!tooShort}>
              {MIN_LENGTH} caractères minimum. Une phrase courte est plus sûre qu'un mot.
            </span>
          )}
        </label>
        {config.confirm && (
          <label className="field">
            <span className="field-label">Confirmer</span>
            <input
              className="input"
              type="password"
              autoComplete="new-password"
              value={confirmation}
              onChange={(event) => setConfirmation(event.target.value)}
            />
          </label>
        )}
        {config.confirm && (
          <p className={styles.warning}>
            <Icon name="alert" size={16} />
            Personne ne peut retrouver ce code, pas même l'équipe de ChatNote. Note-le dans un endroit sûr : sans lui,
            tu ne pourras plus lire tes messages chiffrés sur un nouvel appareil.
          </p>
        )}
        {error && <p className={styles.error}>{error}</p>}
      </form>
    </Modal>
  );
}
