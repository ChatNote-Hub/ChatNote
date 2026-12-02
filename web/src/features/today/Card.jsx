import { Link } from "react-router-dom";
import { Icon } from "../../components/ui/Icon";
import styles from "./TodayPage.module.css";

export function Card({ title, to, action = "Tout voir", children }) {
  return (
    <section className={styles.card}>
      <header className={styles.cardHead}>
        <h2 className={styles.cardTitle}>{title}</h2>
        {to && (
          <Link to={to} className={styles.more}>
            {action}
            <Icon name="chevronRight" size={16} />
          </Link>
        )}
      </header>
      {children}
    </section>
  );
}
