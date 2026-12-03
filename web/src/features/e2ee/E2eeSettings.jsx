import { useState } from "react";
import { useE2ee } from "../../context/E2eeContext";
import { useConfirm } from "../../components/feedback/ConfirmContext";
import { Icon } from "../../components/ui/Icon";
import { E2eeDialog } from "./E2eeDialog";
import styles from "./e2ee.module.css";

const STATUS = {
  loading: { label: "Vérification…", tone: "muted" },
  error: { label: "Indisponible pour le moment", tone: "muted" },
  absent: { label: "Désactivé", tone: "muted" },
  locked: { label: "Verrouillé sur cet appareil", tone: "warning" },
  ready: { label: "Activé sur cet appareil", tone: "ok" }
};

export function E2eeSettings() {
  const { status, forget } = useE2ee();
  const confirm = useConfirm();
  const [dialog, setDialog] = useState(null);
  const current = STATUS[status] ?? STATUS.loading;

  const lock = async () => {
    const accepted = await confirm({
      title: "Oublier la clé sur cet appareil ?",
      message: "Tu devras entrer ton code secret pour relire tes conversations chiffrées ici. Rien n'est supprimé.",
      confirmLabel: "Oublier",
      icon: "lock"
    });
    if (accepted) {
      await forget();
    }
  };

  return (
    <div className={styles.settings}>
      <div className={styles.settingsHead}>
        <span className={styles.settingsIcon}>
          <Icon name="lock" size={20} />
        </span>
        <span className={styles.settingsText}>
          <small>
            Pour les conversations privées : les messages et fichiers sont chiffrés sur ton appareil, avec une clé que
            seul ton code secret débloque. Le serveur ne voit que des données illisibles.
          </small>
        </span>
        <span className={styles.status} data-tone={current.tone}>
          {current.label}
        </span>
      </div>
      <div className={styles.settingsActions}>
        {status === "absent" && (
          <button className="btn btn-primary btn-sm" type="button" onClick={() => setDialog("setup")}>
            Activer
          </button>
        )}
        {status === "locked" && (
          <>
            <button className="btn btn-primary btn-sm" type="button" onClick={() => setDialog("unlock")}>
              Déverrouiller
            </button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog("reset")}>
              J'ai oublié mon code
            </button>
          </>
        )}
        {status === "ready" && (
          <>
            <button className="btn btn-ghost btn-sm" type="button" onClick={() => setDialog("change")}>
              Changer de code
            </button>
            <button className="btn btn-ghost btn-sm" type="button" onClick={lock}>
              Oublier sur cet appareil
            </button>
          </>
        )}
      </div>
      {dialog && <E2eeDialog mode={dialog} onClose={() => setDialog(null)} />}
    </div>
  );
}
