import { Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "./features/landing/LandingPage";
import { LoginPage } from "./features/auth/LoginPage";
import { AppLayout } from "./features/layout/AppLayout";
import { MessagingPage } from "./features/messaging/MessagingPage";
import { TimetablePage } from "./features/timetable/TimetablePage";
import { HomeworkPage } from "./features/homework/HomeworkPage";
import { AdminPage } from "./features/admin/AdminPage";
import { RequireAuth } from "./router/RequireAuth";

export default function App() {
  return (
    <Routes>
      <Route path="/" element={<LandingPage />} />
      <Route path="/connexion" element={<LoginPage />} />
      <Route
        element={
          <RequireAuth>
            <AppLayout />
          </RequireAuth>
        }
      >
        <Route path="/messagerie/:conversationId?" element={<MessagingPage />} />
        <Route path="/emploi-du-temps" element={<TimetablePage />} />
        <Route path="/devoirs" element={<HomeworkPage />} />
        <Route
          path="/administration/:section?"
          element={
            <RequireAuth admin>
              <AdminPage />
            </RequireAuth>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
