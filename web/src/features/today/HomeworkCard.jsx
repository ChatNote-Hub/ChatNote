import { api } from "../../api/endpoints";
import { useToast } from "../../components/feedback/ToastContext";
import { Icon } from "../../components/ui/Icon";
import { Card } from "./Card";
import { relativeDay } from "./dates";
import styles from "./TodayPage.module.css";

export function HomeworkCard({ resource, today, canCheck }) {
  const toast = useToast();
  const items = (resource.data?.devoirs ?? []).filter((item) => item.pourLe > today);
  const due = items.length
    ? items.reduce((first, item) => (item.pourLe < first ? item.pourLe : first), items[0].pourLe)
    : null;
  const list = items.filter((item) => item.pourLe === due);
  const left = list.filter((item) => !item.fait).length;

  const toggle = (item) => {
    const fait = !item.fait;
    const apply = (value) =>
      resource.setData((data) => ({
        ...data,
        devoirs: data.devoirs.map((entry) => (entry.id === item.id ? { ...entry, fait: value } : entry))
      }));
    apply(fait);
    api.homework.setDone(item.id, fait).catch((failure) => {
      apply(!fait);
      toast.error("Devoir non mis à jour", { body: failure.message });
    });
  };

  const title = due ? `Pour ${relativeDay(due, today).toLowerCase()}` : "Devoirs";

  return (
    <Card title={title} to="/devoirs">
      {!due && <p className={styles.quiet}>{resource.loading ? "Chargement…" : "Aucun devoir à venir."}</p>}
      {due && (
        <>
          <p className={styles.progress}>{left === 0 ? "Tout est fait." : `${left} sur ${list.length} à faire`}</p>
          <ul className={styles.homework}>
            {list.map((item) => (
              <li key={item.id} className={styles.task} data-done={item.fait}>
                {canCheck ? (
                  <button
                    type="button"
                    className={styles.check}
                    role="checkbox"
                    aria-checked={item.fait}
                    aria-label={`${item.matiere} fait`}
                    onClick={() => toggle(item)}
                  >
                    {item.fait && <Icon name="check" size={14} strokeWidth={2.5} />}
                  </button>
                ) : (
                  <span className={styles.check} data-static="true">
                    {item.fait && <Icon name="check" size={14} strokeWidth={2.5} />}
                  </span>
                )}
                <span className={styles.taskBody}>
                  <b>{item.matiere}</b>
                  <span>{item.description}</span>
                </span>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  );
}
