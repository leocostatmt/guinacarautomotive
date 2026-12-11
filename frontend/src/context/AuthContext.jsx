import { createContext, useContext, useState, useEffect, useCallback, useRef } from 'react';
import toast from 'react-hot-toast';
import { API_BASE_URL } from '../services/api';

const AuthContext = createContext();

const LAST_ACTIVITY_KEY = 'guinacar_last_activity';
const IDLE_TIMEOUT_STAFF_MS = 30 * 60 * 1000; // 30 minutos para ADMIN / FUNCIONARIO
const IDLE_TIMEOUT_CLIENT_MS = 2 * 60 * 60 * 1000; // 2 horas para CLIENTE
const ACTIVITY_THROTTLE_MS = 15 * 1000;
const SESSION_CHECK_INTERVAL_MS = 15 * 1000;

function parseJwtExpirationMs(token) {
  if (!token || typeof token !== 'string') return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const base64 = parts[1].replace(/-/g, '+').replace(/_/g, '/');
    const json = decodeURIComponent(
      atob(base64)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );
    const payload = JSON.parse(json);
    return typeof payload?.exp === 'number' ? payload.exp * 1000 : null;
  } catch {
    return null;
  }
}

function getIdleLimitMs(role) {
  return role === 'ADMIN' || role === 'FUNCIONARIO'
    ? IDLE_TIMEOUT_STAFF_MS
    : IDLE_TIMEOUT_CLIENT_MS;
}

export function AuthProvider({ children }) {
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [user, setUser] = useState(null);
  const [loadingUser, setLoadingUser] = useState(() => Boolean(localStorage.getItem('token')));
  const lastWriteRef = useRef(0);

  const logout = useCallback((reasonMessage = null) => {
    localStorage.removeItem('token');
    localStorage.removeItem(LAST_ACTIVITY_KEY);
    setIsLoggedIn(false);
    setUser(null);
    setLoadingUser(false);
    if (typeof reasonMessage === 'string' && reasonMessage.trim()) {
      toast.error(reasonMessage, { id: 'session-expired-toast' });
    }
  }, []);

  const touchActivity = useCallback((force = false) => {
    const now = Date.now();
    if (!force && now - lastWriteRef.current < ACTIVITY_THROTTLE_MS) {
      return;
    }
    lastWriteRef.current = now;
    try {
      localStorage.setItem(LAST_ACTIVITY_KEY, String(now));
    } catch {
      // ignore storage errors
    }
  }, []);

  const fetchUserProfile = useCallback(async (token) => {
    if (!token) {
      setIsLoggedIn(false);
      setUser(null);
      setLoadingUser(false);
      return;
    }

    const expMs = parseJwtExpirationMs(token);
    if (expMs && Date.now() >= expMs) {
      logout('Sua sessão expirou. Faça login novamente.');
      return;
    }

    setLoadingUser(true);
    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
        headers: { Authorization: `Bearer ${token}` },
      });

      if (response.ok) {
        const userData = await response.json();
        const idleLimit = getIdleLimitMs(userData?.role);
        const savedLast = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || 0);
        if (savedLast > 0 && Date.now() - savedLast >= idleLimit) {
          logout('Sua sessão expirou por inatividade. Faça login novamente.');
          return;
        }
        setUser(userData);
        setIsLoggedIn(true);
        touchActivity(true);
      } else {
        logout();
      }
    } catch (error) {
      console.error('Erro ao validar sessão do usuário:', error);
      setIsLoggedIn(false);
      setUser(null);
    } finally {
      setLoadingUser(false);
    }
  }, [logout, touchActivity]);

  useEffect(() => {
    const token = localStorage.getItem('token');
    if (token) {
      fetchUserProfile(token);
    } else {
      setLoadingUser(false);
    }
  }, [fetchUserProfile]);

  // Monitora inatividade (30 min ADMIN/FUNCIONARIO, 2h CLIENTE) + expiração proativa do JWT
  useEffect(() => {
    if (!isLoggedIn || !user) return;

    const idleLimitMs = getIdleLimitMs(user.role);
    const events = ['mousemove', 'mousedown', 'keydown', 'scroll', 'touchstart', 'click'];

    const checkSession = () => {
      const token = localStorage.getItem('token');
      if (!token) {
        logout();
        return;
      }

      const expMs = parseJwtExpirationMs(token);
      if (expMs && Date.now() >= expMs) {
        logout('Sua sessão expirou. Faça login novamente.');
        return;
      }

      const lastActivity = Number(localStorage.getItem(LAST_ACTIVITY_KEY) || Date.now());
      if (Date.now() - lastActivity >= idleLimitMs) {
        logout('Sua sessão expirou por inatividade. Faça login novamente.');
      }
    };

    const onActivity = () => touchActivity(false);
    const onVisibilityOrFocus = () => {
      if (document.visibilityState === 'visible') {
        checkSession();
      }
    };

    events.forEach((ev) => window.addEventListener(ev, onActivity, { passive: true }));
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);

    const intervalId = window.setInterval(checkSession, SESSION_CHECK_INTERVAL_MS);

    return () => {
      events.forEach((ev) => window.removeEventListener(ev, onActivity));
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
      window.clearInterval(intervalId);
    };
  }, [isLoggedIn, user, logout, touchActivity]);

  // Sincronização entre abas: se deslogar em uma aba, encerra nas outras instantaneamente
  useEffect(() => {
    const onStorage = (e) => {
      if (e.key === 'token' && !e.newValue) {
        setIsLoggedIn(false);
        setUser(null);
        setLoadingUser(false);
      }
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, []);

  const login = (token, initialUser = null) => {
    localStorage.setItem('token', token);
    touchActivity(true);
    if (initialUser) {
      setUser(initialUser);
      setIsLoggedIn(true);
      setLoadingUser(false);
    }
    fetchUserProfile(token);
  };

  const refreshUser = () => {
    const token = localStorage.getItem('token');
    if (token) {
      return fetchUserProfile(token);
    }
  };

  return (
    <AuthContext.Provider value={{ isLoggedIn, user, setUser, loadingUser, login, logout, refreshUser }}>
      {children}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);
