import { useMemo, useState } from "react";
import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { MOBILE_QUERY, useMediaQuery } from "../../hooks/useMediaQuery";
import { EmptyState } from "../../components/ui/EmptyState";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { addDays, formatTime, isSameDay, mondayOf, parseIsoDate, toIsoDate } from "../../lib/format";
import { toDaysSnapshot, toLessonSnapshot } from "../../lib/lessons";
import { ShareDialog } from "../messaging/compose/ShareDialog";
import { Agenda } from "./Agenda";
import { ChildSwitcher } from "../family/ChildSwitcher";
import { useChild } from "../family/ChildContext";
import styles from "./TimetablePage.module.css";

const DAYS_SHOWN = 6;
const DEFAULT_START_HOUR = 8;
const DEFAULT_END_HOUR = 17;
const HOUR_HEIGHT = 56;

function hourOf(value) {
  const date = new Date(value);
  return date.getHours() + date.getMinutes() / 60;
}

function hourBounds(days) {
  const slots = days.flatMap((day) => day.cours);
  if (slots.length === 0) {
    return [DEFAULT_START_HOUR, DEFAULT_END_HOUR];
  }
  const start = Math.min(DEFAULT_START_HOUR, ...slots.map((slot) => Math.floor(hourOf(slot.debut))));
  const end = Math.max(DEFAULT_END_HOUR, ...slots.map((slot) => Math.ceil(hourOf(slot.fin))));
  return [start, end];
}

function weekLabel(monday) {
  const friday = addDays(monday, 4);
  const options = { day: "numeric", month: "long" };
  return `Semaine du ${monday.toLocaleDateString("fr-FR", options)} au ${friday.toLocaleDateString("fr-FR", options)}`;
}

function Lesson({ slot, startHour, onShare }) {
  const top = (hourOf(slot.debut) - startHour) * HOUR_HEIGHT;
  const duration = hourOf(slot.fin) - hourOf(slot.debut);
  const height = Math.max(duration * HOUR_HEIGHT - 4, 28);
  return (
    <button
      type="button"
      onClick={() => onShare(slot)}
      title="Partager ce cours"
      className={[
        styles.lesson,
        duration < 1.5 ? styles.compact : "",
        slot.annule ? styles.canceled : "",
        slot.type === "retenue" ? styles.detention : ""
      ].join(" ")}
      style={{ top, height, "--lesson-color": slot.couleur ?? "var(--accent)" }}
    >
      <header className={styles.lessonHeader}>
        <span className={styles.lessonSubject}>{slot.matiere ?? (slot.type === "retenue" ? "Retenue" : "Cours")}</span>
        {slot.evaluation && <span className={styles.tag}>Évaluation</span>}
      </header>
      <span className={styles.lessonTime}>
        {formatTime(slot.debut)} – {formatTime(slot.fin)}
        {slot.salles.length > 0 && ` · ${slot.salles.join(", ")}`}
      </span>
      {slot.professeurs.length > 0 && <span className={styles.lessonMeta}>{slot.professeurs.join(", ")}</span>}
      {slot.statut && <span className={styles.status}>{slot.statut}</span>}
      <span className={styles.shareHint} aria-hidden="true">
        <Icon name="share" size={13} />
      </span>
    </button>
  );
}

