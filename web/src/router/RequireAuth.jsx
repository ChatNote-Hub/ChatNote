import { Navigate, useLocation } from "react-router-dom";
import { useAuth } from "../context/AuthContext";
import { Spinner } from "../components/ui/Spinner";

export function RequireAuth({ admin = false, children }) {
  const { status, isAdmin, loggedOut } = useAuth();
  const location = useLocation();

  if (status === "loading") {
    return <Spinner fullscreen label="Chargement de votre espace" />;
  }
  if (status !== "authenticated") {
    return <Navigate to={loggedOut ? "/" : "/connexion"} replace state={loggedOut ? null : { from: location.pathname }} />;
  }
  if (admin && !isAdmin) {
    return <Navigate to="/messagerie" replace />;
  }
  return children;
}
