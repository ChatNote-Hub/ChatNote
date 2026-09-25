import { Navigate, Route, Routes } from "react-router-dom";
import { LoginPage } from "./components/login/LoginPage";
import { AppShell } from "./components/layout/AppShell";
import { AdminShell } from "./components/admin/AdminShell";
import { ProtectedRoute } from "./router/ProtectedRoute";
import { AdminRoute } from "./router/AdminRoute";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LoginPage />} />
      <Route
        path="/messagerie/:conversationId?"
        element={
          <ProtectedRoute>
            <AppShell />
          </ProtectedRoute>
        }
      />
      <Route
        path="/administration/:section?"
        element={
          <AdminRoute>
            <AdminShell />
          </AdminRoute>
        }
      />
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
