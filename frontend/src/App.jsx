import { useState, useEffect } from 'react';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import Onboarding from './pages/Onboarding.jsx';
import Dashboard from './pages/Dashboard.jsx';
import LogDay from './pages/LogDay.jsx';
import History from './pages/History.jsx';
import Insights from './pages/Insights.jsx';
import Settings from './pages/Settings.jsx';
import Nav from './components/Nav.jsx';

export default function App() {
  const [userId, setUserId] = useState(() => localStorage.getItem('burnout_user_id'));

  // Register service worker on first load
  useEffect(() => {
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js', { scope: '/' })
        .then(reg => console.log('[sw] registered', reg.scope))
        .catch(err => console.warn('[sw] registration failed:', err));
    }
  }, []);

  if (!userId) {
    return <Onboarding onComplete={(id) => {
      localStorage.setItem('burnout_user_id', id);
      setUserId(id);
    }} />;
  }

  return (
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<Dashboard userId={userId} />} />
        <Route path="/log" element={<LogDay userId={userId} />} />
        <Route path="/history" element={<History userId={userId} />} />
        <Route path="/insights" element={<Insights userId={userId} />} />
        <Route path="/settings" element={<Settings userId={userId} />} />
        <Route path="*" element={<Navigate to="/" />} />
      </Routes>
      <Nav />
    </BrowserRouter>
  );
}
