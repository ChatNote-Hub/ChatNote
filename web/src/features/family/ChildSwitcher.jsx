import { Avatar } from "../../components/ui/Avatar";
import { useChild } from "./ChildContext";
import styles from "./ChildSwitcher.module.css";

export function ChildSwitcher() {
  const { child, children, select } = useChild();
  if (children.length === 0) {
    return null;
  }
  return (
    <div className={styles.switcher} role="radiogroup" aria-label="Enfant">
      {children.map((item) => (
        <button
          key={item.id}
          type="button"
          role="radio"
          aria-checked={child?.id === item.id}
          className={[styles.child, child?.id === item.id ? styles.active : ""].join(" ")}
          onClick={() => select(item.id)}
        >
          <Avatar
            initials={item.nom
              .split(" ")
              .map((part) => part[0])
              .join("")
              .slice(0, 2)}
            seed={item.id}
            size="xs"
          />
          <span>
            <b>{item.nom.split(" ")[0]}</b>
            {item.classe && <small>{item.classe}</small>}
          </span>
        </button>
      ))}
    </div>
  );
}
