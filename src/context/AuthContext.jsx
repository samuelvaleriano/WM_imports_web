import { createContext, useContext, useEffect, useState } from 'react';
import { authService } from '../services/authService.js';
import { resolveAvatarUrl } from '../services/profileService.js';
import { getUserAvatar } from '../utils/userProfile.js';

const AuthContext = createContext(null);

function getUserFromResponse(response) {
  let userData = response?.data ?? response;
  while (userData && typeof userData === 'object' && !Array.isArray(userData)) {
    const nestedUser =
      userData.usuario || userData.user || userData.perfil || userData.profile;
    if (nestedUser && typeof nestedUser === 'object') {
      userData = nestedUser;
    } else if (
      userData.data &&
      typeof userData.data === 'object' &&
      !Array.isArray(userData.data)
    ) {
      userData = userData.data;
    } else {
      return userData;
    }
  }
  return {};
}

function normalizeUser(userData, fallbackUser = {}) {
  const user = { ...fallbackUser, ...getUserFromResponse(userData) };
  const avatarUrl = Object.prototype.hasOwnProperty.call(user, 'avatar_url')
    ? user.avatar_url
    : getUserAvatar(user);
  if (typeof avatarUrl === 'string' && avatarUrl.trim()) {
    user.avatar_url = resolveAvatarUrl(avatarUrl);
  }

  const role = String(user.role || '').toLowerCase();
  if (role === 'admin' || role === 'lojista') {
    user.role = 'admin';
  } else if (
    ['cliente', 'customer', 'user', 'usuario'].includes(role)
  ) {
    user.role = 'customer';
  }
  return user;
}

function persistUser(user) {
  localStorage.setItem('wm_imports_user', JSON.stringify(user));
}

function clearStoredSession() {
  localStorage.removeItem('wm_imports_token');
  localStorage.removeItem('@WMImports:token');
  localStorage.removeItem('wm_imports_user');
}

function loadStoredSession() {
  try {
    const storedToken =
      localStorage.getItem('wm_imports_token') ||
      localStorage.getItem('@WMImports:token');
    const storedUser = localStorage.getItem('wm_imports_user');
    if (storedToken) {
      return {
        token: storedToken,
        user: storedUser ? normalizeUser(JSON.parse(storedUser)) : null,
      };
    }
  } catch (error) {
    console.error('Erro ao restaurar a sessão:', error);
    clearStoredSession();
  }
  return { token: null, user: null };
}

export const AuthProvider = ({ children }) => {
  const [storedSession] = useState(loadStoredSession);
  const [user, setUser] = useState(storedSession.user);
  const [token, setToken] = useState(storedSession.token);
  const [loading, setLoading] = useState(Boolean(storedSession.token));

  useEffect(() => {
    if (!storedSession.token) return undefined;
    let active = true;
    authService
      .getProfile()
      .then((profile) => {
        if (!active) return;
        const freshUser = normalizeUser(profile, storedSession.user);
        setUser(freshUser);
        persistUser(freshUser);
      })
      .catch((error) => {
        if (active) {
          console.error('Erro ao sincronizar o perfil da sessão:', error);
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [storedSession]);

  const login = async (userData, jwtToken) => {
    setLoading(true);
    localStorage.setItem('wm_imports_token', jwtToken);
    localStorage.setItem('@WMImports:token', jwtToken);
    try {
      const profile = await authService.getProfile();
      const syncedUser = normalizeUser(profile, userData);
      setUser(syncedUser);
      setToken(jwtToken);
      persistUser(syncedUser);
      return syncedUser;
    } catch (error) {
      clearStoredSession();
      setUser(null);
      setToken(null);
      throw error;
    } finally {
      setLoading(false);
    }
  };

  const updateUser = (userData) => {
    const updatedUser = normalizeUser(userData, user || {});
    setUser(updatedUser);
    persistUser(updatedUser);
  };


  const logout = () => {
    setUser(null);
    setToken(null);
    setLoading(false);
    clearStoredSession();
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        isAuthenticated: !!token,
        loading,
        login,
        updateUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};

// The auth hook shares this module with its provider for existing consumers.
// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth deve ser usado dentro de um AuthProvider');
  }
  return context;
}