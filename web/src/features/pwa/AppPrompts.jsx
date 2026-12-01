import { useState } from "react";
import { useConfig } from "../../context/ConfigContext";
import { usePush } from "../../context/PushContext";
import { Icon } from "../../components/ui/Icon";
import { readStored, writeStored } from "../../lib/storage";
import { useInstall } from "../../lib/install";
import { InstallGuide } from "./InstallGuide";
import styles from "./pwa.module.css";

const SNOOZE_DAYS = 14;

function snoozed(key) {
  const until = readStored(`prompt:${key}`);
  return typeof until === "number" && until > Date.now();
}

function snooze(key) {
  writeStored(`prompt:${key}`, Date.now() + SNOOZE_DAYS * 86400000);
}

function Prompt({ tone, icon, title, text, action, onAction, onDismiss, busy }) {
  return (
    <section className={styles.prompt} data-tone={tone}>
      <span className={styles.promptIcon}>
        <Icon name={icon} size={20} />
      </span>
      <div className={styles.promptText}>
        <h2>{title}</h2>
        <p>{text}</p>
        <div className={styles.promptActions}>
          <button className="btn btn-primary btn-sm" type="button" onClick={onAction} disabled={busy}>
            {action}
          </button>
          <button className={styles.later} type="button" onClick={onDismiss}>
            Plus tard
          </button>
        </div>
      </div>
    </section>
  );
}

export function AppPrompts() {
  const { app } = useConfig();
  const install = useInstall();
  const push = usePush();
  const [, setTick] = useState(0);
  const [guide, setGuide] = useState(false);

  const dismiss = (key) => {
    snooze(key);
    setTick((tick) => tick + 1);
  };

  const showInstall = (install.canPrompt || install.needsManual) && !snoozed("install");
  const showPush = !showInstall && push.state === "off" && !snoozed("push");

  return (
    <>
      {showInstall && (
        <Prompt
          tone="sky"
          icon="download"
          title={`Installe ${app}`}
          text={
            install.ios
              ? "Ajoute-la à ton écran d'accueil pour l'ouvrir comme une app et recevoir les notifications."
              : "Ajoute-la à ton écran d'accueil : elle s'ouvre en plein écran, comme une vraie app."
          }
          action={install.ios ? "Voir comment" : "Installer"}
          onAction={() => (install.ios ? setGuide(true) : install.prompt())}
          onDismiss={() => dismiss("install")}
        />
      )}
      {showPush && (
        <Prompt
          tone="butter"
          icon="bell"
          title="Active les notifications"
          text="Messages, mentions et nouveaux devoirs arrivent sur ton téléphone, même l'app fermée."
          action="Activer"
          onAction={push.enable}
          onDismiss={() => dismiss("push")}
        />
      )}
      {guide && <InstallGuide appName={app} onClose={() => setGuide(false)} />}
    </>
  );
}
