import { api } from "../../api/endpoints";
import { useResource } from "../../hooks/useResource";
import { Spinner } from "../../components/ui/Spinner";
import styles from "./SchoolLifePage.module.css";

function dayTitle(iso) {
  const date = new Date(`${iso}T12:00:00`);
  const today = new Date();
  const tomorrow = new Date();
  tomorrow.setDate(today.getDate() + 1);
  if (date.toDateString() === today.toDateString()) {
    return "Aujourd'hui";
  }
  if (date.toDateString() === tomorrow.toDateString()) {
    return "Demain";
  }
  const label = date.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function MenuDay({ day, compact = false }) {
  const meal = day.repas[0];
  return (
    <article className={[styles.menu, compact ? styles.menuCompact : ""].join(" ")}>
      {!compact && <h3 className={styles.menuDay}>{dayTitle(day.date)}</h3>}
      <dl className={styles.courses}>
        {meal.plats.map((course) => (
          <div key={course.nom} className={styles.course}>
            <dt>{course.nom}</dt>
            <dd>
              {course.aliments.map((dish, index) => (
                <span key={`${dish.nom}-${index}`}>
                  {dish.nom}
                  {dish.labels.length > 0 && <small title={dish.labels.join(", ")}> · {dish.labels[0]}</small>}
                  {index < course.aliments.length - 1 && <span className={styles.or}> ou </span>}
                </span>
              ))}
            </dd>
          </div>
        ))}
      </dl>
    </article>
  );
}

export function CanteenMenu({ limit = 3 }) {
  const menus = useResource(() => api.canteen(), []);
  if (menus.loading && !menus.data) {
    return <Spinner label="Chargement du menu" />;
  }
  const days = menus.data?.jours ?? [];
  if (menus.error || days.length === 0) {
    return <p className={styles.empty}>Pas de menu publié pour les prochains jours.</p>;
  }
  return (
    <div className={styles.menus}>
      {days.slice(0, limit).map((day) => (
        <MenuDay key={day.date} day={day} />
      ))}
    </div>
  );
}
