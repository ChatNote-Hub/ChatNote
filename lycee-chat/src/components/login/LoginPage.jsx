import { useState } from "react";
import { Navigate, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { ADMIN_ACCOUNT, DEMO_ACCOUNT, ESTABLISHMENT } from "../../data/mockData";
import styles from "./LoginPage.module.css";

export function LoginPage() {
  const { login, authError, isAuthenticated, isAdmin } = useAuth();
  const navigate = useNavigate();
  const [identifiant, setIdentifiant] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (isAuthenticated) {
    return <Navigate to={isAdmin ? "/administration" : "/messagerie"} replace />;
  }

  const handleSubmit = (event) => {
    event.preventDefault();
    setIsSubmitting(true);

    window.setTimeout(() => {
      const success = login({ identifiant, motDePasse });
      setIsSubmitting(false);
      if (success) {
        const wasAdmin = identifiant.trim().toLowerCase() === ADMIN_ACCOUNT.identifiant;
        navigate(wasAdmin ? "/administration" : "/messagerie");
      }
    }, 400);
  };

  const fillCredentials = (account) => {
    setIdentifiant(account.identifiant);
    setMotDePasse(account.motDePasse);
  };

  return (
    <div className={styles.page}>
      <aside className={styles.brandPanel}>
        <div className={styles.crest}>LJM</div>
        <h1 className={styles.brandTitle}>{ESTABLISHMENT.name}</h1>
        <p className={styles.brandSubtitle}>
          {ESTABLISHMENT.ent} — {ESTABLISHMENT.city}
        </p>
        <p className={styles.brandNote}>
          Retrouvez vos échanges avec vos professeurs, votre classe et la vie scolaire au même endroit.
        </p>
      </aside>

      <main className={styles.formPanel}>
        <form className={styles.form} onSubmit={handleSubmit} noValidate>
          <div className={styles.establishmentField}>
            <span className={styles.establishmentLabel}>Établissement</span>
            <span className={styles.establishmentValue}>
              {ESTABLISHMENT.name} — {ESTABLISHMENT.city}
            </span>
          </div>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Identifiant</span>
            <input
              className={styles.input}
              type="text"
              autoComplete="username"
              value={identifiant}
              onChange={(event) => setIdentifiant(event.target.value)}
              placeholder="prenom.nom"
              required
            />
          </label>

          <label className={styles.field}>
            <span className={styles.fieldLabel}>Mot de passe</span>
            <input
              className={styles.input}
              type="password"
              autoComplete="current-password"
              value={motDePasse}
              onChange={(event) => setMotDePasse(event.target.value)}
              placeholder="••••••••"
              required
            />
          </label>

          {authError && <p className={styles.error}>{authError}</p>}

          <button className={styles.submit} type="submit" disabled={isSubmitting}>
            {isSubmitting ? "Connexion en cours…" : "Se connecter"}
          </button>

          <div className={styles.demoGroup}>
            <button type="button" className={styles.demoLink} onClick={() => fillCredentials(DEMO_ACCOUNT)}>
              Compte élève de démonstration
            </button>
            <button type="button" className={styles.demoLink} onClick={() => fillCredentials(ADMIN_ACCOUNT)}>
              Compte administration de démonstration
            </button>
          </div>
        </form>
      </main>
    </div>
  );
}