export function TimetablePage() {
  const [monday, setMonday] = useState(() => mondayOf(new Date()));
  const start = toIsoDate(monday);
  const { child } = useChild();
  const childId = child?.id;
  const timetable = useResource(() => api.timetable(start, DAYS_SHOWN, childId), [start, childId]);
  const [sharing, setSharing] = useState(null);
  const mobile = useMediaQuery(MOBILE_QUERY);
  const shareLesson = (lesson) =>
    setSharing({ title: "Partager ce cours", message: { type: "cours", cours: toLessonSnapshot(lesson) } });

  const days = useMemo(() => {
    const all = timetable.data?.jours ?? [];
    return all.filter((day, index) => index < 5 || day.cours.length > 0);
  }, [timetable.data]);

  const [startHour, endHour] = hourBounds(days);
  const hours = Array.from({ length: endHour - startHour }, (_, index) => startHour + index);
  const today = new Date();
  const isEmpty = days.every((day) => day.cours.length === 0);

  return (
    <div className={styles.page}>
      <header className={styles.toolbar}>
        <div>
          <h1 className={styles.title}>
            {child ? `Emploi du temps de ${child.nom.split(" ")[0]}` : "Emploi du temps"}
          </h1>
          <p className={styles.subtitle}>
            {weekLabel(monday)}
            {timetable.data?.source === "demo" && <span className={styles.badge}>Démo</span>}
            {timetable.data?.source === "pronote" && <span className={styles.badge}>PRONOTE</span>}
          </p>
        </div>
        <div className={styles.controls}>
          <button
            className="btn btn-ghost"
            type="button"
            disabled={isEmpty}
            onClick={() =>
              setSharing({
                title: "Partager la semaine",
                message: { type: "emploi_du_temps", jours: toDaysSnapshot(timetable.data.jours) }
              })
            }
          >
            <Icon name="share" size={16} />
            <span className={styles.shareLabel}>Partager</span>
          </button>
          <button className="btn btn-ghost btn-icon" type="button" onClick={() => setMonday(addDays(monday, -7))}>
            <Icon name="chevronLeft" />
            <span className="visually-hidden">Semaine précédente</span>
          </button>
          <button className="btn btn-ghost" type="button" onClick={() => setMonday(mondayOf(new Date()))}>
            Cette semaine
          </button>
          <button className="btn btn-ghost btn-icon" type="button" onClick={() => setMonday(addDays(monday, 7))}>
            <Icon name="chevronRight" />
            <span className="visually-hidden">Semaine suivante</span>
          </button>
        </div>
      </header>

      <ChildSwitcher />

      {timetable.loading && !timetable.data && <Spinner label="Chargement de l'emploi du temps" />}

      {timetable.error && (
        <EmptyState
          icon="alert"
          title="Emploi du temps indisponible"
          action={
            <button className="btn btn-ghost" type="button" onClick={timetable.reload}>
              Réessayer
            </button>
          }
        >
          {timetable.error.message}
        </EmptyState>
      )}

      {timetable.data && !timetable.error && isEmpty && (
        <EmptyState icon="calendar" title="Aucun cours cette semaine">
          Rien n'est prévu entre ces dates.
        </EmptyState>
      )}

      {timetable.data && !timetable.error && !isEmpty && mobile && (
        <Agenda key={start} days={days} onShare={shareLesson} />
      )}

      {timetable.data && !timetable.error && !isEmpty && !mobile && (
        <div className={styles.scroller} data-loading={timetable.loading}>
          <div className={styles.grid} style={{ "--days": days.length }}>
            <div className={styles.corner} />
            {days.map((day) => {
              const date = parseIsoDate(day.date);
              return (
                <div
                  key={day.date}
                  className={[styles.dayHeader, isSameDay(date, today) ? styles.today : ""].join(" ")}
                >
                  <span className={styles.dayName}>{date.toLocaleDateString("fr-FR", { weekday: "long" })}</span>
                  <span className={styles.dayNumber}>{date.getDate()}</span>
                </div>
              );
            })}

            <div className={styles.gutter} style={{ height: hours.length * HOUR_HEIGHT }}>
              {hours.map((hour) => (
                <span key={hour} className={styles.hour} style={{ top: (hour - startHour) * HOUR_HEIGHT }}>
                  {hour}h
                </span>
              ))}
            </div>
            {days.map((day) => (
              <div
                key={day.date}
                className={styles.column}
                style={{ height: hours.length * HOUR_HEIGHT, "--hour": `${HOUR_HEIGHT}px` }}
              >
                {day.cours.length === 0 && <span className={styles.free}>Pas de cours</span>}
                {day.cours.map((slot) => (
                  <Lesson
                    key={`${slot.debut}-${slot.matiere}`}
                    slot={slot}
                    startHour={startHour}
                    onShare={shareLesson}
                  />
                ))}
              </div>
            ))}
          </div>
        </div>
      )}
      {sharing && <ShareDialog title={sharing.title} message={sharing.message} onClose={() => setSharing(null)} />}
    </div>
  );
}
