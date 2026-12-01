import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/endpoints";

const FALLBACK = { app: "ChatNote", demo: null, medias: { maxMo: 10, maxVocalSecondes: 120 } };

const ConfigContext = createContext(FALLBACK);

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(FALLBACK);

  useEffect(() => {
    api
      .config()
      .then((value) => {
        setConfig(value);
        document.title = value.app;
      })
      .catch(() => setConfig(FALLBACK));
  }, []);

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export function useConfig() {
  return useContext(ConfigContext);
}
