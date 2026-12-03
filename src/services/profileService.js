import { api } from './api.js';

const FRESH_DATA_HEADERS = {
  'Cache-Control': 'no-cache',
  Pragma: 'no-cache',
};

export async function getMyOrders(signal) {
  const response = await api.get('/pedidos/meus', {
    signal,
    headers: FRESH_DATA_HEADERS,
  });
  return response.data;
}

export async function updateMyProfile(data) {
  const response = await api.patch('/usuarios/me', data);
  return response.data;
}

export function resolveAvatarUrl(value) {
  if (typeof value !== 'string' || !value.trim()) return value;
  const apiBaseUrl = new URL(api.defaults.baseURL, window.location.origin);
  return new URL(value.trim(), `${apiBaseUrl.origin}/`).href;
}

function normalizeAvatarResponse(data) {
  if (!data || typeof data !== 'object') return data;

  const normalized = { ...data };
  if (typeof normalized.avatar_url === 'string') {
    normalized.avatar_url = resolveAvatarUrl(normalized.avatar_url);
  }
  for (const key of ['usuario', 'user', 'perfil', 'data']) {
    const profile = normalized[key];
    if (profile && typeof profile === 'object') {
      normalized[key] = {
        ...profile,
        ...(typeof profile.avatar_url === 'string'
          ? { avatar_url: resolveAvatarUrl(profile.avatar_url) }
          : {}),
      };
    }
  }
  return normalized;
}

export async function uploadMyAvatar(file) {
  if (typeof Blob === 'undefined' || !(file instanceof Blob)) {
    throw new TypeError('A foto de perfil precisa ser um arquivo válido.');
  }

  const formData = new FormData();
  formData.append('file', file);
  const response = await api.post('/usuarios/me/avatar', formData, {
    headers: { 'Content-Type': undefined },
  });
  return normalizeAvatarResponse(response.data);
}

export async function changeMyPassword(data) {
  const response = await api.post('/usuarios/me/alterar-senha', data);
  return response.data;
}

export async function requestPasswordRecovery(email) {
  const response = await api.post('/auth/recuperar-senha', {
    email: email.trim().toLowerCase(),
  });
  return response.data;
}
