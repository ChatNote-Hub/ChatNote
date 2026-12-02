import { useMemo, useState } from "react";
import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { addDays, toIsoDate } from "../../lib/format";
import { dueLabel, groupByDue, toHomeworkSnapshot } from "../../lib/homework";
import { readStored, writeStored } from "../../lib/storage";
import { ShareDialog } from "../messaging/compose/ShareDialog";
import { ChildSwitcher } from "../family/ChildSwitcher";
import { useChild } from "../family/ChildContext";
import { HomeworkMeta } from "../messaging/rich/HomeworkCard";
import styles from "./HomeworkPage.module.css";

const RANGE_DAYS = 14;

function HomeworkItem({ item, onToggle, onShare, readOnly }) {
  const [expanded, setExpanded] = useState(false);
  const long = item.description.length > 220 || item.description.split("\n").length > 4;

  return (
    <li
      className={[styles.item, item.fait ? styles.done : ""].join(" ")}
      style={{ "--subject-color": item.couleur ?? "var(--accent)" }}
    >
      {readOnly ? (
        <span
          className={`${styles.check} ${styles.checkStatic}`}
          role="img"
          aria-label={item.fait ? "Fait" : "À faire"}
        >
          {item.fait && <Icon name="check" size={14} strokeWidth={3} />}
        </span>
      ) : (
        <button
          type="button"
          className={styles.check}
          onClick={() => onToggle(item)}
          aria-pressed={item.fait}
          aria-label={item.fait ? "Marquer comme à faire" : "Marquer comme fait"}
        >
          {item.fait && <Icon name="check" size={14} strokeWidth={3} />}
        </button>
      )}
      <div className={styles.body}>
        <div className={styles.header}>
          <h3 className={styles.subject}>{item.matiere ?? "Devoir"}</h3>
          <button type="button" className={styles.share} onClick={() => onShare(item)} title="Partager ce devoir">
            <Icon name="share" size={15} />
            <span className="visually-hidden">Partager ce devoir</span>
          </button>
        </div>
        {item.description && (
          <p className={[styles.description, long && !expanded ? styles.clamped : ""].join(" ")}>{item.description}</p>
        )}
        {long && (
          <button type="button" className={styles.more} onClick={() => setExpanded(!expanded)}>
            {expanded ? "Réduire" : "Lire la suite"}
          </button>
        )}
        <HomeworkMeta homework={item} />
        {(item.liens.length > 0 || item.fichiers.length > 0) && (
          <ul className={styles.attachments}>
            {item.liens.map((link) => (
              <li key={link.url}>
                <a href={link.url} target="_blank" rel="noopener noreferrer">
                  <Icon name="link" size={14} />
                  {link.nom || link.url}
                </a>
              </li>
            ))}
            {item.fichiers.map((file) => (
              <li key={file.id}>
                <a href={`/api/devoirs/fichier?id=${encodeURIComponent(file.id)}`} download={file.nom}>
                  <Icon name="download" size={14} />
                  {file.nom}
                </a>
              </li>
            ))}
          </ul>
        )}
      </div>
    </li>
  );
}

