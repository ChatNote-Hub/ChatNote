import { Icon } from "../../../components/ui/Icon";
import styles from "./rich.module.css";

export function AnnouncementCard({ title, text }) {
  return (
    <article className={styles.announcement}>
      <p className={styles.announcementKicker}>
        <Icon name="megaphone" size={14} />
        Annonce
      </p>
      {title && <h4 className={styles.announcementTitle}>{title}</h4>}
      <p className={styles.announcementText}>{text}</p>
    </article>
  );
}
