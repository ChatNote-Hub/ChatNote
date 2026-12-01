import { Icon } from "../../../components/ui/Icon";
import { formatBytes } from "../../../lib/format";
import styles from "./media.module.css";

const LABELS = {
  "application/pdf": "PDF",
  "application/zip": "ZIP",
  "text/plain": "Texte",
  "text/csv": "CSV",
  "text/markdown": "Markdown"
};

function label(media) {
  if (LABELS[media.mime]) {
    return LABELS[media.mime];
  }
  const extension = media.nom.includes(".") ? media.nom.split(".").pop() : "";
  return extension ? extension.toUpperCase() : "Fichier";
}

export function FileAttachment({ media }) {
  return (
    <a className={styles.file} href={media.url} download={media.nom}>
      <span className={styles.fileIcon}>
        <Icon name="file" size={20} />
      </span>
      <span className={styles.fileText}>
        <span className={styles.fileName}>{media.nom}</span>
        <span className={styles.fileMeta}>
          {label(media)} · {formatBytes(media.taille)}
        </span>
      </span>
      <Icon name="download" size={18} />
    </a>
  );
}
