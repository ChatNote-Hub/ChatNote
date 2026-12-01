import { Icon } from "./Icon";
import styles from "./EmptyState.module.css";

export function EmptyState({ icon = "chat", title, children, action }) {
  return (
    <div className={styles.empty}>
      <span className={styles.icon}>
        <Icon name={icon} size={26} />
      </span>
      <h2 className={styles.title}>{title}</h2>
      {children && <p className={styles.text}>{children}</p>}
      {action}
    </div>
  );
}
