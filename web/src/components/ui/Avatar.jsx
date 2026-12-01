import styles from "./Avatar.module.css";

const PALETTE = ["--sky", "--mint", "--butter", "--peach", "--blush", "--lilac", "--sage"];

function colorFor(seed) {
  let hash = 0;
  for (const char of seed) {
    hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  }
  return `var(${PALETTE[hash % PALETTE.length]})`;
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
