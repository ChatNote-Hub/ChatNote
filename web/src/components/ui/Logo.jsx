import { useConfig } from "../../context/ConfigContext";
import { useTheme } from "../../context/ThemeContext";
import styles from "./Logo.module.css";

const BRAND = "ChatNote";

function Picture({ light, dark, tone, alt, className }) {
  const { theme } = useTheme();
  const onDark = tone === "dark" || theme === "dark";
  return <img className={className} src={onDark ? dark : light} alt={alt} />;
}

export function Logo({ tone = "auto", size = "md" }) {
  const { app } = useConfig();
  const sizeClass = styles[size];

  if (app === BRAND) {
    return (
      <Picture
        light="/brand/chatnote-logo.svg"
        dark="/brand/chatnote-logo-dark.svg"
        tone={tone}
        alt={BRAND}
        className={`${styles.logo} ${sizeClass}`}
      />
    );
  }
  return (
    <span className={`${styles.custom} ${sizeClass} ${tone === "dark" ? styles.onDark : ""}`}>
      <Picture
        light="/brand/chatnote-mark.svg"
        dark="/brand/chatnote-mark-dark.svg"
        tone={tone}
        alt=""
        className={styles.mark}
      />
      {app}
    </span>
  );
}
