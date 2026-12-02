// Pequeño cliente HTTP basado en fetch. Añade el token de localStorage a cada petición.
export const TOKEN_KEY = 'xat_token';
const BASE = import.meta.env.VITE_API_URL || '/api';

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (t) => localStorage.setItem(TOKEN_KEY, t);
export const clearToken = () => localStorage.removeItem(TOKEN_KEY);

export async function api(path, { method = 'GET', body, auth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' };
  const token = getToken();
  if (auth && token) headers.Authorization = `Bearer ${token}`;

  let res;
  try {
    res = await fetch(`${BASE}${path}`, {
      method,
      headers,
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch {
    throw new Error('No se ha podido conectar con el servidor');
  }

  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && auth) {
      // Sesión caducada: avisamos al AuthContext para que cierre la sesión
      window.dispatchEvent(new Event('auth:expired'));
    }
    const err = new Error(data.message || `Error ${res.status}`);
    err.status = res.status;
    throw err;
  }
  return data;
}

// Sube una imagen (multipart/form-data) y devuelve su URL pública (/uploads/...)
export async function uploadImage(file) {
  const form = new FormData();
  form.append('image', file);
  let res;
  try {
    res = await fetch(`${BASE}/uploads`, {
      method: 'POST',
      headers: { Authorization: `Bearer ${getToken()}` },
      body: form,
    });
  } catch {
    throw new Error("No se ha podido subir la imagen");
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401) window.dispatchEvent(new Event('auth:expired'));
    throw new Error(data.message || 'Error al subir la imagen');
  }
  return data.url;
}
