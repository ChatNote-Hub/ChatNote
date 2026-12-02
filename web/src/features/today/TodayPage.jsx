import { Link } from "react-router-dom";
import { api } from "../../api/endpoints";
import { useAuth } from "../../context/AuthContext";
import { useConversations } from "../../context/ConversationsContext";
import { useRealtimeEvent } from "../../context/RealtimeContext";
import { useResource } from "../../hooks/useResource";
import { Icon } from "../../components/ui/Icon";
import { ChildSwitcher } from "../family/ChildSwitcher";
import { useChild } from "../family/ChildContext";
import { MenuDay } from "../school-life/CanteenMenu";
import { Card } from "./Card";
import { HomeworkCard } from "./HomeworkCard";
import { NextLesson } from "./NextLesson";
import { dayLabel, isoDay, timeLabel } from "./dates";
import styles from "./TodayPage.module.css";

const REFRESH = {
  notes: "grades",
  devoirs: "homework",
  emploi_du_temps: "timetable",
  vie_scolaire: "schoolLife"
};

function gradeText(grade) {
  if (grade.note.valeur === null) {
    return grade.note.statut ?? "—";
  }
  return `${String(grade.note.valeur).replace(".", ",")}/${grade.sur}`;
}

function Schedule({ lessons, now }) {
  if (lessons.length === 0) {
    return <p className={styles.quiet}>Pas de cours aujourd'hui.</p>;
  }
  return (
    <ol className={styles.schedule}>
      {lessons.map((lesson) => (
        <li
          key={`${lesson.debut}-${lesson.matiere}`}
          className={styles.slot}
          data-past={new Date(lesson.fin) < now}
          data-canceled={lesson.annule}
          style={{ "--lesson-color": lesson.couleur ?? "var(--accent)" }}
        >
          <span className={styles.slotTime}>{timeLabel(lesson.debut)}</span>
          <span className={styles.slotBody}>
            <b>{lesson.matiere}</b>
            <small>{lesson.annule ? lesson.statut || "Annulé" : lesson.salles.join(", ")}</small>
          </span>
        </li>
      ))}
    </ol>
  );
}

function Grades({ data }) {
  const latest = [...(data?.notes ?? [])].sort((a, b) => (b.date ?? "").localeCompare(a.date ?? "")).slice(0, 3);
  if (latest.length === 0) {
    return <p className={styles.quiet}>Aucune note pour l'instant.</p>;
  }
  return (
    <ul className={styles.grades}>
      {latest.map((grade) => (
        <li key={grade.id} className={styles.grade}>
          <span className={styles.gradeDot} style={{ background: grade.couleur ?? "var(--accent)" }} />
          <span className={styles.gradeBody}>
            <b>{grade.matiere}</b>
            <small>{[grade.date && dayLabel(grade.date), grade.commentaire].filter(Boolean).join(" · ")}</small>
          </span>
          <span className={styles.gradeValue}>{gradeText(grade)}</span>
        </li>
      ))}
      {data?.moyenne?.valeur !== null && data?.moyenne?.valeur !== undefined && (
        <li className={styles.average}>
          Moyenne générale <b>{String(data.moyenne.valeur).replace(".", ",")}</b>
        </li>
      )}
    </ul>
  );
}

function Tiles({ unread, resume }) {
  const pending = resume ? resume.absencesNonJustifiees + resume.retardsNonJustifies : 0;
  return (
    <div className={styles.tiles}>
      <Link to="/messagerie" className={styles.tile} data-tone="sky">
        <Icon name="chat" size={20} />
        <span className={styles.tileValue}>{unread}</span>
        <span className={styles.tileLabel}>{unread > 1 ? "messages non lus" : "message non lu"}</span>
      </Link>
      <Link to="/vie-scolaire" className={styles.tile} data-tone={pending ? "peach" : "mint"}>
        <Icon name="shield" size={20} />
        <span className={styles.tileValue}>{resume ? resume.absences + resume.retards : "—"}</span>
        <span className={styles.tileLabel}>
          {pending ? `absences et retards · ${pending} à justifier` : "absences et retards"}
        </span>
      </Link>
    </div>
  );
}

function Canteen({ data, today }) {
  const day = data?.jours?.find((item) => item.date === today);
  if (!day) {
    return <p className={styles.quiet}>Pas de menu publié aujourd'hui.</p>;
  }
  return <MenuDay day={day} compact />;
}

export function TodayPage() {
  const { user } = useAuth();
  const { unreadTotal } = useConversations();
  const { child } = useChild();
  const childId = child?.id;
  const now = new Date();
  const today = isoDay(now);

  const resources = {
    timetable: useResource(() => api.timetable(today, 7, childId), [today, childId]),
    homework: useResource(() => api.homework.list(today, 8, childId), [today, childId]),
    grades: useResource(() => api.grades(null, childId, true), [childId]),
    schoolLife: useResource(() => api.schoolLife(null, childId), [childId]),
    canteen: useResource(() => api.canteen(today), [today])
  };

  useRealtimeEvent((event) => {
    const key = REFRESH[event.type];
    if (key) {
      resources[key].reload();
    }
  }, []);

  const days = resources.timetable.data?.jours ?? [];
  const lessons = (days.find((day) => day.date === today)?.cours ?? []).filter((slot) => slot.type === "cours");
  const firstName = (child?.nom ?? user.nom).split(" ")[0];
  const greeting = now.getHours() >= 18 ? "Bonsoir" : "Bonjour";

  return (
    <div className={styles.page}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{dayLabel(today, true)}</p>
        <h1 className={styles.title}>{child ? `La journée de ${firstName}` : `${greeting} ${firstName}`}</h1>
      </header>

      <ChildSwitcher />

      <div className={styles.layout}>
        <div className={styles.column}>
          <NextLesson days={days} now={now} loading={resources.timetable.loading} />
          <HomeworkCard resource={resources.homework} today={today} canCheck={user.role === "eleve"} />
          <Card title="Emploi du temps" to="/emploi-du-temps" action="Semaine">
            <Schedule lessons={lessons} now={now} />
          </Card>
        </div>
        <div className={styles.column}>
          <Tiles unread={unreadTotal} resume={resources.schoolLife.data?.resume} />
          <Card title="Dernières notes" to="/notes">
            <Grades data={resources.grades.data} />
          </Card>
          <Card title="Cantine" to="/vie-scolaire" action="Semaine">
            <Canteen data={resources.canteen.data} today={today} />
          </Card>
        </div>
      </div>
    </div>
  );
}
