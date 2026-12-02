import { useState } from "react";
import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { ChildSwitcher } from "../family/ChildSwitcher";
import { useChild } from "../family/ChildContext";
import { CanteenMenu } from "./CanteenMenu";
import styles from "./SchoolLifePage.module.css";

const KINDS = {
  absence: { label: "Absence", icon: "user", tone: "peach" },
  retard: { label: "Retard", icon: "clock", tone: "butter" },
  sanction: { label: "Sanction", icon: "alert", tone: "blush" },
  dispense: { label: "Dispense", icon: "shield", tone: "sky" },
  autre: { label: "Événement", icon: "calendar", tone: "lilac" }
};

function formatDay(iso, withTime = true) {
  if (!iso) {
    return "";
  }
  const date = new Date(iso);
  const day = date.toLocaleDateString("fr-FR", { weekday: "short", day: "numeric", month: "short" });
  const time = date.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" });
  return withTime && time !== "00:00" ? `${day} · ${time}` : day;
}

function span(event) {
  if (!event.fin) {
    return formatDay(event.debut);
  }
  const start = new Date(event.debut);
  const end = new Date(event.fin);
  if (start.toDateString() === end.toDateString()) {
    return `${formatDay(event.debut)} – ${end.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`;
  }
  return `Du ${formatDay(event.debut, false)} au ${formatDay(event.fin, false)}`;
}

function Summary({ resume }) {
  const tiles = [
    {
      tone: "peach",
      value: resume.absences,
      label: `absence${resume.absences > 1 ? "s" : ""}`,
      meta: [
        resume.heures,
        resume.absencesNonJustifiees ? `${resume.absencesNonJustifiees} à justifier` : "toutes justifiées"
      ]
        .filter(Boolean)
        .join(" · ")
    },
    {
      tone: "butter",
      value: resume.retards,
      label: `retard${resume.retards > 1 ? "s" : ""}`,
      meta: resume.retardsNonJustifies
        ? `${resume.retardsNonJustifies} non justifié${resume.retardsNonJustifies > 1 ? "s" : ""}`
        : ""
    },
    { tone: "blush", value: resume.sanctions, label: `sanction${resume.sanctions > 1 ? "s" : ""}`, meta: "" }
  ];
  return (
    <div className={styles.tiles}>
      {tiles.map((tile) => (
        <div key={tile.label} className={styles.tile} data-tone={tile.tone}>
          <span className={styles.tileValue}>{tile.value}</span>
          <span className={styles.tileLabel}>{tile.label}</span>
          {tile.meta && <span className={styles.tileMeta}>{tile.meta}</span>}
        </div>
      ))}
    </div>
  );
}

function EventRow({ event }) {
  const kind = KINDS[event.type] ?? KINDS.autre;
  const pending = event.justifie === false;
  return (
    <li className={styles.event}>
      <span className={styles.eventIcon} data-tone={kind.tone}>
        <Icon name={kind.icon} size={18} />
      </span>
      <div className={styles.eventBody}>
        <div className={styles.eventHead}>
          <b>{event.titre || kind.label}</b>
          {event.titre && <span className={styles.kind}>{kind.label}</span>}
          {event.justifie !== null && event.justifie !== undefined && (
            <span className={styles.badge} data-pending={pending}>
              {pending ? "À justifier" : "Justifié"}
            </span>
          )}
        </div>
        <span className={styles.eventWhen}>
          {span(event)}
          {event.heures && ` · ${event.heures}`}
          {event.minutes ? ` · ${event.minutes} min` : ""}
        </span>
        {event.motifs.length > 0 && <span className={styles.eventReasons}>{event.motifs.join(", ")}</span>}
        {event.detail && <span className={styles.eventDetail}>{event.detail}</span>}
      </div>
    </li>
  );
}

export function SchoolLifePage() {
  const { child } = useChild();
  const childId = child?.id;
  const [period, setPeriod] = useState(null);
  const data = useResource(() => api.schoolLife(period, childId), [period, childId]);
  const view = data.data;

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <div>
          <h1 className={styles.title}>{child ? `Vie scolaire de ${child.nom.split(" ")[0]}` : "Vie scolaire"}</h1>
          {view?.source === "demo" && <span className={styles.demo}>Démo</span>}
        </div>
        {view?.periodes?.length > 1 && (
          <div className={styles.periods} role="tablist" aria-label="Période">
            {view.periodes.map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={view.periode === item.id}
                className={[styles.period, view.periode === item.id ? styles.periodActive : ""].join(" ")}
                onClick={() => setPeriod(item.id)}
              >
                {item.nom}
              </button>
            ))}
          </div>
        )}
      </header>

      <ChildSwitcher />

      {data.loading && !view && <Spinner label="Chargement de la vie scolaire" />}
      {data.error && (
        <EmptyState
          icon="alert"
          title="Vie scolaire indisponible"
          action={
            <button className="btn btn-ghost" type="button" onClick={data.reload}>
              Réessayer
            </button>
          }
        >
          {data.error.message}
        </EmptyState>
      )}

      {view && !data.error && (
        <div className={styles.layout}>
          <section className={styles.column}>
            {view.resume && <Summary resume={view.resume} />}
            {view.evenements.length === 0 ? (
              <p className={styles.empty}>Rien à signaler sur cette période.</p>
            ) : (
              <ul className={styles.events}>
                {view.evenements.map((event) => (
                  <EventRow key={event.id} event={event} />
                ))}
              </ul>
            )}
          </section>
          <section className={styles.column}>
            <h2 className={styles.sectionTitle}>Cantine</h2>
            <CanteenMenu />
          </section>
        </div>
      )}
    </div>
  );
}
