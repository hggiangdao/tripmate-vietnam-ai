import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import { LanguageProvider } from "./context/LanguageContext";
import { Navbar } from "./components/common/Navbar";
import { AuthModal } from "./components/common/AuthModal";
import { HomePage } from "./pages/HomePage";
import { ExplorePage } from "./pages/ExplorePage";
import { PlannerPage } from "./pages/PlannerPage";
import { MyTripsPage } from "./pages/MyTripsPage";
import { TripDetailPage } from "./pages/TripDetailPage";
import { SharedTripPage } from "./pages/SharedTripPage";
import { ProfilePage } from "./pages/ProfilePage";

const AppShell: React.FC = () => {
  return (
    <div className="flex min-h-screen flex-col bg-cream-50 font-sans text-ink-900 antialiased">
      <Navbar />
      <div className="flex-1">
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/explore" element={<ExplorePage />} />
          <Route path="/planner" element={<PlannerPage />} />
          <Route path="/trips" element={<MyTripsPage />} />
          <Route path="/trips/:id" element={<TripDetailPage />} />
          <Route path="/share/:shareSlug" element={<SharedTripPage />} />
          <Route path="/profile" element={<ProfilePage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </div>
      <AuthModal />
    </div>
  );
};

export const App: React.FC = () => {
  return (
    <BrowserRouter>
      <LanguageProvider>
        <AuthProvider>
          <AppShell />
        </AuthProvider>
      </LanguageProvider>
    </BrowserRouter>
  );
};

export default App;
