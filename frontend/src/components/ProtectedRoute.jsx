import { useEffect, useState } from 'react';
import { Navigate } from 'react-router-dom';
import api from '../api';
import { FullPageLoader } from './LoadingUI';
import { useToast } from './Toast';
import { isJwtExpired, isStopwatchExpired } from './session';

export default function ProtectedRoute({ children, allowedRoles = null, allowGuest = false }) {
  const toast = useToast();
  const token = localStorage.getItem('token');
  const guestName = localStorage.getItem('guestName');

  const isTokenExpired = Boolean(token && (isJwtExpired(token) || isStopwatchExpired()));
  const hasValidToken = Boolean(token && !isTokenExpired);
  const rolesKey = allowedRoles ? allowedRoles.join(',') : '';

  const [status, setStatus] = useState(() => {
    if (isTokenExpired) return 'redirect-login';
    if (allowGuest) {
      return hasValidToken || guestName ? 'allowed' : 'redirect-login';
    }
    if (!hasValidToken) {
      return guestName ? 'redirect-lost' : 'redirect-login';
    }
    return 'checking';
  });

  useEffect(() => {
    // 1. Expired JWT or 1-hour stopwatch check: shred storage and notify once
    if (isTokenExpired) {
      if (localStorage.getItem('token')) {
        localStorage.clear();
        toast.info("Your secure session has expired. Please log in again.", 7000);
      }
      setStatus('redirect-login');
      return;
    }

    // 2. Guest-friendly pages (/lost, /found)
    if (allowGuest) {
      if (!hasValidToken && !guestName) {
        setStatus('redirect-login');
        return;
      }
      setStatus('allowed');

      // If logged in, quietly sync real role from Django to prevent localStorage tampering
      if (hasValidToken) {
        api.get('users/profile/')
          .then((res) => localStorage.setItem('role', res.data.role))
          .catch(() => {});
      }
      return;
    }

    // 3. No valid token on protected pages (/account, /support, /reports, /history)
    if (!hasValidToken) {
      setStatus(guestName ? 'redirect-lost' : 'redirect-login');
      return;
    }

    // 4. Server-verified role check against Django
    let isMounted = true;
    const requiredRoles = rolesKey ? rolesKey.split(',') : null;

    const verifySession = async () => {
      try {
        const response = await api.get('users/profile/');
        const realRole = response.data.role;
        localStorage.setItem('role', realRole);

        if (!isMounted) return;

        if (requiredRoles && !requiredRoles.includes(realRole)) {
          setStatus('redirect-lost');
        } else {
          setStatus('allowed');
        }
      } catch (error) {
        if (!isMounted) return;
        if (error.response?.status === 401) {
          localStorage.clear();
          setStatus('redirect-login');
        } else {
          setStatus('redirect-lost');
        }
      }
    };

    verifySession();

    return () => {
      isMounted = false;
    };
  }, [token, guestName, isTokenExpired, hasValidToken, allowGuest, rolesKey, toast]);

  if (status === 'checking') {
    return <FullPageLoader message="Verifying access..." />;
  }

  if (status === 'redirect-login') {
    return <Navigate to="/" replace />;
  }

  if (status === 'redirect-lost') {
    return <Navigate to="/lost" replace />;
  }

  return children;
}
