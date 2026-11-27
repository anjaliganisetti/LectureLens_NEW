import React, { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import {
  api,
  clearStoredAuth,
  getStoredToken,
  getStoredUser,
  setStoredAuth,
} from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(() => getStoredUser());
  const [token, setToken] = useState(() => getStoredToken());
  const [loading, setLoading] = useState(() => Boolean(getStoredToken()) && !getStoredUser());
  const initializedRef = useRef(false);

  const logout = useCallback(() => {
    clearStoredAuth();
    setToken(null);
    setUser(null);
    setLoading(false);
  }, []);

  const refreshProfile = useCallback(async () => {
    const activeToken = getStoredToken();
    if (!activeToken) {
      setLoading(false);
      return null;
    }
    try {
      const data = await api.getProfile();
      setUser(data.user);
      setStoredAuth(activeToken, data.user);
      return data.user;
    } catch (err) {
      if (err?.status === 401 || err?.status === 422) {
        logout();
      }
      return null;
    } finally {
      setLoading(false);
    }
  }, [logout]);

  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    if (getStoredToken()) {
      refreshProfile();
    } else {
      setLoading(false);
    }
  }, [refreshProfile]);

  const login = async (email, password) => {
    const data = await api.login({ email, password });
    setStoredAuth(data.access_token, data.user);
    setToken(data.access_token);
    setUser(data.user);
    setLoading(false);
    return data.user;
  };

  const register = async (full_name, email, password, confirm_password) => {
    const data = await api.register({ full_name, email, password, confirm_password });
    setStoredAuth(data.access_token, data.user);
    setToken(data.access_token);
    setUser(data.user);
    setLoading(false);
    return data.user;
  };

  const updateProfile = async (payload) => {
    const data = await api.updateProfile(payload);
    setUser(data.user);
    setStoredAuth(getStoredToken(), data.user);
    return data.user;
  };

  const changePassword = async (current_password, new_password) => {
    return api.changePassword({ current_password, new_password });
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(token),
        login,
        register,
        logout,
        refreshProfile,
        updateProfile,
        changePassword,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error('useAuth must be used inside an AuthProvider');
  }
  return ctx;
}
