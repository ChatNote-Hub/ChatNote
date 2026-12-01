import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { useSchoolSearch } from "./useSchoolSearch";
import styles from "./SchoolSearch.module.css";

function SchoolRow({ school, onSelect }) {
  return (
    <li>
      <button type="button" className={styles.result} onClick={() => onSelect(school)}>
        <span className={styles.resultIcon}>
          <Icon name="school" size={18} />
        </span>
        <span className={styles.resultText}>
          <span className={styles.resultName}>{school.nom}</span>
          <span className={styles.resultMeta}>
            {[school.codePostal, school.ville].filter(Boolean).join(" ")}
            {school.distanceKm !== null && school.distanceKm !== undefined && ` · ${school.distanceKm} km`}
          </span>
        </span>
        <Icon name="chevronRight" size={16} />
      </button>
    </li>
  );
}

export function SchoolSearch({ onSelect, autoFocus = false, size = "md" }) {
  const { query, setQuery, results, mode, error, locate } = useSchoolSearch();
  const showResults = mode === "search" || mode === "nearby";

  return (
    <div className={[styles.wrapper, styles[size]].join(" ")}>
      <div className={styles.bar}>
        <Icon name="search" size={size === "lg" ? 20 : 18} />
        <input
          className={styles.input}
          type="search"
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Nom de l'établissement, ville ou code postal"
          aria-label="Rechercher un établissement"
          autoFocus={autoFocus}
        />
        <button
          className={styles.locate}
          type="button"
          onClick={locate}
          disabled={mode === "locating"}
          aria-label="Établissements autour de moi"
        >
          <Icon name="pin" size={16} />
          <span>{mode === "locating" ? "Localisation…" : "Autour de moi"}</span>
        </button>
      </div>

      {error && <p className={styles.error}>{error}</p>}
      {mode === "locating" && <Spinner label="Recherche des établissements proches" />}

      {showResults && (
        <div className={styles.panel}>
          <p className={styles.panelTitle}>
            {mode === "nearby" ? "Établissements à proximité" : `Résultats pour « ${query.trim()} »`}
          </p>
          {results.length === 0 ? (
            <p className={styles.empty}>Aucun collège ou lycée trouvé.</p>
          ) : (
            <ul className={styles.results}>
              {results.map((school) => (
                <SchoolRow key={school.uai} school={school} onSelect={onSelect} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}
