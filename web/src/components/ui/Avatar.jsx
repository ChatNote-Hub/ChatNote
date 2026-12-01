import styles from "./Avatar.module.css";

const PALETTE = ["#3e6fa6", "#2f8a6b", "#b23a2e", "#8a5a9c", "#c27c2c", "#2b3e63", "#5b7f3a"];

function colorFor(seed) {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return PALETTE[hash % PALETTE.length];
}

export function Avatar({ initials, seed, size = "md", shape = "round" }) {
  return (
    <span
      className={[styles.avatar, styles[size], styles[shape]].join(" ")}
      style={{ background: colorFor(seed ?? initials ?? "?") }}
      aria-hidden="true"
    >
      {initials}
    </span>
  );
}