export function HomeworkPage() {
  const [start, setStart] = useState(() => new Date());
  const [hideDone, setHideDone] = useState(() => readStored("hideDoneHomework", false));
  const [sharing, setSharing] = useState(null);
  const [error, setError] = useState(null);
  const from = toIsoDate(start);
  const { child } = useChild();
  const childId = child?.id;
  const homework = useResource(() => api.homework.list(from, RANGE_DAYS, childId), [from, childId]);

  const items = homework.data?.devoirs ?? [];
  const visible = useMemo(() => (hideDone ? items.filter((item) => !item.fait) : items), [items, hideDone]);
  const groups = groupByDue(visible);
  const doneCount = items.filter((item) => item.fait).length;

  const toggle = async (item) => {
    setError(null);
    homework.setData((data) => ({
      ...data,
      devoirs: data.devoirs.map((entry) => (entry.id === item.id ? { ...entry, fait: !item.fait } : entry))
    }));
    try {
      await api.homework.setDone(item.id, !item.fait);
    } catch (failure) {
      setError(failure.message);
      homework.setData((data) => ({
        ...data,
        devoirs: data.devoirs.map((entry) => (entry.id === item.id ? { ...entry, fait: item.fait } : entry))
      }));
    }
  };

  const toggleHideDone = () => {
    writeStored("hideDoneHomework", !hideDone);
    setHideDone(!hideDone);
  };

  const rangeLabel = `Du ${start.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} au ${addDays(
    start,
    RANGE_DAYS - 1
  ).toLocaleDateString("fr-FR", { day: "numeric", month: "long" })}`;

  return (
    <div className={styles.page}>
      <header className={styles.toolbar}>
        <div>
          <h1 className={styles.title}>{child ? `Devoirs de ${child.nom.split(" ")[0]}` : "Devoirs"}</h1>
          <p className={styles.subtitle}>
            {rangeLabel}
            {homework.data?.source === "demo" && <span className={styles.badge}>Démo</span>}
            {homework.data?.source === "pronote" && <span className={styles.badge}>PRONOTE</span>}
          </p>
        </div>
        <div className={styles.controls}>
          <label className={styles.switch}>
            <input type="checkbox" checked={hideDone} onChange={toggleHideDone} />
            Masquer les devoirs faits
          </label>
          <button className="btn btn-ghost btn-icon" type="button" onClick={() => setStart(addDays(start, -7))}>
            <Icon name="chevronLeft" />
            <span className="visually-hidden">Semaine précédente</span>
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setStart(new Date())}>
            Aujourd'hui
          </button>
          <button className="btn btn-ghost btn-icon" type="button" onClick={() => setStart(addDays(start, 7))}>
            <Icon name="chevronRight" />
            <span className="visually-hidden">Semaine suivante</span>
          </button>
        </div>
      </header>

      <ChildSwitcher />

      {items.length > 0 && (
        <div className={styles.progress} aria-label={`${doneCount} devoirs faits sur ${items.length}`}>
          <span className={styles.progressBar}>
            <span style={{ width: `${Math.round((doneCount / items.length) * 100)}%` }} />
          </span>
          <span className={styles.progressText}>
            {doneCount} / {items.length} faits
          </span>
        </div>
      )}

      {error && <p className={styles.error}>{error}</p>}
      {homework.loading && !homework.data && <Spinner label="Chargement des devoirs" />}
      {homework.error && (
        <EmptyState
          icon="alert"
          title="Devoirs indisponibles"
          action={
            <button className="btn btn-ghost" type="button" onClick={homework.reload}>
              Réessayer
            </button>
          }
        >
          {homework.error.message}
        </EmptyState>
      )}
      {homework.data && !homework.error && visible.length === 0 && (
        <EmptyState icon="book" title={items.length ? "Tout est fait !" : "Aucun devoir"}>
          {items.length ? "Bravo, il ne reste rien sur cette période." : "Rien n'est prévu sur cette période."}
        </EmptyState>
      )}

      <div className={styles.groups}>
        {groups.map((group) => (
          <section key={group.date} className={styles.group}>
            <h2 className={styles.groupTitle}>{dueLabel(group.date)}</h2>
            <ul className={styles.list}>
              {group.items.map((item) => (
                <HomeworkItem
                  key={item.id}
                  item={item}
                  readOnly={Boolean(child)}
                  onToggle={toggle}
                  onShare={(entry) =>
                    setSharing({
                      title: "Partager ce devoir",
                      message: { type: "devoir", devoir: toHomeworkSnapshot(entry) }
                    })
                  }
                />
              ))}
            </ul>
          </section>
        ))}
      </div>

      {sharing && <ShareDialog title={sharing.title} message={sharing.message} onClose={() => setSharing(null)} />}
    </div>
  );
}
