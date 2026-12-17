import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import api, { tokenStore } from '../api/client';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => (tokenStore.get() ? tokenStore.getUser() : null));
  const [initializing, setInitializing] = useState(() => Boolean(tokenStore.get()));

  const clearSession = useCallback(() => {
    tokenStore.clear();
    setUser(null);
  }, []);

  // Validate a stored token once on boot and refresh the user profile.
  useEffect(() => {
    let active = true;
    const token = tokenStore.get();
    if (!token) {
      setInitializing(false);
      return undefined;
    }
    (async () => {
      try {
        const { data } = await api.get('/auth/me');
        if (!active) return;
        tokenStore.setUser(data);
        setUser(data);
      } catch {
        if (active) clearSession();
      } finally {
        if (active) setInitializing(false);
      }
    })();
    return () => {
      active = false;
    };
  }, [clearSession]);

  // React to expired / revoked tokens detected by the axios interceptor.
  useEffect(() => {
    const onUnauthorized = () => setUser(null);
    window.addEventListener('rf:unauthorized', onUnauthorized);
    return () => window.removeEventListener('rf:unauthorized', onUnauthorized);
  }, []);

  const login = useCallback(async (email, password) => {
    const { data } = await api.post('/auth/login', { email: email.trim(), password });
    tokenStore.set(data.token);
    tokenStore.setUser(data.user);
    setUser(data.user);
    return data.user;
  }, []);

  const logout = useCallback(async () => {
    try {
      await api.post('/auth/logout');
    } catch {
      /* stateless logout: ignore network errors */
    }
    clearSession();
  }, [clearSession]);

  const updateUser = useCallback((next) => {
    tokenStore.setUser(next);
    setUser(next);
  }, []);

  const value = useMemo(
    () => ({
      user,
      role: user?.role || null,
      isAuthenticated: Boolean(user),
      isAdmin: user?.role === 'ADMIN',
      initializing,
      login,
      logout,
      updateUser,
      hasRole: (...roles) => Boolean(user && roles.includes(user.role)),
    }),
    [user, initializing, login, logout, updateUser]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within an AuthProvider');
  return ctx;
}
