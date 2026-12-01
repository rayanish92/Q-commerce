// src/hooks/usePortalAuth.js
import { useState, useCallback, useEffect } from 'react';

export function usePortalAuth(role) {
  // role: 'customer' | 'retailer' | 'agent' | 'admin'
  const STORAGE_KEY = `qc_auth_${role}`;

  const [auth, setAuth] = useState(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      return saved ? JSON.parse(saved) : null;
    } catch {
      localStorage.removeItem(STORAGE_KEY);
      return null;
    }
  });

  const login = useCallback((userData, token = null) => {
    const payload = { user: userData, token };
    localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
    setAuth(payload);
  }, [STORAGE_KEY]);

  const updateUser = useCallback((partialUser) => {
    setAuth((prev) => {
      if (!prev) return prev;
      const updated = { ...prev, user: { ...prev.user, ...partialUser } };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
      return updated;
    });
  }, [STORAGE_KEY]);

  const logout = useCallback(() => {
    localStorage.removeItem(STORAGE_KEY);
    setAuth(null);
  }, [STORAGE_KEY]);

  // Keep login/logout synced if the same portal is open in 2 tabs
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === STORAGE_KEY) {
        setAuth(e.newValue ? JSON.parse(e.newValue) : null);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [STORAGE_KEY]);

  return {
    user: auth?.user || null,
    token: auth?.token || null,
    isAuthenticated: Boolean(auth?.user),
    login,
    updateUser,
    logout,
  };
}
