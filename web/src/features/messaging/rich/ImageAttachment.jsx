import { useState } from "react";
import { Icon } from "../../../components/ui/Icon";
import { Modal } from "../../../components/ui/Modal";
import styles from "./media.module.css";

export function ImageAttachment({ media }) {
  const [open, setOpen] = useState(false);
  const ratio = media.largeur && media.hauteur ? `${media.largeur} / ${media.hauteur}` : "4 / 3";

  return (
    <>
      <button type="button" className={styles.imageButton} onClick={() => setOpen(true)} style={{ aspectRatio: ratio }}>
        <img className={styles.image} src={media.miniature ?? media.url} alt={media.nom} loading="lazy" />
      </button>
      {open && (
        <Modal title={media.nom} onClose={() => setOpen(false)} wide>
          <div className={styles.viewer}>
            <img className={styles.viewerImage} src={media.url} alt={media.nom} />
            <a className="btn btn-ghost btn-sm" href={media.url} download={media.nom}>
              <Icon name="download" size={14} />
              Télécharger
            </a>
          </div>
        </Modal>
      )}
    </>
  );
}
