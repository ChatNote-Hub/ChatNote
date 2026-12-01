import { createContext, useContext, useEffect, useState } from "react";
import { api } from "../api/endpoints";

const FALLBACK = {
  etablissement: { nom: "ChatNote", ville: "" },
  pronote: false,
  demo: []
};

const ConfigContext = createContext(FALLBACK);

export function ConfigProvider({ children }) {
  const [config, setConfig] = useState(FALLBACK);

  useEffect(() => {
    api
      .config()
      .then((value) => {
        setConfig(value);
        document.title = value.etablissement.nom;
      })
      .catch(() => setConfig(FALLBACK));
  }, []);

  return <ConfigContext.Provider value={config}>{children}</ConfigContext.Provider>;
}

export function useConfig() {
  return useContext(ConfigContext);
}
