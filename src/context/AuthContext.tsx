import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { AuthContext, type AuthContextValue } from './auth';
import {
  getMeApi,
  hasToken,
  loginApi,
  logoutUser,
  normalizeUserFromMe,
  persistAuth,
  persistUser,
  readStoredUser,
} from '../services/authService';
import { isApiSuccess, type AuthUser } from '../types/api';
import {
  ACCESS_DENIED_MESSAGE,
  ACCESS_INVALID_UPT_MESSAGE,
  hasAllowedRole,
  readRoleId,
} from '../types/auth';
import { hasValidUptScope } from '../utils/uptScope';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<AuthUser | null>(readStoredUser);
  const [isLoading, setIsLoading] = useState(false);
  const [isInitializing, setIsInitializing] = useState<boolean>(() => hasToken());

  /**
   * Penanda urutan validasi. Login/logout menaikkan nilai ini agar respons
   * `/me` yang masih berjalan tidak menimpa state yang lebih baru.
   */
  const validationSeq = useRef(0);

  useEffect(() => {
    if (!hasToken()) return;

    let cancelled = false;
    const seq = validationSeq.current;

    void (async () => {
      try {
        const res = await getMeApi();
        if (cancelled || seq !== validationSeq.current) return;

        if (
          !isApiSuccess(res) ||
          !res.data ||
          !hasAllowedRole(res.data) ||
          !hasValidUptScope(res.data)
        ) {
          logoutUser();
          setUser(null);
          return;
        }

        const nextUser = normalizeUserFromMe(res.data, readStoredUser());
        persistUser(nextUser);
        setUser(nextUser);
      } catch {
        if (cancelled || seq !== validationSeq.current) return;
        logoutUser();
        setUser(null);
      } finally {
        if (!cancelled && seq === validationSeq.current) {
          setIsInitializing(false);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (username: string, password: string): Promise<AuthUser> => {
    setIsLoading(true);
    try {
      const res = await loginApi({ username, password });

      // Backend membalas `{ status: 'success', data: { token, user } }`.
      // Cek `status`, bukan `success` — key `success` hanya dipakai global
      // errorHandler, sehingga selalu undefined pada response login.
      if (!isApiSuccess(res) || !res.data?.token) {
        throw new Error(res.message || 'Login gagal');
      }

      // Gate role lapisan kedua, setelah backend. Backend sebenarnya sudah
      // menolak role di luar [1, 2] dengan 403; pemeriksaan ini menangkap
      // kasus di mana backend lolos (mis. versi backend lama belum di-deploy)
      // sehingga tidak ada user role lain yang sampai ke state tanpa diizinkan.
      if (!hasAllowedRole(res.data.user)) {
        throw new Error(ACCESS_DENIED_MESSAGE);
      }

      if (!hasValidUptScope(res.data.user)) {
        throw new Error(ACCESS_INVALID_UPT_MESSAGE);
      }

      // Batalkan hasil probe `/me` lama; sesi baru sudah tervalidasi login.
      validationSeq.current += 1;

      persistAuth(res.data.token, res.data.user);
      setUser(res.data.user);
      setIsInitializing(false);

      return res.data.user;
    } finally {
      setIsLoading(false);
    }
  }, []);

  const logout = useCallback(() => {
    validationSeq.current += 1;
    logoutUser();
    setUser(null);
    setIsInitializing(false);
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      // Token bisa saja ada tanpa user (mis. storage ditulis parsial),
      // jadi dua-duanya harus terpenuhi.
      isAuthenticated: user !== null && hasToken(),
      isAuthorized: hasAllowedRole(user),
      roleId: readRoleId(user),
      isLoading,
      isInitializing,
      login,
      logout,
    }),
    [user, isLoading, isInitializing, login, logout]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};
