import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from 'react';
import { api } from '../services/api.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const clearSession = useCallback(() => {
    setUser(null);
  }, []);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const data = await api.me();
      setUser(data?.user || null);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refresh();
  }, [refresh]);

  // Any 401 from the API (expired cookie, reset password, etc.) signs the user out.
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('wv:unauthorized', onUnauthorized);
    return () => window.removeEventListener('wv:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const data = await api.login({ email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const data = await api.register({ name, email, password });
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.logout();
    } finally {
      setUser(null);
    }
  }, []);

  const forgotPassword = useCallback((email) => api.forgotPassword({ email }), []);

  const resetPassword = useCallback(async (token, password) => {
    const data = await api.resetPassword({ token, password });
    if (data?.user) setUser(data.user);
    return data;
  }, []);

  const value = useMemo(() => ({
    user,
    setUser,
    loading,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    clearSession,
    refresh,
  }), [
    user,
    loading,
    login,
    register,
    logout,
    forgotPassword,
    resetPassword,
    clearSession,
    refresh,
  ]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth must be used inside AuthProvider');
  return context;
}
