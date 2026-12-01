import { Icon } from "../../components/ui/Icon";
import { CredentialsForm } from "./CredentialsForm";
import styles from "./auth.module.css";

const LABELS = {
  "camille.bernard": "Élève",
  "admin.lycee": "Administration"
};

export function DemoStep({ demo, onBack, onSubmit }) {
  return (
    <div className={styles.step}>
      <header className={styles.stepHeader}>
        <button type="button" className={styles.back} onClick={onBack}>
          <Icon name="chevronLeft" size={16} />
          Chercher mon établissement
        </button>
        <h2 className={styles.stepTitle}>Démonstration</h2>
        <p className={styles.stepSubtitle}>Un établissement fictif pour découvrir l'application.</p>
      </header>
      <CredentialsForm onSubmit={(identifiant, motDePasse) => onSubmit({ mode: "demo", identifiant, motDePasse })}>
        {({ fill }) => (
          <div className={styles.demoAccounts}>
            {demo.comptes.map((account) => (
              <button
                key={account.identifiant}
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={() => fill(account.identifiant, account.motDePasse)}
              >
                {LABELS[account.identifiant] ?? account.identifiant}
              </button>
            ))}
          </div>
        )}
      </CredentialsForm>
    </div>
  );
}
