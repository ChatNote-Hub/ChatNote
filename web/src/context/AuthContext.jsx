import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { UNAUTHORIZED_EVENT } from "../api/client";
import { api } from "../api/endpoints";
import { homePath, navigationFor } from "../lib/roles";
import { forgetIdentity } from "../lib/e2ee/keystore";

const AuthContext = createContext(null);

const ANONYMOUS = {
  status: "anonymous",
  user: null,
  etablissement: null,
  provider: null,
  features: [],
  children: [],
  loggedOut: false
};

function authenticated({ user, etablissement, provider, fonctionnalites, enfants }) {
  return {
    status: "authenticated",
    user,
    etablissement,
    provider,
    features: fonctionnalites ?? [],
    children: enfants ?? [],
    loggedOut: false
  };
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState({ ...ANONYMOUS, status: "loading" });

  useEffect(() => {
    api.auth
      .me()
      .then((payload) => setSession(authenticated(payload)))
      .catch(() => setSession(ANONYMOUS));

    const onUnauthorized = () => setSession(ANONYMOUS);
    window.addEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
    return () => window.removeEventListener(UNAUTHORIZED_EVENT, onUnauthorized);
  }, []);

  const login = useCallback(async (credentials) => {
    const payload = await api.auth.login(credentials);
    setSession(authenticated(payload));
    return homePath(payload.fonctionnalites ?? []);
  }, []);

  const logout = useCallback(async () => {
    try {
      await forgetIdentity();
      await api.auth.logout();
    } finally {
      setSession({ ...ANONYMOUS, loggedOut: true });
    }
  }, []);

  const value = useMemo(
    () => ({
      ...session,
      isAuthenticated: session.status === "authenticated",
      isAdmin: session.user?.role === "admin",
      can: (feature) => session.features.includes(feature),
      navigation: navigationFor(session.features),
      home: homePath(session.features),
      login,
      logout
    }),
    [session, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error("useAuth must be used within an AuthProvider");
  }
  return context;
}
