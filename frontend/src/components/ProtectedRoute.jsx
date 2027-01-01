import React, { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import { apiFetch, clearSession } from '../lib/api';

const ProtectedRoute = ({ children }) => {
  const [session, setSession] = useState('checking');
  useEffect(() => {
    let active = true;
    if (!sessionStorage.getItem('token')) {
      clearSession();
      setSession('invalid');
      return;
    }
    apiFetch('/api/v1/auth/profile')
      .then(async (res) => {
        if (!res.ok) throw new Error('Invalid session');
        const user = await res.json();
        if (!active) return;
        sessionStorage.setItem('role', user.role);
        sessionStorage.setItem('username', user.full_name || user.email);
        setSession('valid');
      }).catch(() => {
        if (active) { clearSession(); setSession('invalid'); }
      });
    return () => { active = false; };
  }, []);
  if (session === 'checking') return <p className="p-8">Checking your session…</p>;
  if (session !== 'valid') return <Navigate to="/login" replace />;
  return children;
};

export default ProtectedRoute;
