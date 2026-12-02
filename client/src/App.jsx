import React, { useState, useEffect, useRef } from 'react';
import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import axios from 'axios';
import { Loader2, ShoppingBag, Mail, Lock, User, Phone, ArrowRight } from 'lucide-react';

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

// Built-in Login & Customer Registration Screen (with Google Login for Customers)
function AuthScreen({ setUser, isCustomerPortal = false }) {
  const [isRegister, setIsRegister] = useState(false);
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    contactNumber: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const googleBtnRef = useRef(null);

  const API_URL = import.meta.env.VITE_API_URL || '';
  const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

  // Initialize Google Identity Services button on the Customer portal
  useEffect(() => {
    if (!isCustomerPortal || !GOOGLE_CLIENT_ID) return;

    const handleGoogleCallback = async (response) => {
      setSubmitting(true);
      setError('');
      try {
        const googleProfile = decodeTokenPayload(response.credential);
        const res = await axios.post(`${API_URL}/api/auth/google`, {
          credential: response.credential,
          token: response.credential,
          email: googleProfile?.email,
          name: googleProfile?.name,
          profilePic: googleProfile?.picture,
        });

        const token = res.data.token;
        if (!token) {
          setError('Google login failed: No token received from server.');
          setSubmitting(false);
          return;
        }

        localStorage.setItem('token', token);
        const decodedUser = res.data.user || decodeTokenPayload(token) || {};
        if (!decodedUser.profilePic && googleProfile?.picture) {
          decodedUser.profilePic = googleProfile.picture;
        }
        setUser(decodedUser);
      } catch (err) {
        setError(err.response?.data?.message || 'Google Sign-In failed. Please try again.');
      } finally {
        setSubmitting(false);
      }
    };

    const renderGoogleButton = () => {
      if (window.google && googleBtnRef.current) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleCallback,
        });
        googleBtnRef.current.innerHTML = '';
        window.google.accounts.id.renderButton(googleBtnRef.current, {
          theme: 'outline',
          size: 'large',
          width: 340,
          text: 'continue_with',
          shape: 'pill',
        });
      }
    };

    if (window.google && window.google.accounts) {
      renderGoogleButton();
    } else {
      let script = document.querySelector('#google-gsi-script');
      if (!script) {
        script = document.createElement('script');
        script.id = 'google-gsi-script';
        script.src = 'https://accounts.google.com/gsi/client';
        script.async = true;
        script.defer = true;
        script.onload = renderGoogleButton;
        document.head.appendChild(script);
      } else {
        script.addEventListener('load', renderGoogleButton);
      }
    }
  }, [isCustomerPortal, GOOGLE_CLIENT_ID, API_URL, setUser]);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setSubmitting(true);
    setError('');

    try {
      const endpoint = isRegister ? '/api/auth/register' : '/api/auth/login';
      const payload = isRegister
        ? { ...formData, role: 'customer' }
        : { email: formData.email, password: formData.password };

      const res = await axios.post(`${API_URL}${endpoint}`, payload);
      const token = res.data.token;

      if (!token) {
        setError('Authentication failed: No token received from server.');
        setSubmitting(false);
        return;
      }

      localStorage.setItem('token', token);
      const userData = res.data.user || decodeTokenPayload(token);
      setUser(userData);
    } catch (err) {
      setError(err.response?.data?.message || 'Invalid credentials or server error.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen bg-gradient-to-br from-indigo-600 via-indigo-700 to-purple-800 flex items-center justify-center p-4">
      <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl overflow-hidden">
        <div className="bg-indigo-600 p-6 text-white text-center">
          <div className="w-14 h-14 bg-white/20 rounded-2xl flex items-center justify-center mx-auto mb-3">
            <ShoppingBag className="w-8 h-8 text-white" />
          </div>
          <h1 className="text-2xl font-black tracking-tight">QuickComm</h1>
          <p className="text-indigo-200 text-xs font-medium mt-1">
            {isCustomerPortal
              ? isRegister
                ? 'Create your customer account'
                : 'Sign in to start shopping'
              : 'Staff & Partner Portal Sign In'}
          </p>
        </div>

        <div className="p-6">
          {/* GOOGLE LOGIN SECTION (Customer Page Only) */}
          {isCustomerPortal && (
            <div className="mb-5">
              {GOOGLE_CLIENT_ID ? (
                <div ref={googleBtnRef} className="w-full flex justify-center min-h-[44px]" />
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold text-center">
                  Add <code className="font-mono font-bold">VITE_GOOGLE_CLIENT_ID</code> in Render Environment Variables to enable Google Sign-In.
                </div>
              )}

              <div className="relative flex py-4 items-center">
                <div className="flex-grow border-t border-gray-200"></div>
                <span className="flex-shrink-0 mx-3 text-gray-400 text-[11px] font-bold uppercase tracking-wider">
                  Or continue with email
                </span>
                <div className="flex-grow border-t border-gray-200"></div>
              </div>
            </div>
          )}

          {/* SIGN IN / SIGN UP TABS (Customer Portal Only) */}
          {isCustomerPortal && (
            <div className="flex bg-gray-100 p-1 rounded-xl mb-5">
              <button
                type="button"
                onClick={() => { setIsRegister(false); setError(''); }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${
                  !isRegister ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500'
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => { setIsRegister(true); setError(''); }}
                className={`flex-1 py-2 rounded-lg text-sm font-bold transition ${
                  isRegister ? 'bg-white text-indigo-600 shadow-sm' : 'text-gray-500'
                }`}
              >
                Sign Up
              </button>
            </div>
          )}

          {error && (
            <div className="mb-4 p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-bold text-center">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {isCustomerPortal && isRegister && (
              <>
                <div className="relative">
                  <User className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    placeholder="Full Name"
                    required
                    value={formData.name}
                    onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
                <div className="relative">
                  <Phone className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
                  <input
                    type="text"
                    placeholder="Phone Number"
                    required
                    value={formData.contactNumber}
                    onChange={(e) => setFormData({ ...formData, contactNumber: e.target.value })}
                    className="w-full pl-10 pr-4 py-3 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>
              </>
            )}

            <div className="relative">
              <Mail className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
              <input
                type="email"
                placeholder="Email Address"
                required
                value={formData.email}
                onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                className="w-full pl-10 pr-4 py-3 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <div className="relative">
              <Lock className="w-5 h-5 text-gray-400 absolute left-3 top-3.5" />
              <input
                type="password"
                placeholder="Password"
                required
                value={formData.password}
                onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                className="w-full pl-10 pr-4 py-3 border rounded-xl text-sm outline-none focus:ring-2 focus:ring-indigo-500"
              />
            </div>

            <button
              type="submit"
              disabled={submitting}
              className="w-full bg-indigo-600 hover:bg-indigo-700 text-white font-extrabold py-3.5 rounded-xl shadow-lg flex items-center justify-center gap-2 transition disabled:opacity-60"
            >
              {submitting ? (
                <Loader2 className="w-5 h-5 animate-spin" />
              ) : (
                <>
                  {isCustomerPortal && isRegister ? 'Create Account' : 'Continue'} <ArrowRight className="w-4 h-4" />
                </>
              )}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}

export default function App() {
  const [user, setUser] = useState(() => {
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
        const res = await axios.get(`${API_URL}/api/auth/me`, {
          headers: { Authorization: `Bearer ${token}` },
        });
        if (res.data) {
          setUser(res.data);
        }
      } catch (err) {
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

  const getHomeRouteForRole = (role) => {
    if (role === 'admin') return '/admin';
    if (role === 'retailer') return '/retailer';
    if (role === 'delivery_agent') return '/agent';
    return '/';
  };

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
              <AuthScreen setUser={setUser} isCustomerPortal={true} />
            )
          }
        />

        {/* CUSTOMER PORTAL */}
        <Route
          path="/"
          element={
            !user ? (
              <AuthScreen setUser={setUser} isCustomerPortal={true} />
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
              <AuthScreen setUser={setUser} isCustomerPortal={false} />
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
              <AuthScreen setUser={setUser} isCustomerPortal={false} />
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
              <AuthScreen setUser={setUser} isCustomerPortal={false} />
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
