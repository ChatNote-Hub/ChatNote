import { useCallback, useEffect, useState } from "react";
import { api } from "../../api/endpoints";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { CredentialsForm } from "./CredentialsForm";
import { QrCodeForm } from "./QrCodeForm";
import { NearbyPronote } from "./NearbyPronote";
import { SPACE_LABELS } from "../../lib/roles";
import styles from "./auth.module.css";

const METHODS = {
  identifiants: { label: "Identifiants PRONOTE", icon: "key" },
  ent: { label: "ENT", icon: "school" },
  qrcode: { label: "QR code", icon: "qr" }
};

function useInstance(url, onResolved) {
  const [state, setState] = useState({ status: "loading", instance: null, error: null });

  const load = useCallback(async () => {
    setState({ status: "loading", instance: null, error: null });
    try {
      const instance = await api.establishments.resolve(url);
      setState({ status: "ready", instance, error: null });
      onResolved(instance);
    } catch (error) {
      setState({ status: "error", instance: null, error });
      onResolved(null);
    }
  }, [url, onResolved]);

  useEffect(() => {
    load();
  }, [load]);

  return { ...state, reload: load };
}

export function MethodStep({ school, onBack, onResolved, onSubmit, onSwitch }) {
  const { status, instance, error, reload } = useInstance(school.pronoteUrl, onResolved);
  const methods = instance?.methodes ?? ["qrcode"];
  const [chosen, setChosen] = useState(null);
  const method = chosen && methods.includes(chosen) ? chosen : methods[0];
  const spaces = Object.keys(SPACE_LABELS).filter((id) => instance?.espaces?.includes(id));
  const [pickedSpace, setPickedSpace] = useState("eleve");
  const space = spaces.includes(pickedSpace) ? pickedSpace : (spaces[0] ?? "eleve");

  return (
    <div className={styles.step}>
      <header className={styles.stepHeader}>
        <button type="button" className={styles.back} onClick={onBack}>
          <Icon name="chevronLeft" size={16} />
          Changer d'établissement
        </button>
        <h2 className={styles.stepTitle}>{school.nom ?? instance?.nom}</h2>
        <p className={styles.stepSubtitle}>
          {status === "ready" &&
            (instance.ent.actif ? "Connecte-toi avec ton compte ENT." : "Connecte-toi avec ton compte PRONOTE.")}
          {status === "loading" && "Détection de ton PRONOTE…"}
          {status === "error" && "Utilise le QR code PRONOTE pour te connecter."}
        </p>
      </header>

      {status === "loading" && <Spinner label="Recherche du serveur PRONOTE" />}

      {status === "error" && (
        <div className={styles.notice} role="status">
          <Icon name="alert" size={18} />
          <div>
            <p>
              {error.status === 404
                ? "PRONOTE n'a pas été trouvé à l'adresse habituelle de cet établissement."
                : "Le serveur PRONOTE ne répond pas pour le moment."}
            </p>
            <button type="button" className={styles.textButton} onClick={reload}>
              Réessayer
            </button>
          </div>
        </div>
      )}

      {status === "error" && error.status === 404 && onSwitch && <NearbyPronote school={school} onSwitch={onSwitch} />}

      {status !== "loading" && (
        <>
          {spaces.length > 1 && method !== "qrcode" && (
            <div className={styles.spaces} role="radiogroup" aria-label="Je me connecte en tant que">
              <span className={styles.spacesLabel}>Je suis</span>
              {spaces.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="radio"
                  aria-checked={space === id}
                  className={[styles.space, space === id ? styles.spaceActive : ""].join(" ")}
                  onClick={() => setPickedSpace(id)}
                >
                  {SPACE_LABELS[id]}
                </button>
              ))}
            </div>
          )}

          {methods.length > 1 && (
            <div className={styles.tabs} role="tablist" aria-label="Mode de connexion">
              {methods.map((id) => (
                <button
                  key={id}
                  type="button"
                  role="tab"
                  aria-selected={method === id}
                  className={[styles.tab, method === id ? styles.tabActive : ""].join(" ")}
                  onClick={() => setChosen(id)}
                >
                  <Icon name={METHODS[id].icon} size={16} />
                  {METHODS[id].label}
                </button>
              ))}
            </div>
          )}

          {method === "qrcode" ? (
            <QrCodeForm
              pronoteUrl={instance?.url ?? (status === "error" ? null : school.pronoteUrl)}
              entUrl={instance?.ent?.url}
              onSubmit={(qr, pin) => onSubmit({ mode: "qrcode", qr, pin })}
            />
          ) : (
            <CredentialsForm
              key={method}
              hint={
                method === "ent"
                  ? "Les identifiants de ton ENT. Si ta connexion passe par ÉduConnect, utilise plutôt le QR code."
                  : null
              }
              submitLabel={method === "ent" ? "Se connecter avec l'ENT" : "Se connecter"}
              onSubmit={(identifiant, motDePasse) =>
                onSubmit({ mode: method, url: instance.url, identifiant, motDePasse, espace: space })
              }
            />
          )}
        </>
      )}
    </div>
  );
}
