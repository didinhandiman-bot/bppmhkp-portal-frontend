import API, {
  TOKEN_STORAGE_KEY,
  USER_STORAGE_KEY,
  clearAuthState,
  readToken,
} from './api';
import type {
  AuthTokenPayload,
  AuthUser,
  LoginResponse,
  MeResponse,
} from '../types/api';

/**
 * Body yang dibaca backend pada `POST /api/v1/auth/login`.
 * Backend men-destructure `{ username, password }` — bukan `email`.
 * Backend tidak memvalidasi captcha sama sekali.
 */
export interface LoginCredentials {
  username: string;
  password: string;
}

export const loginApi = async (credentials: LoginCredentials): Promise<LoginResponse> => {
  // baseURL diambil dari VITE_API_BASE_URL (= /api/v1/auth), jadi path relatif
  // ini membentuk POST /api/v1/auth/login sesuai app.js backend.
  const response = await API.post<LoginResponse>('/login', credentials);
  return response.data;
};

export const getMeApi = async (): Promise<MeResponse> => {
  const response = await API.get<MeResponse>('/me');
  return response.data;
};

const parseStoredUser = (raw: string | null): AuthUser | null => {
  if (!raw) return null;
  try {
    return JSON.parse(raw) as AuthUser;
  } catch {
    return null;
  }
};

/**
 * Baca user yang di-persist saat login. Prioritas sessionStorage (memory per
 * tab, mengikuti referensi); localStorage hanya fallback untuk sesi lama.
 */
export const readStoredUser = (): AuthUser | null => {
  try {
    const fromSession = parseStoredUser(sessionStorage.getItem(USER_STORAGE_KEY));
    if (fromSession) return fromSession;
  } catch {
    // Storage dapat diblokir; lanjut ke fallback legacy.
  }

  try {
    return parseStoredUser(localStorage.getItem(USER_STORAGE_KEY));
  } catch {
    return null;
  }
};

/** Simpan user sebagai memory per tab; bersihkan salinan legacy di localStorage. */
export const persistUser = (user: AuthUser): void => {
  try {
    sessionStorage.setItem(USER_STORAGE_KEY, JSON.stringify(user));
    localStorage.removeItem(USER_STORAGE_KEY);
  } catch {
    // Abaikan kegagalan storage; state React tetap memegang user.
  }
};

export const persistAuth = (token: string, user: AuthUser): void => {
  localStorage.setItem(TOKEN_STORAGE_KEY, token);
  try {
    sessionStorage.removeItem(TOKEN_STORAGE_KEY);
  } catch {
    // Token utama tetap di localStorage.
  }
  persistUser(user);
};

/**
 * Normalisasi payload `GET /auth/me` (klaim JWT) menjadi `AuthUser`.
 * Field yang tidak ada di token (mis. `jabatan`) diambil dari cache hanya
 * bila cache tersebut milik user yang sama.
 */
export const normalizeUserFromMe = (
  me: AuthTokenPayload,
  cached: AuthUser | null
): AuthUser => {
  const roleId = Number(me.roleId ?? me.role_id);
  const cachedMatches = cached?.id === me.userId;

  return {
    id: me.userId,
    username: me.username,
    nama: me.nama,
    jabatan: cachedMatches ? cached.jabatan ?? null : null,
    roleId,
    role_id: roleId,
    roleName: me.roleName,
    kdUnit: me.kdUnit ?? null,
    isNationalAccess: me.isNationalAccess === true,
  };
};

export const logoutUser = (): void => {
  clearAuthState();
};

export const hasToken = (): boolean => readToken() !== null;

export type { AuthUser };

/**
 * Alias lama. `UserProfile` sebelumnya didefinisikan di sini dengan shape
 * `{ id, nama, email, role }` yang tidak pernah sesuai dengan backend.
 */
export type UserProfile = AuthUser;
