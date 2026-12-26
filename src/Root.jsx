import React from 'react';
import { Route, Routes, useLocation } from 'react-router-dom';
import { LoaderCircle } from 'lucide-react';
import App from './App.jsx';
import { WarrantyProvider } from './context/WarrantyContext.jsx';
import { useAuth } from './context/AuthContext.jsx';
import LoginPage from './pages/LoginPage.jsx';
import RegisterPage from './pages/RegisterPage.jsx';
import ForgotPasswordPage from './pages/ForgotPasswordPage.jsx';
import ResetPasswordPage from './pages/ResetPasswordPage.jsx';
import AdminPage from './pages/AdminPage.jsx';

function Splash() {
  return (
    <div className="app-state">
      <div className="app-state-card">
        <div className="app-state-icon">
          <LoaderCircle size={27} className="spin" />
        </div>
        <h1>Opening your vault</h1>
        <p>Checking your session…</p>
      </div>
    </div>
  );
}

export default function Root() {
  const { user, loading } = useAuth();
  const location = useLocation();

  if (loading) return <Splash />;

  // Reset links must work even if someone is already signed in.
  if (location.pathname === '/reset-password') {
    return <ResetPasswordPage />;
  }

  // Hidden admin portal: works signed out (admin login) and is separate from
  // the user-facing vault/provider tree.
  if (location.pathname === '/admin') {
    return <AdminPage />;
  }

  if (!user) {
    return (
      <Routes>
        <Route path="/register" element={<RegisterPage />} />
        <Route path="/forgot-password" element={<ForgotPasswordPage />} />
        <Route path="*" element={<LoginPage />} />
      </Routes>
    );
  }

  return (
    <WarrantyProvider key={user.id}>
      <App />
    </WarrantyProvider>
  );
}

