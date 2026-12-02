import React, { useState, useEffect } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import { Loader2 } from 'lucide-react';

import Login from './pages/Login';
import CustomerApp from './pages/CustomerApp';
import RetailerApp from './pages/RetailerApp';
import AgentApp from './pages/AgentApp';
import AdminApp from './pages/AdminApp';

// Helper: Safely decode JWT payload as an instant fallback while server wakes up
const decodeTokenPayload = (token) => {
  try {
    const base64Url = token.split('.')[1];
    const base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
    const jsonPayload = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const parsed = JSON.parse(jsonPayload);
    return parsed.user || parsed;
  } catch (err) {
    return null;
  }
};

export default function App() {
  const [user, setUser] = useState(() => {
    // Synchronously restore user from token on initial load so refresh doesn't flash Login
    const token = localStorage.getItem('token');
    return token ? decodeTokenPayload(token) : null;
  });
  const [authLoading, setAuthLoading] = useState(true);

  const API_URL = import.meta.env.VITE_API_URL || '';

  useEffect(() => {
    const verifySession = async () => {
      const token = localStorage.getItem('token');
      if (!token) {
        setUser(null);
        setAuthLoading(false);
        return;
      }

      try {
        // Fetch fresh user profile from backend
        const res = await axios.get(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data) {
          setUser(res.data);
        }
      } catch (err) {
        // CRITICAL: Only log out if the backend explicitly rejects the token (401/403).
        // If Render is waking up or there is a network blip, keep the user logged in!
        if (err.response && (err.response.status === 401 || err.response.status === 403)) {
          localStorage.removeItem('token');
          setUser(null);
        }
      } finally {
        setAuthLoading(false);
      }
    };

    verifySession();
  }, [API_URL]);

  // Helper to route a logged-in user to their correct portal
  const getHomeRouteForRole = (role) => {
    if (role === 'admin') return '/admin';
    if (role === 'retailer') return '/retailer';
    if (role === 'delivery_agent') return '/agent';
    return '/';
  };

  // Show a clean loading screen while verifying session on refresh
  if (authLoading) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center text-indigo-600">
        <Loader2 className="w-10 h-10 animate-spin mb-3" />
        <p className="font-bold text-sm text-gray-500">Restoring session...</p>
      </div>
    );
  }

  return (
    <Router>
      <Routes>
        {/* LOGIN ROUTE */}
        <Route
          path="/login"
          element={
            user ? (
              <Navigate to={getHomeRouteForRole(user.role)} replace />
            ) : (
              <Login setUser={setUser} />
            )
          }
        />

        {/* CUSTOMER PORTAL */}
        <Route
          path="/"
          element={
            !user ? (
              <Login setUser={setUser} />
            ) : user.role === 'customer' ? (
              <CustomerApp />
            ) : (
              <Navigate to={getHomeRouteForRole(user.role)} replace />
            )
          }
        />

        {/* RETAILER PORTAL */}
        <Route
          path="/retailer/*"
          element={
            !user ? (
              <Login setUser={setUser} />
            ) : user.role === 'retailer' ? (
              <RetailerApp />
            ) : (
              <Navigate to={getHomeRouteForRole(user.role)} replace />
            )
          }
        />

        {/* DELIVERY AGENT PORTAL */}
        <Route
          path="/agent/*"
          element={
            !user ? (
              <Login setUser={setUser} />
            ) : user.role === 'delivery_agent' ? (
              <AgentApp />
            ) : (
              <Navigate to={getHomeRouteForRole(user.role)} replace />
            )
          }
        />

        {/* ADMIN PORTAL */}
        <Route
          path="/admin/*"
          element={
            !user ? (
              <Login setUser={setUser} />
            ) : user.role === 'admin' ? (
              <AdminApp />
            ) : (
              <Navigate to={getHomeRouteForRole(user.role)} replace />
            )
          }
        />

        {/* CATCH-ALL FALLBACK */}
        <Route
          path="*"
          element={
            <Navigate to={user ? getHomeRouteForRole(user.role) : '/'} replace />
          }
        />
      </Routes>
    </Router>
  );
}
