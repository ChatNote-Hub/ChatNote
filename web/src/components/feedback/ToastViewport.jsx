import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Icon } from "../ui/Icon";
import styles from "./Toast.module.css";

const ICONS = { info: "bell", success: "check", error: "alert" };
const EXIT_MS = 180;

function Toast({ toast, onDismiss }) {
  const [leaving, setLeaving] = useState(false);
  const [paused, setPaused] = useState(false);
  const remaining = useRef(toast.duration);

  const close = () => {
    setLeaving(true);
    window.setTimeout(() => onDismiss(toast.id), EXIT_MS);
  };

  useEffect(() => {
    if (paused || leaving || !toast.duration) {
      return undefined;
    }
    const started = Date.now();
    const timer = window.setTimeout(close, remaining.current);
    return () => {
      window.clearTimeout(timer);
      remaining.current -= Date.now() - started;
    };
  }, [paused, leaving]);

  return (
    <li
      className={styles.toast}
      data-tone={toast.tone}
      data-leaving={leaving}
      role={toast.tone === "error" ? "alert" : "status"}
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <span className={styles.icon}>
        <Icon name={toast.icon ?? ICONS[toast.tone]} size={16} strokeWidth={2.2} />
      </span>
      <div className={styles.body}>
        <p className={styles.title}>{toast.title}</p>
        {toast.body && <p className={styles.text}>{toast.body}</p>}
      </div>
      {toast.action && (
        <Link
          to={toast.action.to}
          className={styles.action}
          onClick={() => {
            toast.action.onClick?.();
            close();
          }}
        >
          {toast.action.label}
        </Link>
      )}
      <button type="button" className={styles.close} onClick={close} aria-label="Fermer la notification">
        <Icon name="close" size={14} />
      </button>
    </li>
  );
}

export function ToastViewport({ toasts, onDismiss }) {
  const ref = useRef(null);

  const count = useRef(0);

  useLayoutEffect(() => {
    const viewport = ref.current;
    const grew = toasts.length > count.current;
    count.current = toasts.length;
    if (!viewport?.showPopover) {
      return;
    }
    const open = viewport.matches(":popover-open");
    if (toasts.length === 0) {
      if (open) {
        viewport.hidePopover();
      }
      return;
    }
    if (open && grew && document.querySelector("dialog:modal")) {
      viewport.hidePopover();
      viewport.showPopover();
    } else if (!open) {
      viewport.showPopover();
    }
  }, [toasts]);

  return (
    <ol ref={ref} className={styles.viewport} popover="manual" aria-label="Notifications" data-empty={toasts.length === 0}>
      {toasts.map((toast) => (
        <Toast key={toast.id} toast={toast} onDismiss={onDismiss} />
      ))}
    </ol>
  );
}
