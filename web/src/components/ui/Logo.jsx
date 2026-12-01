import { useConfig } from "../../context/ConfigContext";
import styles from "./Logo.module.css";

const BRAND = "ChatNote";

function Picture({ light, dark, tone, alt, className }) {
  if (tone === "dark") {
    return <img className={className} src={dark} alt={alt} />;
  }
  return (
    <picture>
      <source srcSet={dark} media="(prefers-color-scheme: dark)" />
      <img className={className} src={light} alt={alt} />
    </picture>
  );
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
