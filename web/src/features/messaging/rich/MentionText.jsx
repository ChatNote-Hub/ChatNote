import styles from "./rich.module.css";

function escape(text) {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function MentionText({ text, mentions = [], everyone = false, meId }) {
  const targets = new Map(mentions.map((mention) => [`@${mention.nom}`, mention.id === meId]));
  if (everyone) {
    targets.set("@tous", true);
  }
  if (targets.size === 0) {
    return <p className={styles.text}>{text}</p>;
  }
  const pattern = new RegExp(
    `(${[...targets.keys()]
      .sort((a, b) => b.length - a.length)
      .map(escape)
      .join("|")})`,
    "g"
  );
  return (
    <p className={styles.text}>
      {text.split(pattern).map((part, index) =>
        targets.has(part) ? (
          <span key={index} className={targets.get(part) ? styles.mentionMe : styles.mention}>
            {part}
          </span>
        ) : (
          part
        )
      )}
    </p>
  );
}
