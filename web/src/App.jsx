import { Navigate, Route, Routes } from "react-router-dom";
import { LandingPage } from "./features/landing/LandingPage";
import { LoginPage } from "./features/auth/LoginPage";
import { AppLayout } from "./features/layout/AppLayout";
import { MessagingPage } from "./features/messaging/MessagingPage";
import { TimetablePage } from "./features/timetable/TimetablePage";
import { HomeworkPage } from "./features/homework/HomeworkPage";
import { AnnouncementsPage } from "./features/announcements/AnnouncementsPage";
import { GradesPage } from "./features/grades/GradesPage";
import { AdminPage } from "./features/admin/AdminPage";
import { RequireAuth } from "./router/RequireAuth";

function Gate({ feature, children }) {
  return <RequireAuth feature={feature}>{children}</RequireAuth>;
}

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
        <Route
          path="/emploi-du-temps"
          element={
            <Gate feature="emploi_du_temps">
              <TimetablePage />
            </Gate>
          }
        />
        <Route
          path="/devoirs"
          element={
            <Gate feature="devoirs">
              <HomeworkPage />
            </Gate>
          }
        />
        <Route
          path="/notes"
          element={
            <Gate feature="notes">
              <GradesPage />
            </Gate>
          }
        />
        <Route
          path="/annonces"
          element={
            <Gate feature="annonces">
              <AnnouncementsPage />
            </Gate>
          }
        />
        <Route
          path="/administration/:section?"
          element={
            <Gate feature="administration">
              <AdminPage />
            </Gate>
          }
        />
      </Route>
      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
