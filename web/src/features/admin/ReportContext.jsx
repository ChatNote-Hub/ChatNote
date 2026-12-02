import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { Icon } from "../../components/ui/Icon";
import { Modal } from "../../components/ui/Modal";
import { Spinner } from "../../components/ui/Spinner";
import styles from "./ReportsPanel.module.css";

function formatTime(iso) {
  return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

export function ReportContext({ report, onClose }) {
  const context = useResource(() => api.admin.reports.context(report.id), [report.id]);

  return (
    <Modal title="Contexte du signalement" onClose={onClose}>
      <p className={styles.notice}>
        <Icon name="lock" size={16} />
        Cette consultation est inscrite au journal d'accès et les auteurs des messages affichés en sont informés.
      </p>
      {context.loading && <Spinner label="Chargement du contexte" />}
      {context.error && <p className={styles.details}>{context.error.message}</p>}
      {context.data && (
        <ol className={styles.thread}>
          {context.data.map((message) => (
            <li key={message.id} className={styles.threadItem} data-reported={message.signale}>
              <span className={styles.threadMeta}>
                <b>{message.expediteur}</b> · {formatTime(message.horodatage)}
                {message.signale && <span className={styles.threadFlag}>Signalé</span>}
              </span>
              <span className={styles.threadText}>{message.apercu}</span>
            </li>
          ))}
        </ol>
      )}
    </Modal>
  );
}
