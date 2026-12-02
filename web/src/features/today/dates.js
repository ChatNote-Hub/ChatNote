export function isoDay(date) {
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function dayLabel(iso, long = false) {
  const date = new Date(`${iso.slice(0, 10)}T12:00:00`);
  const label = date.toLocaleDateString(
    "fr-FR",
    long ? { weekday: "long", day: "numeric", month: "long" } : { weekday: "short", day: "numeric", month: "short" }
  );
  return label.charAt(0).toUpperCase() + label.slice(1);
}

export function relativeDay(iso, today) {
  const target = new Date(`${iso.slice(0, 10)}T12:00:00`);
  const base = new Date(`${today}T12:00:00`);
  const diff = Math.round((target - base) / 86400000);
  if (diff === 0) {
    return "Aujourd'hui";
  }
  if (diff === 1) {
    return "Demain";
  }
  return dayLabel(iso, true);
}

export function timeLabel(iso) {
  return new Date(iso).toLocaleTimeString("fr-FR", {
    hour: "2-digit",
    minute: "2-digit"
  });
}

export function untilLabel(from, to) {
  const minutes = Math.round((to - from) / 60000);
  if (minutes < 60) {
    return `dans ${Math.max(minutes, 1)} min`;
  }
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  return rest ? `dans ${hours} h ${String(rest).padStart(2, "0")}` : `dans ${hours} h`;
}
