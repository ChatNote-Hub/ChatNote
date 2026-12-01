import { daysBetween, parseIsoDate } from "./format";

const COLOR = /^#[0-9a-fA-F]{3,8}$/;

export function dueLabel(isoDate, today = new Date()) {
  const due = parseIsoDate(isoDate);
  const diff = daysBetween(today, due);
  if (diff === 0) {
    return "Pour aujourd'hui";
  }
  if (diff === 1) {
    return "Pour demain";
  }
  if (diff < 0) {
    return `Pour le ${due.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })} (passé)`;
  }
  return `Pour ${due.toLocaleDateString("fr-FR", { weekday: "long", day: "numeric", month: "long" })}`;
}

export function shortDate(isoDate) {
  return parseIsoDate(isoDate).toLocaleDateString("fr-FR", { day: "numeric", month: "long" });
}

export function difficultyLabel(level) {
  return { 1: "Facile", 2: "Moyen", 3: "Difficile" }[level] ?? null;
}

export function durationLabel(minutes) {
  if (!minutes) {
    return null;
  }
  if (minutes < 60) {
    return `${minutes} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `${hours} h ${rest}` : `${hours} h`;
}

export function toHomeworkSnapshot(item) {
  return {
    matiere: item.matiere || null,
    couleur: COLOR.test(item.couleur ?? "") ? item.couleur : null,
    description: (item.description ?? "").slice(0, 4000),
    pourLe: item.pourLe,
    donneLe: item.donneLe ?? null,
    difficulte: [1, 2, 3].includes(item.difficulte) ? item.difficulte : null,
    dureeMinutes: item.dureeMinutes && item.dureeMinutes <= 1440 ? item.dureeMinutes : null
  };
}

export function groupByDue(items) {
  const groups = new Map();
  items.forEach((item) => {
    groups.set(item.pourLe, [...(groups.get(item.pourLe) ?? []), item]);
  });
  return [...groups.entries()].map(([date, entries]) => ({ date, items: entries }));
}
