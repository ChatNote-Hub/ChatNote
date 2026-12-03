import { Icon } from "../../components/ui/Icon";
import styles from "./e2ee.module.css";

const LABELS = {
  pending: "Déchiffrement…",
  locked: "Message chiffré de bout en bout. Déverrouille ton chiffrement pour le lire."
};

export function EncryptedPlaceholder({ state }) {
  return (
    <span className={styles.placeholder} data-state={state === "pending" ? "pending" : "error"}>
      <Icon name="lock" size={14} />
      {LABELS[state] ?? `Impossible de déchiffrer ce message : ${state}`}
    </span>
  );
}
