import { useState } from "react";
import { Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import styles from "./LoginPage.module.css";

const DEMO_LABELS = {
  "camille.bernard": "Élève de démonstration",
  "admin.lycee": "Administration de démonstration"
};

function crestOf(name) {
  return name
    .split(/\s+/)
    .filter((word) => word.length > 2)
    .map((word) => word[0].toUpperCase())
    .slice(0, 3)
    .join("");
}

export function LoginPage() {
  const { status, isAdmin, login } = useAuth();
  const config = useConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const [identifiant, setIdentifiant] = useState("");
  const [motDePasse, setMotDePasse] = useState("");
  const [error, setError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  if (status === "loading") {
    return <Spinner fullscreen />;
  }
  if (status === "authenticated") {
    return <Navigate to={location.state?.from ?? (isAdmin ? "/administration" : "/messagerie")} replace />;
  }

  const { nom, ville } = config.etablissement;

  const submit = async (event) => {
    event.preventDefault();
    if (!identifiant.trim() || !motDePasse) {
      setError("Renseignez votre identifiant et votre mot de passe.");
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      const user = await login(identifiant.trim(), motDePasse);
      navigate(location.state?.from ?? (user.role === "admin" ? "/administration" : "/messagerie"), {
        replace: true
      });
    } catch (failure) {
      setError(failure.message);
      setSubmitting(false);
    }
  };

  return (
    <div className={styles.page}>
      <aside className={styles.brand}>
        <div className={styles.crest}>{crestOf(nom) || "CN"}</div>
        <h1 className={styles.brandTitle}>{nom}</h1>
        {ville && <p className={styles.brandCity}>{ville}</p>}
        <ul className={styles.features}>
          <li>
            <Icon name="chat" />
            Vos échanges avec les professeurs, la classe et la vie scolaire
          </li>
          <li>
            <Icon name="calendar" />
            Votre emploi du temps PRONOTE, toujours à jour
          </li>
          <li>
            <Icon name="shield" />
            Un espace modéré par l'établissement
          </li>
        </ul>
      </aside>

      <main className={styles.main}>
        <form className={styles.card} onSubmit={submit} noValidate>
          <header className={styles.cardHeader}>
            <h2 className={styles.cardTitle}>Connexion</h2>
            <p className={styles.cardSubtitle}>
              {config.pronote
                ? "Utilisez vos identifiants PRONOTE."
                : "Connectez-vous avec un compte de démonstration."}
            </p>
          </header>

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
              placeholder="prenom.nom"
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
              placeholder="••••••••"
            />
          </label>

          {error && (
            <p className={styles.error} role="alert">
              <Icon name="alert" size={16} />
              {error}
            </p>
          )}

          <button className={`btn btn-primary ${styles.submit}`} type="submit" disabled={submitting}>
            {submitting ? "Connexion en cours…" : "Se connecter"}
          </button>

          {config.demo.length > 0 && (
            <div className={styles.demo}>
              <span className={styles.demoLabel}>Comptes de démonstration</span>
              <div className={styles.demoButtons}>
                {config.demo.map((account) => (
                  <button
                    key={account.identifiant}
                    type="button"
                    className="btn btn-ghost btn-sm"
                    onClick={() => {
                      setIdentifiant(account.identifiant);
                      setMotDePasse(account.motDePasse);
                      setError(null);
                    }}
                  >
                    {DEMO_LABELS[account.identifiant] ?? account.identifiant}
                  </button>
                ))}
              </div>
            </div>
          )}
        </form>
      </main>
    </div>
  );
}
