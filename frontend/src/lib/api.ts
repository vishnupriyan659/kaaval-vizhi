import { io, Socket } from 'socket.io-client';

export const API_BASE = (import.meta.env.VITE_API_BASE_URL || 'http://127.0.0.1:4000').replace(/\/+$/, '');
const SOCKET_URL = (import.meta.env.VITE_SOCKET_URL || API_BASE).replace(/\/+$/, '');

export function getToken(): string | null {
  return localStorage.getItem('vigil_token');
}

export function setAuthSession(token: string, user: any) {
  localStorage.setItem('vigil_token', token);
  localStorage.setItem('vigil_user', JSON.stringify(user));
}

export function getStoredUser(): any | null {
  try {
    const raw = localStorage.getItem('vigil_user');
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearAuthSession() {
  localStorage.removeItem('vigil_token');
  localStorage.removeItem('vigil_user');
}

export async function apiRequest<T = any>(
  path: string,
  options: { method?: string; body?: any; isFormData?: boolean } = {}
): Promise<T> {
  const token = getToken();
  const headers: Record<string, string> = {};
  if (token) headers.Authorization = `Bearer ${token}`;
  if (!options.isFormData && options.body !== undefined) {
    headers['Content-Type'] = 'application/json';
  }
  const resp = await fetch(`${API_BASE}${path}`, {
    method: options.method || 'GET',
    headers,
    body: options.isFormData ? options.body : options.body !== undefined ? JSON.stringify(options.body) : undefined,
  });
  const data = await resp.json().catch(() => ({}));
  if (!resp.ok) {
    throw new Error(data.error || `Request failed (${resp.status})`);
  }
  return data as T;
}

export function downloadWithAuth(path: string, filename: string) {
  const token = getToken();
  const sep = path.includes('?') ? '&' : '?';
  const url = `${API_BASE}${path}${token ? `${sep}token=${encodeURIComponent(token)}` : ''}`;
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

let socketInstance: Socket | null = null;
export function getSocket(): Socket {
  if (!socketInstance) {
    socketInstance = io(SOCKET_URL, { transports: ['websocket', 'polling'] });
  }
  return socketInstance;
}

export function formatINR(val: number | undefined | null): string {
  const n = Number(val || 0);
  return `₹${n.toLocaleString('en-IN')}`;
}
