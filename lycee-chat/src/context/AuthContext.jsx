import { createContext, useContext, useMemo, useState } from "react";
import { ADMIN_ACCOUNT, DEMO_ACCOUNT } from "../data/mockData";

const AuthContext = createContext(null);

const ACCOUNTS = [DEMO_ACCOUNT, ADMIN_ACCOUNT];

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [authError, setAuthError] = useState(null);

  const login = ({ identifiant, motDePasse }) => {
    const match = ACCOUNTS.find(
      (account) =>
        account.identifiant === identifiant.trim().toLowerCase() &&
        account.motDePasse === motDePasse
    );

    if (!match) {
      setAuthError("Identifiant ou mot de passe incorrect.");
      return false;
    }

    setAuthError(null);
    setUser(match.profile);
    return true;
  };

  const logout = () => {
    setUser(null);
    setAuthError(null);
  };

  const value = useMemo(
    () => ({
      user,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === "admin",
      authError,
      login,
      logout
    }),
    [user, authError]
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
