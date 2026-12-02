import { createContext, useCallback, useContext, useEffect, useMemo, useReducer } from 'react';
import { api, clearToken, getToken, setToken } from '../api';

const AuthContext = createContext(null);

const initialState = {
  user: null,
  token: getToken(),
  loading: !!getToken(), // si hay token, hay que validarlo antes de mostrar nada
};

function authReducer(state, action) {
  switch (action.type) {
    case 'LOGIN':
      return { user: action.user, token: action.token, loading: false };
    case 'SET_USER':
      return { ...state, user: action.user, loading: false };
    case 'LOGOUT':
      return { user: null, token: null, loading: false };
    default:
      return state;
  }
}

export function AuthProvider({ children }) {
  const [state, dispatch] = useReducer(authReducer, initialState);

  const logout = useCallback(() => {
    clearToken();
    dispatch({ type: 'LOGOUT' });
  }, []);

  // Al cargar la app, validamos el token guardado en localStorage
  useEffect(() => {
    if (!state.token) return;
    let cancelled = false;
    api('/auth/me')
      .then(({ user }) => !cancelled && dispatch({ type: 'SET_USER', user }))
      .catch(() => !cancelled && logout());
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Cualquier 401 de la API cierra la sesión
  useEffect(() => {
    window.addEventListener('auth:expired', logout);
    return () => window.removeEventListener('auth:expired', logout);
  }, [logout]);

  const login = useCallback(async (email, password) => {
    const { token, user } = await api('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false,
    });
    setToken(token);
    dispatch({ type: 'LOGIN', token, user });
  }, []);

  const register = useCallback(async (username, email, password) => {
    const { token, user } = await api('/auth/register', {
      method: 'POST',
      body: { username, email, password },
      auth: false,
    });
    setToken(token);
    dispatch({ type: 'LOGIN', token, user });
  }, []);

  const value = useMemo(
    () => ({
      ...state,
      isAdmin: ['admin', 'superadmin'].includes(state.user?.role),
      isSuperadmin: state.user?.role === 'superadmin',
      login,
      register,
      logout,
    }),
    [state, login, register, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth debe usarse dentro de un AuthProvider');
  return ctx;
}
