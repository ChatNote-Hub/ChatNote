import { useState } from "react";
import { Link, Navigate, useLocation, useNavigate } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { useConfig } from "../../context/ConfigContext";
import { Icon } from "../../components/ui/Icon";
import { Logo } from "../../components/ui/Logo";
import { ThemeToggle } from "../../components/ui/ThemeToggle";
import { Spinner } from "../../components/ui/Spinner";
import { writeStored } from "../../lib/storage";
import { SchoolStep } from "./SchoolStep";
import { MethodStep } from "./MethodStep";
import { DemoStep } from "./DemoStep";
import styles from "./auth.module.css";

function initialStep(state) {
  if (state?.demo) {
    return { name: "demo" };
  }
  if (state?.school) {
    return { name: "method", school: state.school };
  }
  return { name: "school" };
}

function BrandPanel({ appName, school, instance }) {
  const establishment = instance?.nom ?? school?.nom;
  return (
    <aside className={styles.brand}>
      <div className={styles.brandTop}>
        <Link to="/" className={styles.brandLogo} aria-label={`${appName}, accueil`}>
          <Logo size="md" />
        </Link>
        <ThemeToggle />
      </div>
      <div className={styles.brandBody}>
        {establishment ? (
          <>
            <span className={styles.brandEyebrow}>Établissement</span>
            <h1 className={styles.brandTitle}>{establishment}</h1>
            {school?.ville && <p className={styles.brandMeta}>{[school.codePostal, school.ville].join(" ")}</p>}
            {instance && (
              <ul className={styles.brandFacts}>
                <li>
                  <Icon name="check" size={16} />
                  PRONOTE {instance.version}
                </li>
                <li>
                  <Icon name={instance.ent.actif ? "key" : "lock"} size={16} />
                  {instance.ent.actif ? "Connexion par l'ENT" : "Connexion PRONOTE directe"}
                </li>
              </ul>
            )}
          </>
        ) : (
          <>
            <span className={styles.brandEyebrow}>Connexion</span>
            <h1 className={styles.brandTitle}>Retrouve ta classe en quelques secondes.</h1>
            <p className={styles.brandMeta}>Cherche ton établissement pour commencer.</p>
          </>
        )}
      </div>
      <p className={styles.brandFoot}>
        <Icon name="lock" size={14} />
        Ton mot de passe est envoyé à PRONOTE et n'est jamais stocké.
      </p>
    </aside>
  );
}

export function LoginPage() {
  const { status, isAdmin, login } = useAuth();
  const config = useConfig();
  const navigate = useNavigate();
  const location = useLocation();
  const [step, setStep] = useState(() => initialStep(location.state));
  const [instance, setInstance] = useState(null);

  if (status === "loading") {
    return <Spinner fullscreen />;
  }
  if (status === "authenticated") {
    return <Navigate to={location.state?.from ?? (isAdmin ? "/administration" : "/messagerie")} replace />;
  }

  const submit = async (credentials) => {
    const user = await login(credentials);
    navigate(location.state?.from ?? (user.role === "admin" ? "/administration" : "/messagerie"), {
      replace: true
    });
  };

  const chooseSchool = (school) => {
    writeStored("school", school);
    setInstance(null);
    setStep({ name: "method", school });
  };

  const backToSchools = () => {
    setInstance(null);
    setStep({ name: "school" });
  };

  return (
    <div className={styles.page}>
      <BrandPanel
        appName={config.app}
        school={step.name === "method" ? step.school : step.name === "demo" ? config.demo?.etablissement : null}
        instance={step.name === "method" ? instance : null}
      />
      <main className={styles.main}>
        <div className={styles.card}>
          {step.name === "school" && (
            <SchoolStep onSelect={chooseSchool} onDemo={config.demo ? () => setStep({ name: "demo" }) : null} />
          )}
          {step.name === "method" && (
            <MethodStep
              school={step.school}
              onBack={backToSchools}
              onResolved={setInstance}
              onSubmit={submit}
            />
          )}
          {step.name === "demo" && config.demo && (
            <DemoStep demo={config.demo} onBack={backToSchools} onSubmit={submit} />
          )}
        </div>
      </main>
    </div>
  );
}
