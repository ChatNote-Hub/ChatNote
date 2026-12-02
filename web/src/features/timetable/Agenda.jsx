import { useRef, useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { formatTime, isSameDay, parseIsoDate } from "../../lib/format";
import styles from "./Agenda.module.css";

const SWIPE_DISTANCE = 50;

function initialIndex(days, today) {
  const todayIndex = days.findIndex((day) => isSameDay(parseIsoDate(day.date), today));
  if (todayIndex >= 0) {
    return todayIndex;
  }
  const busy = days.findIndex((day) => day.cours.length > 0);
  return busy >= 0 ? busy : 0;
}

function AgendaLesson({ slot, onShare }) {
  return (
    <li className={styles.item}>
      <span className={styles.times}>
        <b>{formatTime(slot.debut)}</b>
        <span>{formatTime(slot.fin)}</span>
      </span>
      <button
        type="button"
        className={[
          styles.card,
          slot.annule ? styles.canceled : "",
          slot.type === "retenue" ? styles.detention : ""
        ].join(" ")}
        style={{ "--lesson-color": slot.couleur ?? "var(--accent)" }}
        onClick={() => onShare(slot)}
      >
        <span className={styles.cardHead}>
          <span className={styles.subject}>{slot.matiere ?? (slot.type === "retenue" ? "Retenue" : "Cours")}</span>
          <Icon name="share" size={16} />
        </span>
        <span className={styles.meta}>
          {[slot.salles.join(", "), slot.professeurs.join(", ")].filter(Boolean).join(" · ")}
        </span>
        {(slot.evaluation || slot.statut) && (
          <span className={styles.tags}>
            {slot.evaluation && <span className={styles.tag}>Évaluation</span>}
            {slot.statut && <span className={`${styles.tag} ${styles.status}`}>{slot.statut}</span>}
          </span>
        )}
      </button>
    </li>
  );
}

export function Agenda({ days, onShare }) {
  const today = new Date();
  const [index, setIndex] = useState(() => initialIndex(days, today));
  const touch = useRef(null);
  const current = days[Math.min(index, days.length - 1)];

  const onTouchStart = (event) => {
    touch.current = { x: event.touches[0].clientX, y: event.touches[0].clientY };
  };

  const onTouchEnd = (event) => {
    if (!touch.current) {
      return;
    }
    const dx = event.changedTouches[0].clientX - touch.current.x;
    const dy = event.changedTouches[0].clientY - touch.current.y;
    touch.current = null;
    if (Math.abs(dx) > SWIPE_DISTANCE && Math.abs(dx) > Math.abs(dy) * 1.5) {
      setIndex((value) => Math.max(0, Math.min(days.length - 1, value + (dx < 0 ? 1 : -1))));
    }
  };

  return (
    <div className={styles.agenda}>
      <div className={styles.strip} role="tablist" aria-label="Jours de la semaine">
        {days.map((day, position) => {
          const date = parseIsoDate(day.date);
          return (
            <button
              key={day.date}
              type="button"
              role="tab"
              aria-selected={position === index}
              className={[
                styles.day,
                position === index ? styles.daySelected : "",
                isSameDay(date, today) ? styles.dayToday : ""
              ].join(" ")}
              onClick={() => setIndex(position)}
            >
              <span className={styles.dayName}>
                {date.toLocaleDateString("fr-FR", { weekday: "short" }).replace(".", "")}
              </span>
              <span className={styles.dayNumber}>{date.getDate()}</span>
              <span className={styles.dots} aria-hidden="true">
                {day.cours.slice(0, 4).map((slot) => (
                  <i key={slot.debut} style={{ background: slot.couleur ?? "var(--accent)" }} />
                ))}
              </span>
            </button>
          );
        })}
      </div>

      <section className={styles.dayView} onTouchStart={onTouchStart} onTouchEnd={onTouchEnd} key={current.date}>
        <h2 className={styles.dayTitle}>
          {parseIsoDate(current.date).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}
        </h2>
        {current.cours.length === 0 ? (
          <p className={styles.free}>Pas de cours ce jour-là.</p>
        ) : (
          <ol className={styles.list}>
            {current.cours.map((slot) => (
              <AgendaLesson key={`${slot.debut}-${slot.matiere}`} slot={slot} onShare={onShare} />
            ))}
          </ol>
        )}
      </section>
    </div>
  );
}
