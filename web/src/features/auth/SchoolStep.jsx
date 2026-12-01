import { useState } from "react";
import { Icon } from "../../components/ui/Icon";
import { SchoolSearch } from "../establishments/SchoolSearch";
import { readStored } from "../../lib/storage";
import styles from "./auth.module.css";

function schoolFromUrl(raw) {
  const value = raw.trim();
  const url = new URL(/^https?:\/\//i.test(value) ? value : `https://${value}`);
  return { uai: url.hostname, nom: url.hostname, ville: "", codePostal: "", pronoteUrl: url.href };
}

export function SchoolStep({ onSelect, onDemo }) {
  const lastSchool = readStored("school");
  const [manual, setManual] = useState(false);
  const [url, setUrl] = useState("");
  const [error, setError] = useState(null);

  const submitUrl = (event) => {
    event.preventDefault();
    try {
      onSelect(schoolFromUrl(url));
    } catch {
      setError("Cette adresse n'est pas valide.");
    }
  };

  return (
    <div className={styles.step}>
      <header className={styles.stepHeader}>
        <h2 className={styles.stepTitle}>Ton établissement</h2>
        <p className={styles.stepSubtitle}>Recherche par nom, ville ou code postal, ou laisse-nous te localiser.</p>
      </header>

      {lastSchool && (
        <button type="button" className={styles.lastSchool} onClick={() => onSelect(lastSchool)}>
          <span className={styles.lastSchoolIcon}>
            <Icon name="school" size={18} />
          </span>
          <span className={styles.lastSchoolText}>
            <span className={styles.lastSchoolLabel}>Dernier établissement</span>
            <span className={styles.lastSchoolName}>{lastSchool.nom}</span>
          </span>
          <Icon name="chevronRight" size={16} />
        </button>
      )}

      <SchoolSearch onSelect={onSelect} autoFocus={!lastSchool} />

      <div className={styles.alternatives}>
        {manual ? (
          <form className={styles.manual} onSubmit={submitUrl}>
            <label className="field">
              <span className="field-label">Adresse de ton PRONOTE</span>
              <input
                className="input"
                type="url"
                inputMode="url"
                value={url}
                onChange={(event) => {
                  setUrl(event.target.value);
                  setError(null);
                }}
                placeholder="https://0000000a.index-education.net/pronote/"
                autoFocus
              />
            </label>
            {error && <p className={styles.error}>{error}</p>}
            <div className={styles.manualActions}>
              <button className="btn btn-ghost" type="button" onClick={() => setManual(false)}>
                Annuler
              </button>
              <button className="btn btn-primary" type="submit" disabled={url.trim().length < 4}>
                Continuer
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className={styles.textButton} onClick={() => setManual(true)}>
            <Icon name="link" size={16} />
            J'ai l'adresse de mon PRONOTE
          </button>
        )}
        {onDemo && (
          <button type="button" className={styles.textButton} onClick={onDemo}>
            <Icon name="sparkle" size={16} />
            Essayer avec un compte de démonstration
          </button>
        )}
      </div>
    </div>
  );
}
