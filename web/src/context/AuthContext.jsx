import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { UNAUTHORIZED_EVENT } from "../api/client";
import { api } from "../api/endpoints";

const AuthContext = createContext(null);

const ANONYMOUS = { status: "anonymous", user: null, etablissement: null, provider: null, loggedOut: false };

function authenticated({ user, etablissement, provider }) {
  return { status: "authenticated", user, etablissement, provider, loggedOut: false };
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
    return payload.user;
  }, []);

  const logout = useCallback(async () => {
    try {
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
