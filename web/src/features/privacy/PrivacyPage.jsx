import { useState } from "react";
import { api } from "../../api/endpoints";
import { useRealtimeEvent } from "../../context/RealtimeContext";
import { useResource } from "../../hooks/useResource";
import { useToast } from "../../components/feedback/ToastContext";
import { Icon } from "../../components/ui/Icon";
import { Spinner } from "../../components/ui/Spinner";
import { Switch } from "../../components/ui/Switch";
import { E2eeSettings } from "../e2ee/E2eeSettings";
import { ACCESS_LABELS } from "./accessLabels";
import styles from "./PrivacyPage.module.css";

const PROMISES = [
  {
    icon: "users",
    tone: "sky",
    title: "Seuls les membres de la conversation",
    text: "Une conversation privée n'est lisible que par vous deux, un groupe que par ses membres."
  },
  {
    icon: "shield",
    tone: "mint",
    title: "Pas d'accès pour l'administration",
    text: "L'administration ne peut pas parcourir les conversations. Si un membre signale un message, elle voit ce message et quelques messages autour, le temps de traiter le signalement. Chaque consultation est journalisée et tu en es prévenu·e."
  },
  {
    icon: "lock",
    tone: "lilac",
    title: "Chiffré, et même de bout en bout",
    text: "Tout est chiffré sur le serveur (AES-256, une clé par conversation). Une fois le chiffrement de bout en bout activé par vous deux, une conversation privée n'est lisible que sur vos appareils : même le serveur ne peut plus la lire."
  }
];

function retentionText(days) {
  if (!days) {
    return "Tes messages sont conservés tant que ton compte existe.";
  }
  if (days % 365 === 0) {
    const years = days / 365;
    return `Les messages et fichiers sont effacés automatiquement après ${years === 1 ? "un an" : `${years} ans`}.`;
  }
  return `Les messages et fichiers sont effacés automatiquement après ${days} jours.`;
}

function formatDate(iso) {
  return new Date(iso).toLocaleString("fr-FR", { day: "numeric", month: "long", hour: "2-digit", minute: "2-digit" });
}

export function PrivacyPage() {
  const overview = useResource(() => api.privacy.overview(), []);
  const toast = useToast();
  const [saving, setSaving] = useState(false);
  const data = overview.data;

  useRealtimeEvent(
    (event) => {
      if (event.type === "confidentialite") {
        overview.reload();
      }
    },
    [overview.reload]
  );

  const togglePreview = async (value) => {
    setSaving(true);
    overview.setData((current) => ({ ...current, apercu: value }));
    try {
      await api.notifications.savePreferences({ apercu: value });
    } catch (failure) {
      overview.setData((current) => ({ ...current, apercu: !value }));
      toast.error("Réglage non enregistré", { body: failure.message });
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className={styles.page}>
      <header>
        <h1 className={styles.title}>Confidentialité</h1>
        <p className={styles.subtitle}>Qui peut lire tes messages, et ce que nous en faisons.</p>
      </header>

      <ul className={styles.promises}>
        {PROMISES.map((promise) => (
          <li key={promise.title} className={styles.promise}>
            <span className={styles.icon} data-tone={promise.tone}>
              <Icon name={promise.icon} size={20} />
            </span>
            <span>
              <b>{promise.title}</b>
              <span>{promise.text}</span>
            </span>
          </li>
        ))}
        {data && (
          <li className={styles.promise}>
            <span className={styles.icon} data-tone="butter">
              <Icon name="clock" size={20} />
            </span>
            <span>
              <b>Durée de conservation</b>
              <span>{retentionText(data.conservationJours)}</span>
            </span>
          </li>
        )}
      </ul>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Chiffrement de bout en bout</h2>
        <E2eeSettings />
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Accès à mes messages</h2>
        {overview.loading && !data && <Spinner label="Chargement" />}
        {data?.acces.length === 0 && (
          <p className={styles.empty}>Personne de l'administration n'a consulté tes messages.</p>
        )}
        {data?.acces.length > 0 && (
          <ul className={styles.accesses}>
            {data.acces.map((entry) => (
              <li key={entry.id} className={styles.access}>
                <Icon name={ACCESS_LABELS[entry.action]?.icon ?? "lock"} size={18} />
                <span>
                  <b>{ACCESS_LABELS[entry.action]?.short ?? entry.action}</b>
                  <small>
                    Par {entry.par} · signalement n° {entry.signalement} · {formatDate(entry.date)}
                  </small>
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className={styles.section}>
        <h2 className={styles.sectionTitle}>Réglages</h2>
        <div className={styles.settings}>
          <div className={styles.setting}>
            <span>
              <b>Contenu dans les notifications</b>
              <small>Désactivé, l'écran verrouillé affiche seulement « Nouvelle notification ».</small>
            </span>
            <Switch
              checked={data?.apercu ?? true}
              onChange={togglePreview}
              disabled={!data || saving}
              label="Afficher le contenu dans les notifications"
            />
          </div>
          <div className={styles.setting}>
            <span>
              <b>Télécharger mes données</b>
              <small>Ton profil, tes messages, tes signalements et les accès à tes messages, en JSON.</small>
            </span>
            <a className="btn btn-ghost btn-sm" href={api.privacy.exportUrl} download>
              <Icon name="download" size={16} />
              Exporter
            </a>
          </div>
        </div>
      </section>
    </div>
  );
}
