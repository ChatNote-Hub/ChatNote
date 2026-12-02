import { useState } from "react";
import { api } from "../../api/endpoints";
import { useRealtimeEvent } from "../../context/RealtimeContext";
import { useResource } from "../../hooks/useResource";
import { useConfirm } from "../../components/feedback/ConfirmContext";
import { useToast } from "../../components/feedback/ToastContext";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { ROLE_LABELS } from "../../lib/roles";
import { REASONS } from "../safety/ReportDialog";
import { ReportContext } from "./ReportContext";
import styles from "./ReportsPanel.module.css";

const FILTERS = [
  ["ouvert", "À traiter"],
  ["traite", "Traités"],
  ["rejete", "Rejetés"],
  ["", "Tous"]
];
const REASON_LABELS = Object.fromEntries(REASONS);
const STATUS_LABELS = { ouvert: "À traiter", traite: "Traité", rejete: "Rejeté" };

function formatDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
}

function ReportCard({ report, onDecide, onContext, onAttachment, busy }) {
  const open = report.statut === "ouvert";
  return (
    <li className={styles.card} data-status={report.statut}>
      <div className={styles.head}>
        <span className={styles.reason}>{REASON_LABELS[report.motif] ?? report.motif}</span>
        <span className={styles.status}>{STATUS_LABELS[report.statut]}</span>
        <time dateTime={report.date}>{formatDate(report.date)}</time>
      </div>
      <p className={styles.people}>
        <b>{report.cible?.nom ?? "Utilisateur supprimé"}</b>
        {report.cible?.role && <span> · {ROLE_LABELS[report.cible.role]}</span>}
        <span className={styles.by}> signalé par {report.signalePar ?? "un compte supprimé"}</span>
      </p>
      {report.message && (
        <blockquote className={styles.excerpt} data-gone={!report.message.present}>
          {report.message.extrait}
          {!report.message.present && <small>Message supprimé</small>}
        </blockquote>
      )}
      {report.details && <p className={styles.details}>« {report.details} »</p>}
      {open && report.message?.present && (
        <div className={styles.links}>
          <button type="button" className={styles.contextButton} onClick={() => onContext(report)}>
            <Icon name="chat" size={14} />
            {report.conversation?.kind === "group" ? report.conversation.nom : "Conversation privée"} · voir le contexte
          </button>
          {report.message.pieceJointe && (
            <button type="button" className={styles.contextButton} onClick={() => onAttachment(report)}>
              <Icon name="file" size={14} />
              Ouvrir la pièce jointe
            </button>
          )}
        </div>
      )}
      {open ? (
        <div className={styles.actions}>
          {report.message?.present && (
            <button
              className="btn btn-primary btn-sm"
              type="button"
              disabled={busy}
              onClick={() => onDecide(report, { statut: "traite", supprimerMessage: true })}
            >
              <Icon name="trash" size={14} />
              Supprimer le message
            </button>
          )}
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            disabled={busy}
            onClick={() => onDecide(report, { statut: "traite" })}
          >
            <Icon name="check" size={14} />
            Marquer traité
          </button>
          <button
            className="btn btn-ghost btn-sm"
            type="button"
            disabled={busy}
            onClick={() => onDecide(report, { statut: "rejete" })}
          >
            Rejeter
          </button>
        </div>
      ) : (
        report.traitePar && (
          <p className={styles.handled}>
            {STATUS_LABELS[report.statut]} par {report.traitePar}
            {report.traiteLe && ` le ${formatDate(report.traiteLe)}`}
          </p>
        )
      )}
    </li>
  );
}

export function ReportsPanel() {
  const [filter, setFilter] = useState("ouvert");
  const [busy, setBusy] = useState(null);
  const [context, setContext] = useState(null);
  const confirm = useConfirm();
  const toast = useToast();
  const list = useResource(() => api.admin.reports.list(filter || undefined), [filter]);

  useRealtimeEvent(
    (event) => {
      if (event.type === "reports") {
        list.reload();
      }
    },
    [list.reload]
  );

  const decide = async (report, decision) => {
    if (decision.supprimerMessage) {
      const accepted = await confirm({
        title: "Supprimer le message signalé ?",
        message: "Il disparaîtra pour tous les membres de la conversation et le signalement sera traité.",
        confirmLabel: "Supprimer",
        danger: true
      });
      if (!accepted) {
        return;
      }
    }
    setBusy(report.id);
    try {
      await api.admin.reports.decide(report.id, decision);
      toast.success(decision.statut === "rejete" ? "Signalement rejeté" : "Signalement traité");
      list.reload();
    } catch (failure) {
      toast.error(failure.message);
    } finally {
      setBusy(null);
    }
  };

  const disclose = (title) =>
    confirm({
      title,
      message:
        "Cette consultation sera inscrite au journal d'accès et les auteurs concernés en seront informés. Ne l'ouvre que si c'est nécessaire pour traiter le signalement.",
      confirmLabel: "Consulter",
      icon: "lock"
    });

  const openContext = async (report) => {
    if (await disclose("Consulter le contexte ?")) {
      setContext(report);
    }
  };

  const openAttachment = async (report) => {
    if (await disclose("Ouvrir la pièce jointe ?")) {
      window.open(`/api/medias/${report.message.pieceJointe}`, "_blank", "noopener");
    }
  };

  return (
    <div className={styles.panel}>
      {context && <ReportContext report={context} onClose={() => setContext(null)} />}
      <div className={styles.filters} role="tablist" aria-label="Statut">
        {FILTERS.map(([id, label]) => (
          <button
            key={id || "tous"}
            type="button"
            role="tab"
            aria-selected={filter === id}
            className={[styles.filter, filter === id ? styles.filterActive : ""].join(" ")}
            onClick={() => setFilter(id)}
          >
            {label}
          </button>
        ))}
      </div>
      {list.loading && !list.data && <Spinner label="Chargement des signalements" />}
      {list.data && list.data.length === 0 && (
        <EmptyState icon="flag" title={filter === "ouvert" ? "Aucun signalement à traiter" : "Aucun signalement"}>
          Les élèves, parents et personnels peuvent signaler un message ou une personne depuis la messagerie.
        </EmptyState>
      )}
      {list.data && list.data.length > 0 && (
        <ul className={styles.list}>
          {list.data.map((report) => (
            <ReportCard
              key={report.id}
              report={report}
              onDecide={decide}
              onContext={openContext}
              onAttachment={openAttachment}
              busy={busy === report.id}
            />
          ))}
        </ul>
      )}
    </div>
  );
}
