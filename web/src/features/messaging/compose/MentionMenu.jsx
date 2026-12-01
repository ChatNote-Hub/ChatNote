import { Avatar } from "../../../components/ui/Avatar";
import styles from "../MessageComposer.module.css";

export function MentionMenu({ options, active, onPick, onHover }) {
  if (options.length === 0) {
    return null;
  }
  return (
    <ul className={styles.mentions} role="listbox" aria-label="Mentionner">
      {options.map((person, index) => (
        <li key={person.id} role="option" aria-selected={index === active}>
          <button
            type="button"
            className={[styles.mention, index === active ? styles.mentionActive : ""].join(" ")}
            onMouseDown={(event) => {
              event.preventDefault();
              onPick(person);
            }}
            onMouseEnter={() => onHover(index)}
          >
            <Avatar initials={person.id === "tous" ? "@" : person.avatarInitials} seed={person.id} size="sm" />
            <span className={styles.mentionText}>
              <span className={styles.mentionName}>{person.id === "tous" ? "@tous" : person.nom}</span>
              {person.detail && <span className={styles.mentionDetail}>{person.detail}</span>}
            </span>
          </button>
        </li>
      ))}
    </ul>
  );
}
