import { useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { CampaignProvider } from './context/CampaignContext';
import { AdminDashboardPage } from './pages/AdminDashboardPage';
import { PublicLandingPage } from './pages/PublicLandingPage';
import { RegistrationSuccessPage } from './pages/RegistrationSuccessPage';

function ScrollManager() {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    if (hash) {
      const target = document.getElementById(hash.slice(1));
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
        return;
      }
    }
    window.scrollTo({ top: 0, left: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname, hash]);
  return null;
}

export function App() {
  return (
    <CampaignProvider>
      <BrowserRouter>
        <ScrollManager />
        <Routes>
          <Route path="/" element={<PublicLandingPage />} />
          <Route path="/success" element={<RegistrationSuccessPage />} />
          <Route path="/admin" element={<AdminDashboardPage />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </CampaignProvider>
  );
}

export default App;
