import { useMemo, useState } from "react";
import { api } from "../../api/endpoints";
import { useRealtimeEvent } from "../../context/RealtimeContext";
import { useResource } from "../../hooks/useResource";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { ChildSwitcher } from "../family/ChildSwitcher";
import { useChild } from "../family/ChildContext";
import styles from "./GradesPage.module.css";

function formatNumber(value) {
  return Number.isInteger(value) ? String(value) : value.toFixed(2).replace(/0$/, "").replace(".", ",");
}

function Value({ value, out }) {
  if (!value || value.valeur === null || value.valeur === undefined) {
    return <span className={styles.status}>{value?.statut ?? "—"}</span>;
  }
  return (
    <>
      {formatNumber(value.valeur)}
      {out && <small>/{formatNumber(out)}</small>}
    </>
  );
}

function on20(value, out = 20) {
  return value?.valeur === null || value?.valeur === undefined ? null : (value.valeur / out) * 20;
}

function tone(score) {
  if (score === null) {
    return "neutral";
  }
  if (score >= 14) {
    return "good";
  }
  if (score >= 10) {
    return "fair";
  }
  return "low";
}

function formatDay(iso) {
  return iso ? new Date(`${iso}T12:00:00`).toLocaleDateString("fr-FR", { day: "numeric", month: "short" }) : "";
}

function Summary({ data }) {
  const student = on20(data.moyenne);
  const classAverage = on20(data.moyenneClasse);
  const gap = student !== null && classAverage !== null ? student - classAverage : null;
  return (
    <section className={styles.summary} data-tone={tone(student)}>
      <p className={styles.summaryLabel}>Moyenne générale</p>
      <p className={styles.summaryValue}>
        <Value value={data.moyenne} />
        {student !== null && <small>/20</small>}
      </p>
      <p className={styles.summaryMeta}>
        {classAverage !== null && (
          <>
            Classe <b>{formatNumber(Math.round(classAverage * 100) / 100)}</b>
          </>
        )}
        {gap !== null && (
          <span className={styles.gap} data-up={gap >= 0}>
            <Icon name={gap >= 0 ? "chevronRight" : "chevronLeft"} size={14} />
            {gap >= 0 ? "+" : ""}
            {formatNumber(Math.round(gap * 10) / 10)} pt
          </span>
        )}
      </p>
    </section>
  );
}

function SubjectRow({ subject }) {
  const student = on20(subject.moyenne, subject.sur);
  const classAverage = on20(subject.moyenneClasse, subject.sur);
  return (
    <li className={styles.subject} style={{ "--subject-color": subject.couleur ?? "var(--accent)" }}>
      <div className={styles.subjectHead}>
        <span className={styles.subjectName}>{subject.nom}</span>
        <span className={styles.subjectValue} data-tone={tone(student)}>
          <Value value={subject.moyenne} />
        </span>
      </div>
      <div
        className={styles.track}
        role="img"
        aria-label={`Moyenne ${student === null ? "non notée" : formatNumber(Math.round(student * 100) / 100)}, classe ${
          classAverage === null ? "inconnue" : formatNumber(Math.round(classAverage * 100) / 100)
        } sur 20`}
      >
        {student !== null && <span className={styles.fill} style={{ width: `${(student / 20) * 100}%` }} />}
        {classAverage !== null && <span className={styles.marker} style={{ left: `${(classAverage / 20) * 100}%` }} />}
      </div>
      <p className={styles.subjectMeta}>
        Classe <Value value={subject.moyenneClasse} /> · min <Value value={subject.min} /> · max{" "}
        <Value value={subject.max} />
      </p>
    </li>
  );
}

