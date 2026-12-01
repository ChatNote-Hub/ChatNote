import { useState } from "react";
import { Icon } from "../../components/ui/Icon";
import styles from "./auth.module.css";

export function CredentialsForm({ onSubmit, submitLabel = "Se connecter", hint, initial, children }) {
  const [identifiant, setIdentifiant] = useState(initial?.identifiant ?? "");
  const [motDePasse, setMotDePasse] = useState(initial?.motDePasse ?? "");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const fill = (nextIdentifiant, nextMotDePasse) => {
    setIdentifiant(nextIdentifiant);
    setMotDePasse(nextMotDePasse);
    setError(null);
  };

  const submit = async (event) => {
    event.preventDefault();
    if (!identifiant.trim() || !motDePasse) {
      setError("Renseigne ton identifiant et ton mot de passe.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await onSubmit(identifiant.trim(), motDePasse);
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  };

  return (
    <form className={styles.form} onSubmit={submit} noValidate>
      {hint && <p className={styles.hint}>{hint}</p>}
      <label className="field">
        <span className="field-label">Identifiant</span>
        <input
          className="input"
          type="text"
          autoComplete="username"
          autoCapitalize="none"
          spellCheck={false}
          value={identifiant}
          onChange={(event) => setIdentifiant(event.target.value)}
          autoFocus
        />
      </label>
      <label className="field">
        <span className="field-label">Mot de passe</span>
        <input
          className="input"
          type="password"
          autoComplete="current-password"
          value={motDePasse}
          onChange={(event) => setMotDePasse(event.target.value)}
        />
      </label>
      {error && (
        <p className={styles.error} role="alert">
          <Icon name="alert" size={16} />
          {error}
        </p>
      )}
      <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={submitting}>
        {submitting ? "Connexion en cours…" : submitLabel}
      </button>
      {children?.({ fill })}
    </form>
  );
}
