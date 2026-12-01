import { Modal } from "../../components/ui/Modal";
import { Icon } from "../../components/ui/Icon";
import styles from "./pwa.module.css";

export function InstallGuide({ appName, onClose }) {
  return (
    <Modal
      title={`Installer ${appName}`}
      onClose={onClose}
      footer={
        <button className="btn btn-primary" type="button" onClick={onClose}>
          C'est fait
        </button>
      }
    >
      <ol className={styles.guide}>
        <li>
          <span className={styles.guideIcon}>
            <Icon name="share" size={18} />
          </span>
          <span>
            Dans Safari, touche <b>Partager</b> en bas de l'écran.
          </span>
        </li>
        <li>
          <span className={styles.guideIcon}>
            <Icon name="plus" size={18} />
          </span>
          <span>
            Choisis <b>Sur l'écran d'accueil</b>, puis <b>Ajouter</b>.
          </span>
        </li>
        <li>
          <span className={styles.guideIcon}>
            <Icon name="bell" size={18} />
          </span>
          <span>
            Ouvre {appName} depuis son icône et active les notifications : sur iPhone, elles ne marchent que dans l'app
            installée.
          </span>
        </li>
      </ol>
    </Modal>
  );
}
