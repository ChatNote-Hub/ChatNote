import { useEffect, useState } from "react";
import { useE2ee } from "../../context/E2eeContext";
import { Icon } from "../../components/ui/Icon";
import { E2eeDialog } from "./E2eeDialog";
import { SafetyNumberDialog } from "./SafetyNumberDialog";
import styles from "./e2ee.module.css";

function readNumber(key) {
  try {
    const value = Number(localStorage.getItem(key));
    return Number.isFinite(value) && value > 0 ? value : null;
  } catch {
    return null;
  }
}

function write(key, value) {
  try {
    localStorage.setItem(key, String(value));
  } catch {
    return;
  }
}

function useKeyChange(person, enabled) {
  const { currentVersion, userId } = useE2ee();
  const storageKey = `chatnote:e2ee:vu:${userId}:${person.id}`;
  const [changed, setChanged] = useState(null);

  useEffect(() => {
    if (!enabled) {
      return undefined;
    }
    let active = true;
    currentVersion(person.id, true)
      .then((version) => {
        const seen = readNumber(storageKey);
        if (!active) {
          return;
        }
        if (seen && version > seen) {
          setChanged(version);
        } else {
          write(storageKey, version);
        }
      })
      .catch(() => undefined);
    return () => {
      active = false;
    };
  }, [enabled, person.id, storageKey, currentVersion]);

  const acknowledge = () => {
    write(storageKey, changed);
    setChanged(null);
  };

  return { changed, acknowledge };
}

function dismissed(key) {
  try {
    return localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

export function EncryptionNotice({ conversation, person }) {
  const { status } = useE2ee();
  const encrypted = conversation.chiffrement === "bout-en-bout";
  const name = person.nom;
  const [dialog, setDialog] = useState(null);
  const inviteKey = `chatnote:e2ee:invitation:${conversation.id}`;
  const [hidden, setHidden] = useState(() => dismissed(inviteKey));
  const { changed, acknowledge } = useKeyChange(person, encrypted && status === "ready");

  const close = () => {
    write(inviteKey, 1);
    setHidden(true);
  };

  let notice = null;
  if (encrypted && status !== "ready" && status !== "loading") {
    notice = (
      <div className={styles.banner} data-tone="lock">
        <Icon name="lock" size={18} />
        <span>
          Cette conversation est chiffrée de bout en bout. Déverrouille ton chiffrement sur cet appareil pour la lire et
          y répondre.
        </span>
        <button className="btn btn-primary btn-sm" type="button" onClick={() => setDialog("unlock")}>
          Déverrouiller
        </button>
      </div>
    );
  } else if (encrypted && changed) {
    notice = (
      <div className={styles.banner} data-tone="warning">
        <Icon name="alert" size={18} />
        <span>
          La clé de sécurité de {name} a changé (nouvel appareil ou réinitialisation). Vérifie le code de sécurité avec{" "}
          {name}.
        </span>
        <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog("safety")}>
          Vérifier
        </button>
        <button className="btn btn-ghost btn-sm" type="button" onClick={acknowledge}>
          OK
        </button>
      </div>
    );
  } else if (!encrypted && !hidden && status === "absent") {
    notice = (
      <div className={styles.banner}>
        <Icon name="lock" size={18} />
        <span>Active le chiffrement de bout en bout : seuls vous deux pourrez lire cette conversation.</span>
        <button className="btn btn-primary btn-sm" type="button" onClick={() => setDialog("setup")}>
          Activer
        </button>
        <button className={styles.close} type="button" onClick={close} aria-label="Masquer">
          <Icon name="close" size={14} />
        </button>
      </div>
    );
  } else if (!encrypted && !hidden && status === "ready") {
    notice = (
      <div className={styles.banner}>
        <Icon name="lock" size={18} />
        <span>
          {name} n'a pas encore activé le chiffrement de bout en bout. D'ici là, vos messages sont chiffrés sur le
          serveur.
        </span>
        <button className={styles.close} type="button" onClick={close} aria-label="Masquer">
          <Icon name="close" size={14} />
        </button>
      </div>
    );
  }

  return (
    <>
      {notice}
      {dialog === "safety" && (
        <SafetyNumberDialog
          person={person}
          onClose={() => {
            acknowledge();
            setDialog(null);
          }}
        />
      )}
      {(dialog === "unlock" || dialog === "setup") && <E2eeDialog mode={dialog} onClose={() => setDialog(null)} />}
    </>
  );
}