function GradeRow({ grade, fresh }) {
  const score = on20(grade.note, grade.sur);
  return (
    <li className={styles.grade} style={{ "--subject-color": grade.couleur ?? "var(--accent)" }}>
      <span className={styles.gradeValue} data-tone={tone(score)}>
        <Value value={grade.note} out={grade.sur} />
      </span>
      <span className={styles.gradeBody}>
        <span className={styles.gradeHead}>
          <b>{grade.matiere}</b>
          {fresh && <span className={styles.fresh}>Nouveau</span>}
        </span>
        <span className={styles.gradeComment}>{grade.commentaire || "Évaluation"}</span>
        <span className={styles.gradeMeta}>
          {formatDay(grade.date)}
          {grade.coefficient !== 1 && ` · coef. ${formatNumber(grade.coefficient)}`}
          {grade.moyenneClasse?.valeur !== null && grade.moyenneClasse?.valeur !== undefined && (
            <>
              {" "}
              · classe <Value value={grade.moyenneClasse} />
            </>
          )}
        </span>
      </span>
    </li>
  );
}

export function GradesPage() {
  const { child } = useChild();
  const childId = child?.id;
  const [period, setPeriod] = useState(null);
  const [view, setView] = useState("matieres");
  const grades = useResource(() => api.grades(period, childId), [period, childId]);

  useRealtimeEvent(
    (event) => {
      if (event.type === "notes") {
        grades.reload();
      }
    },
    [grades.reload]
  );

  const data = grades.data;
  const fresh = useMemo(() => new Set(data?.nouvelles ?? []), [data]);

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{child ? `Notes de ${child.nom.split(" ")[0]}` : "Notes"}</h1>
          <p className={styles.subtitle}>
            {data?.source === "demo" && <span className={styles.badge}>Démo</span>}
            {data?.source === "pronote" && <span className={styles.badge}>PRONOTE</span>}
            {fresh.size > 0 && (
              <span className={styles.freshCount}>
                {fresh.size} nouvelle{fresh.size > 1 ? "s" : ""} note{fresh.size > 1 ? "s" : ""}
              </span>
            )}
          </p>
        </div>
        {data?.periodes?.length > 1 && (
          <div className={styles.periods} role="tablist" aria-label="Période">
            {data.periodes.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={data.periode === item.id}
                className={[styles.period, data.periode === item.id ? styles.periodActive : ""].join(" ")}
                onClick={() => setPeriod(item.id)}
              >
                {item.nom}
              </button>
            ))}
          </div>
        )}
      </header>

      <ChildSwitcher />

      {grades.loading && !data && <Spinner label="Chargement des notes" />}
      {grades.error && (
        <EmptyState
          icon="alert"
          title="Notes indisponibles"
          action={
            <button className="btn btn-ghost" type="button" onClick={grades.reload}>
              Réessayer
            </button>
          }
        >
          {grades.error.message}
        </EmptyState>
      )}

      {data && !grades.error && data.notes.length === 0 && (
        <EmptyState icon="star" title="Pas encore de note">
          Aucune note n'a été publiée sur cette période.
        </EmptyState>
      )}

      {data && !grades.error && data.notes.length > 0 && (
        <div className={styles.layout} data-loading={grades.loading}>
          <Summary data={data} />

          <div className={styles.switch} role="tablist" aria-label="Affichage">
            <button
              type="button"
              role="tab"
              aria-selected={view === "matieres"}
              className={[styles.switchItem, view === "matieres" ? styles.switchActive : ""].join(" ")}
              onClick={() => setView("matieres")}
            >
              Par matière
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === "notes"}
              className={[styles.switchItem, view === "notes" ? styles.switchActive : ""].join(" ")}
              onClick={() => setView("notes")}
            >
              Dernières notes
            </button>
          </div>

          {view === "matieres" ? (
            <ul className={styles.subjects}>
              {data.matieres.map((subject) => (
                <SubjectRow key={subject.nom} subject={subject} />
              ))}
            </ul>
          ) : (
            <ul className={styles.grades}>
              {data.notes.map((grade) => (
                <GradeRow key={grade.id} grade={grade} fresh={fresh.has(grade.id)} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
