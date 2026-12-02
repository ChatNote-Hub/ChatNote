import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { ToastViewport } from "./ToastViewport";

const ToastContext = createContext(null);
const LIMIT = 4;

let counter = 0;

export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);

  const dismiss = useCallback((id) => {
    setToasts((list) => list.filter((toast) => toast.id !== id));
  }, []);

  const show = useCallback((input) => {
    const id = ++counter;
    const toast = { id, tone: "info", duration: 5000, ...(typeof input === "string" ? { title: input } : input) };
    setToasts((list) => [...list.filter((item) => !toast.key || item.key !== toast.key), toast].slice(-LIMIT));
    return id;
  }, []);

  const api = useMemo(
    () => ({
      show,
      dismiss,
      success: (title, extra) => show({ ...extra, title, tone: "success" }),
      error: (title, extra) => show({ duration: 7000, ...extra, title, tone: "error" })
    }),
    [show, dismiss]
  );

  return (
    <ToastContext.Provider value={api}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  );
}

export function useToast() {
  const context = useContext(ToastContext);
  if (!context) {
    throw new Error("useToast must be used within a ToastProvider");
  }
  return context;
}
