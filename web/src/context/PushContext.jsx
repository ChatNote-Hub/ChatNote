import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { useConfig } from "./ConfigContext";
import { useToast } from "../components/feedback/ToastContext";
import { currentSubscription, disablePush, enablePush, pushSupported } from "../lib/push";

const PushContext = createContext(null);

function initialState(available) {
  if (!available) {
    return "unsupported";
  }
  return Notification.permission === "denied" ? "denied" : "busy";
}

export function PushProvider({ children }) {
  const { push } = useConfig();
  const available = Boolean(push) && pushSupported();
  const [state, setState] = useState(() => initialState(available));
  const [error, setError] = useState(null);
  const toast = useToast();

  useEffect(() => {
    if (!available || Notification.permission === "denied") {
      return;
    }
    currentSubscription()
      .then((subscription) => setState(subscription ? "on" : "off"))
      .catch(() => setState("off"));
  }, [available]);

  const enable = useCallback(async () => {
    setError(null);
    setState("busy");
    try {
      await enablePush(push.clePublique);
      setState("on");
      toast.success("Notifications activées", { body: "Tu seras prévenu·e même quand l'appli est fermée." });
      return true;
    } catch (failure) {
      setError(failure.message);
      setState(Notification.permission === "denied" ? "denied" : "off");
      toast.error("Notifications non activées", { body: failure.message });
      return false;
    }
  }, [push, toast]);

  const disable = useCallback(async () => {
    setError(null);
    setState("busy");
    await disablePush();
    setState("off");
    toast.show({ title: "Notifications désactivées", icon: "bellOff" });
  }, [toast]);

  const value = useMemo(() => ({ state, error, enable, disable }), [state, error, enable, disable]);
  return <PushContext.Provider value={value}>{children}</PushContext.Provider>;
}

export function usePush() {
  return useContext(PushContext);
}
