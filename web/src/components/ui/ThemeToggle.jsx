import { useTheme } from "../../context/ThemeContext";
import { Icon } from "./Icon";
import styles from "./ThemeToggle.module.css";

export function ThemeToggle({ className = "" }) {
  const { theme, toggle } = useTheme();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className={`${styles.toggle} ${className}`}
      onClick={toggle}
      role="switch"
      aria-checked={dark}
      aria-label="Thème sombre"
      title={dark ? "Passer en thème clair" : "Passer en thème sombre"}
    >
      <span className={styles.thumb} data-dark={dark}>
        <Icon name={dark ? "moon" : "sun"} size={14} strokeWidth={2} />
      </span>
    </button>
  );
}
