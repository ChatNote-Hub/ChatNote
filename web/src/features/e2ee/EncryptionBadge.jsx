import { useState } from "react";
import { useE2ee } from "../../context/E2eeContext";
import { Icon } from "../../components/ui/Icon";
import { SafetyNumberDialog } from "./SafetyNumberDialog";
import styles from "./e2ee.module.css";

export function EncryptionBadge({ conversation, person }) {
  const { status } = useE2ee();
  const [open, setOpen] = useState(false);
  if (conversation.chiffrement !== "bout-en-bout") {
    return null;
  }
  return (
    <>
      <button
        type="button"
        className={styles.badge}
        onClick={() => setOpen(true)}
        disabled={status !== "ready"}
        title="Chiffré de bout en bout · voir le code de sécurité"
      >
        <Icon name="lock" size={14} />
        <span>Bout en bout</span>
      </button>
      {open && <SafetyNumberDialog person={person} onClose={() => setOpen(false)} />}
    </>
  );
}
