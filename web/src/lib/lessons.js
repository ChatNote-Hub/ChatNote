import { formatTime, parseIsoDate } from "./format";

const COLOR = /^#[0-9a-fA-F]{3,8}$/;

export function lessonTitle(lesson) {
  return lesson.matiere ?? (lesson.type === "retenue" ? "Retenue" : "Cours");
}

export function lessonTimeRange(lesson) {
  return `${formatTime(lesson.debut)} – ${formatTime(lesson.fin)}`;
}

export function lessonDayLabel(lesson) {
  return new Date(lesson.debut).toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" });
}

export function dayLabel(isoDate, options = { weekday: "long", day: "numeric", month: "long" }) {
  return parseIsoDate(isoDate).toLocaleDateString("fr-FR", options);
}

export function toLessonSnapshot(lesson) {
  return {
    type: lesson.type === "retenue" ? "retenue" : "cours",
    debut: lesson.debut,
    fin: lesson.fin,
    matiere: lesson.matiere || null,
    professeurs: (lesson.professeurs ?? []).filter(Boolean).slice(0, 10),
    salles: (lesson.salles ?? []).filter(Boolean).slice(0, 10),
    groupes: (lesson.groupes ?? []).filter(Boolean).slice(0, 10),
    annule: Boolean(lesson.annule),
    statut: lesson.statut || null,
    couleur: COLOR.test(lesson.couleur ?? "") ? lesson.couleur : null,
    evaluation: Boolean(lesson.evaluation)
  };
}

export function toDaysSnapshot(days) {
  return days.map((day) => ({ date: day.date, cours: day.cours.slice(0, 20).map(toLessonSnapshot) }));
}
