import { useEffect, useState } from "react";
import { useE2ee } from "../../context/E2eeContext";
import { safetyNumber } from "../../lib/e2ee/crypto";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import { Spinner } from "../../components/ui/Spinner";
import styles from "./e2ee.module.css";

export function SafetyNumberDialog({ person, onClose }) {
  const { server, publicKey, currentVersion } = useE2ee();
  const [groups, setGroups] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    (async () => {
      const version = await currentVersion(person.id, true);
      const peer = await publicKey(person.id, version);
      const number = await safetyNumber([server.clePublique, peer.spki]);
      if (active) {
        setGroups(number);
      }
    })().catch((failure) => active && setError(failure.message));
    return () => {
      active = false;
    };
  }, [person.id, server, publicKey, currentVersion]);

  return (
    <Modal title="Code de sécurité" onClose={onClose}>
      <div className={styles.safety}>
        <p className={styles.intro}>
          <Icon name="lock" size={16} /> Vos messages sont chiffrés de bout en bout. Pour être certain·e que personne ne
          s'intercale entre vous, comparez ce code avec celui affiché sur l'appareil de {person.nom}, en vrai ou par un
          autre moyen. S'ils sont identiques, la conversation est sûre.
        </p>
        {!groups && !error && <Spinner label="Calcul du code" />}
        {error && <p className={styles.error}>{error}</p>}
        {groups && (
          <ol className={styles.number} aria-label="Code de sécurité">
            {groups.map((group, index) => (
              <li key={index}>{group}</li>
            ))}
          </ol>
        )}
      </div>
    </Modal>
  );
}
