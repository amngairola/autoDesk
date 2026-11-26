import React, { createContext, useContext, useState, useEffect } from 'react';
import api from '../api/axios';
import { queryClient } from '../api/queryClient';

const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(() => {
    try {
      const savedUser = localStorage.getItem('user');
      return savedUser ? JSON.parse(savedUser) : null;
    } catch {
      return null;
    }
  });
  const [token, setToken] = useState(() => localStorage.getItem('token') || null);
  const [loading, setLoading] = useState(true);

  // Verify and hydrate current user profile on initial load
  useEffect(() => {
    const fetchCurrentUser = async () => {
      const storedToken = localStorage.getItem('token');
      if (!storedToken) {
        setLoading(false);
        return;
      }

      try {
        const response = await api.get('/auth/me');
        if (response.data?.success && response.data?.data?.user) {
          const freshUser = response.data.data.user;
          setUser(freshUser);
          localStorage.setItem('user', JSON.stringify(freshUser));
        }
      } catch (err) {
        console.error('Session expired or invalid:', err?.response?.data?.message || err.message);
        localStorage.removeItem('token');
        localStorage.removeItem('user');
        queryClient.clear();
        setUser(null);
        setToken(null);
      } finally {
        setLoading(false);
      }
    };

    fetchCurrentUser();
  }, []);

  const login = async (email, password) => {
    // Clear any previous user's cached queries before establishing new session
    queryClient.clear();
    const response = await api.post('/auth/login', { email, password });
    const { user: loggedInUser, token: authToken } = response.data.data;

    localStorage.setItem('token', authToken);
    localStorage.setItem('user', JSON.stringify(loggedInUser));

    setToken(authToken);
    setUser(loggedInUser);

    return loggedInUser;
  };

  const register = async (name, email, password) => {
    // Clear any previous cached queries before establishing new session
    queryClient.clear();
    const response = await api.post('/auth/register', { name, email, password });
    const { user: registeredUser, token: authToken } = response.data.data;

    localStorage.setItem('token', authToken);
    localStorage.setItem('user', JSON.stringify(registeredUser));

    setToken(authToken);
    setUser(registeredUser);

    return registeredUser;
  };

  const logout = () => {
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    // Isolate data: Purge all queries from memory on logout
    queryClient.clear();
    setToken(null);
    setUser(null);
    window.location.href = '/login';
  };

  const value = {
    user,
    token,
    loading,
    isAuthenticated: Boolean(token && user),
    isAdmin: user?.role === 'ADMIN',
    login,
    register,
    logout,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};
