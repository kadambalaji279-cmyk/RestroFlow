import axios from 'axios';

export const API_BASE_URL = (import.meta.env.VITE_API_URL || 'http://localhost:8080/api').replace(/\/+$/, '');
/** Origin that serves `/uploads/**` (backend root without the `/api` suffix). */
export const API_ORIGIN = API_BASE_URL.replace(/\/api$/, '');

const TOKEN_KEY = 'rf_token';
const USER_KEY = 'rf_user';

export const tokenStore = {
  get: () => {
    try {
      return localStorage.getItem(TOKEN_KEY);
    } catch {
      return null;
    }
  },
  set: (token) => {
    try {
      localStorage.setItem(TOKEN_KEY, token);
    } catch {
      /* storage unavailable */
    }
  },
  clear: () => {
    try {
      localStorage.removeItem(TOKEN_KEY);
      localStorage.removeItem(USER_KEY);
    } catch {
      /* storage unavailable */
    }
  },
  getUser: () => {
    try {
      const raw = localStorage.getItem(USER_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  },
  setUser: (user) => {
    try {
      if (user) localStorage.setItem(USER_KEY, JSON.stringify(user));
      else localStorage.removeItem(USER_KEY);
    } catch {
      /* storage unavailable */
    }
  },
};

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 30000,
});

api.interceptors.request.use((config) => {
  const token = tokenStore.get();
  if (token) {
    config.headers = config.headers || {};
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

api.interceptors.response.use(
  (response) => response,
  (error) => {
    const status = error?.response?.status;
    const url = error?.config?.url || '';
    const hadToken = Boolean(error?.config?.headers?.Authorization);
    if (status === 401 && hadToken && !url.includes('/auth/login')) {
      tokenStore.clear();
      window.dispatchEvent(new CustomEvent('rf:unauthorized'));
    }
    return Promise.reject(error);
  }
);

/** Turn any axios / network error into a clean, human friendly sentence. */
export function getErrorMessage(error, fallback = 'Something went wrong. Please try again.') {
  if (!error) return fallback;
  if (error.__message) return error.__message;
  const res = error.response;
  if (!res) {
    if (error.code === 'ECONNABORTED') return 'The request timed out. Please try again.';
    if (error.message === 'Network Error') return 'Unable to reach the server. Check your connection and try again.';
    return error.message || fallback;
  }
  const data = res.data;
  if (data && typeof data === 'object') {
    if (Array.isArray(data.fieldErrors) && data.fieldErrors.length > 0) {
      const first = data.fieldErrors[0];
      if (first?.message) return first.message;
    }
    if (typeof data.message === 'string' && data.message.trim()) return data.message;
    if (typeof data.error === 'string' && data.error.trim() && data.error !== 'Error') {
      return data.error;
    }
  }
  if (res.status === 403) return 'You do not have permission to perform this action.';
  if (res.status === 404) return 'The requested record could not be found.';
  if (res.status >= 500) return 'The server ran into a problem. Please try again in a moment.';
  return fallback;
}

export function resolveAssetUrl(url) {
  if (!url) return '';
  const value = String(url).trim();
  if (!value) return '';
  if (/^(https?:|data:|blob:)/i.test(value)) return value;
  if (value.startsWith('/uploads/')) return `${API_ORIGIN}${value}`;
  return value;
}

/** Download a protected file (e.g. invoice PDF) through the authenticated axios instance. */
export async function downloadFile(url, fallbackName = 'download') {
  const res = await api.get(url, { responseType: 'blob' });
  let filename = fallbackName;
  const disposition = res.headers?.['content-disposition'];
  if (disposition) {
    const utf8 = /filename\*=UTF-8''([^;]+)/i.exec(disposition);
    const plain = /filename="?([^";]+)"?/i.exec(disposition);
    if (utf8?.[1]) filename = decodeURIComponent(utf8[1]);
    else if (plain?.[1]) filename = plain[1];
  }
  const blob = new Blob([res.data], { type: res.data?.type || 'application/octet-stream' });
  const objectUrl = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = objectUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(objectUrl), 5000);
  return filename;
}

export default api;
