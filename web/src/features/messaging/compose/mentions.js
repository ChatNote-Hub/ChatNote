import { normalize } from "../../../lib/format";

export const EVERYONE = { id: "tous", nom: "tous", detail: "Tous les membres du groupe" };

const TRIGGER = /(^|\s)@([^\s@]{0,30})$/;

export function findTrigger(text, caret) {
  const match = TRIGGER.exec(text.slice(0, caret));
  if (!match) {
    return null;
  }
  return { query: match[2], start: caret - match[2].length - 1, end: caret };
}

export function suggestions(candidates, query, limit = 6) {
  const needle = normalize(query);
  return candidates
    .filter((person) => {
      const name = normalize(person.nom);
      return !needle || name.startsWith(needle) || name.split(" ").some((part) => part.startsWith(needle));
    })
    .slice(0, limit);
}

export function insertMention(text, trigger, person) {
  const inserted = `@${person.nom} `;
  return {
    text: text.slice(0, trigger.start) + inserted + text.slice(trigger.end),
    caret: trigger.start + inserted.length
  };
}

export function collectMentions(text, picked) {
  const mentions = [...new Map(picked.map((person) => [person.id, person])).values()]
    .filter((person) => person.id !== EVERYONE.id && text.includes(`@${person.nom}`))
    .map((person) => person.id);
  return { mentions, mentionTous: /(^|\s)@tous(\s|$)/.test(text) };
}
