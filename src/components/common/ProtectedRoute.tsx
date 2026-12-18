import React from 'react';
import { Loader2 } from 'lucide-react';
import { Navigate, Outlet } from 'react-router-dom';
import { useAuth } from '../../hooks/useAuth';
import {
  ACCESS_DENIED_MESSAGE,
  ACCESS_INVALID_UPT_MESSAGE,
  describeRoles,
} from '../../types/auth';
import { hasValidUptScope } from '../../utils/uptScope';

/**
 * Gerbang untuk seluruh route internal.
 *
 * Urutan pemeriksaan:
 *  1. sesi masih divalidasi `/auth/me` — tampilkan status memuat;
 *  2. ada sesi (token + user) — kalau tidak, arahkan ke /login;
 *  3. role diizinkan (role 1 atau 2);
 *  4. user non-nasional punya kode UPT yang valid.
 *
 * Pemeriksaan role/scope memakai panel penolakan dengan tombol keluar, bukan
 * `<Navigate to="/login">`, karena session masih ada sehingga redirect akan
 * berputar balik ke halaman terproteksi.
 */
export const ProtectedRoute: React.FC = () => {
  const { isAuthenticated, isAuthorized, isInitializing, user, logout } = useAuth();

  if (isInitializing) {
    return (
      <div
        role="status"
        aria-live="polite"
        className="min-h-screen bg-slate-100 flex items-center justify-center p-4"
      >
        <div className="flex items-center gap-3 rounded-xl border border-slate-200 bg-white px-5 py-4 text-sm font-medium text-slate-600 shadow-sm">
          <Loader2 className="h-4 w-4 animate-spin text-blue-600" aria-hidden="true" />
          Memeriksa sesi…
        </div>
      </div>
    );
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" replace />;
  }

  if (!isAuthorized) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-md max-w-md w-full space-y-5 border border-amber-200">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold text-slate-900">Akses Ditolak</h2>
            <p className="text-sm text-slate-600">
              Anda masuk sebagai <span className="font-semibold">{user?.username}</span>
              {user?.roleName ? ` (${user.roleName})` : ''}.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-lg text-sm">
            {ACCESS_DENIED_MESSAGE}
          </div>

          <p className="text-xs text-slate-500">
            Role yang diizinkan: {describeRoles()}. Silakan hubungi administrator bila
            kamu merasa ini keliru.
          </p>

          <button
            type="button"
            onClick={logout}
            className="w-full bg-slate-800 hover:bg-slate-900 text-white font-medium py-2.5 rounded-lg transition-colors cursor-pointer shadow-md"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  if (!hasValidUptScope(user)) {
    return (
      <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
        <div className="bg-white p-8 rounded-xl shadow-md max-w-md w-full space-y-5 border border-amber-200">
          <div className="text-center space-y-2">
            <h2 className="text-2xl font-bold text-slate-900">Akses Ditolak</h2>
            <p className="text-sm text-slate-600">
              Anda masuk sebagai <span className="font-semibold">{user?.username}</span>.
            </p>
          </div>

          <div className="bg-amber-50 border border-amber-200 text-amber-800 px-4 py-3 rounded-lg text-sm">
            {ACCESS_INVALID_UPT_MESSAGE}
          </div>

          <p className="text-xs text-slate-500">
            Akun non-nasional membutuhkan kode UPT agar data dapat dibatasi sesuai
            kewenangannya. Silakan hubungi administrator.
          </p>

          <button
            type="button"
            onClick={logout}
            className="w-full bg-slate-800 hover:bg-slate-900 text-white font-medium py-2.5 rounded-lg transition-colors cursor-pointer shadow-md"
          >
            Keluar
          </button>
        </div>
      </div>
    );
  }

  return <Outlet />;
};
