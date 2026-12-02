import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { ACCESS_LABELS } from "../privacy/accessLabels";
import styles from "./ReportsPanel.module.css";

function formatDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", {
    day: "numeric",
    month: "short",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function AccessJournal() {
  const journal = useResource(() => api.admin.journal(), []);

  return (
    <div className={styles.panel}>
      <p className={styles.notice}>
        <Icon name="lock" size={16} />
        L'administration n'a pas accès aux conversations. Chaque consultation d'un message, uniquement possible pour un
        signalement ouvert, est inscrite ici et ne peut être ni modifiée ni effacée. Les personnes concernées sont
        prévenues.
      </p>
      {journal.loading && !journal.data && <Spinner label="Chargement du journal" />}
      {journal.data?.length === 0 && (
        <EmptyState icon="lock" title="Aucun accès">
          Aucun message n'a été consulté par l'administration.
        </EmptyState>
      )}
      {journal.data?.length > 0 && (
        <ul className={styles.journal}>
          {journal.data.map((entry) => (
            <li key={entry.id} className={styles.journalRow}>
              <span className={styles.journalIcon}>
                <Icon name={ACCESS_LABELS[entry.action]?.icon ?? "lock"} size={16} />
              </span>
              <span className={styles.journalBody}>
                <span>
                  <b>{entry.par}</b> {ACCESS_LABELS[entry.action]?.label ?? entry.action}
                </span>
                <small>
                  Signalement n° {entry.signalement} · {entry.messages} message{entry.messages > 1 ? "s" : ""} ·{" "}
                  {entry.personnes} personne{entry.personnes > 1 ? "s" : ""} prévenue{entry.personnes > 1 ? "s" : ""}
                </small>
              </span>
              <time dateTime={entry.date}>{formatDate(entry.date)}</time>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
