import React, { useCallback, useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';
import {
  Eye,
  EyeOff,
  Lock,
  RefreshCw,
  TriangleAlert,
  User,
  Globe,
  Sprout,
  Award
} from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { getApiMessage, type ApiErrorResponse } from '../types/api';
import { ACCESS_DENIED_MESSAGE, describeRoles, hasAllowedRole } from '../types/auth';

const CAPTCHA_CHARACTERS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CAPTCHA_LENGTH = 5;
const CAPTCHA_WIDTH = 160;
const CAPTCHA_HEIGHT = 52;
const CAPTCHA_SCALE = 2;

const INPUT_CLASS =
  'w-full rounded-xl border border-slate-200 bg-white py-3 text-sm text-slate-900 shadow-sm outline-none transition placeholder:text-slate-400 focus:border-sky-500 focus:ring-4 focus:ring-sky-100';

function generateCaptchaCode(): string {
  const values = new Uint32Array(CAPTCHA_LENGTH);

  if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
    crypto.getRandomValues(values);
  } else {
    for (let i = 0; i < CAPTCHA_LENGTH; i += 1) {
      values[i] = Math.floor(Math.random() * 0xffffffff);
    }
  }

  return Array.from(
    values,
    (value) => CAPTCHA_CHARACTERS[value % CAPTCHA_CHARACTERS.length]
  ).join('');
}

function drawCaptcha(canvas: HTMLCanvasElement, code: string): void {
  const context = canvas.getContext('2d');
  if (!context) return;

  canvas.width = CAPTCHA_WIDTH * CAPTCHA_SCALE;
  canvas.height = CAPTCHA_HEIGHT * CAPTCHA_SCALE;
  context.setTransform(CAPTCHA_SCALE, 0, 0, CAPTCHA_SCALE, 0, 0);
  context.clearRect(0, 0, CAPTCHA_WIDTH, CAPTCHA_HEIGHT);

  const background = context.createLinearGradient(0, 0, CAPTCHA_WIDTH, CAPTCHA_HEIGHT);
  background.addColorStop(0, '#f0f9ff');
  background.addColorStop(1, '#e0f2fe');
  context.fillStyle = background;
  context.fillRect(0, 0, CAPTCHA_WIDTH, CAPTCHA_HEIGHT);

  for (let i = 0; i < 32; i += 1) {
    context.beginPath();
    context.fillStyle = `rgba(15, 61, 104, ${0.05 + Math.random() * 0.13})`;
    context.arc(
      Math.random() * CAPTCHA_WIDTH,
      Math.random() * CAPTCHA_HEIGHT,
      0.4 + Math.random() * 1.2,
      0,
      Math.PI * 2
    );
    context.fill();
  }

  for (let i = 0; i < 4; i += 1) {
    context.beginPath();
    context.moveTo(Math.random() * 40, Math.random() * CAPTCHA_HEIGHT);
    context.bezierCurveTo(
      CAPTCHA_WIDTH * 0.3 + Math.random() * 30,
      Math.random() * CAPTCHA_HEIGHT,
      CAPTCHA_WIDTH * 0.6 + Math.random() * 30,
      Math.random() * CAPTCHA_HEIGHT,
      CAPTCHA_WIDTH - Math.random() * 40,
      Math.random() * CAPTCHA_HEIGHT
    );
    context.strokeStyle = `rgba(2, 132, 199, ${0.16 + Math.random() * 0.16})`;
    context.lineWidth = 0.8;
    context.stroke();
  }

  const palette = ['#0f3d68', '#075985', '#0369a1', '#0c4657', '#1d4ed8'];
  context.textAlign = 'center';
  context.textBaseline = 'middle';
  context.font = '700 30px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace';

  code.split('').forEach((character, index) => {
    context.save();
    context.translate(
      18 + index * 31,
      CAPTCHA_HEIGHT / 2 + 1 + (Math.random() * 4 - 2)
    );
    context.rotate((Math.random() - 0.5) * 0.32);
    context.fillStyle = palette[Math.floor(Math.random() * palette.length)];
    context.fillText(character, 0, 0);
    context.restore();
  });

  context.beginPath();
  context.moveTo(0, CAPTCHA_HEIGHT * 0.62);
  context.quadraticCurveTo(
    CAPTCHA_WIDTH * 0.5,
    CAPTCHA_HEIGHT * 0.35,
    CAPTCHA_WIDTH,
    CAPTCHA_HEIGHT * 0.58
  );
  context.strokeStyle = 'rgba(15, 61, 104, 0.14)';
  context.lineWidth = 1;
  context.stroke();
}

export const Login: React.FC = () => {
  const navigate = useNavigate();
  const { login, isLoading } = useAuth();

  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [rememberMe, setRememberMe] = useState(false);
  const [captchaCode, setCaptchaCode] = useState<string>(generateCaptchaCode);
  const [captchaInput, setCaptchaInput] = useState('');
  const [captchaError, setCaptchaError] = useState('');
  const [errorMessage, setErrorMessage] = useState('');
  const [isAccessDenied, setIsAccessDenied] = useState(false);

  const captchaCanvasRef = useRef<HTMLCanvasElement | null>(null);
  const captchaInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (captchaCanvasRef.current) {
      drawCaptcha(captchaCanvasRef.current, captchaCode);
    }
  }, [captchaCode]);

  const regenerateCaptcha = useCallback(() => {
    setCaptchaCode(generateCaptchaCode());
    setCaptchaInput('');
  }, []);

  const handleRefreshCaptcha = () => {
    regenerateCaptcha();
    setCaptchaError('');
    captchaInputRef.current?.focus();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMessage('');
    setIsAccessDenied(false);
    setCaptchaError('');

    const normalizedCaptcha = captchaInput.trim().toUpperCase();
    if (!normalizedCaptcha) {
      setCaptchaError('Kode keamanan wajib diisi. Ketik kode yang tampil di samping.');
      captchaInputRef.current?.focus();
      return;
    }

    if (normalizedCaptcha !== captchaCode) {
      setCaptchaError(
        'Kode keamanan tidak sesuai. Kode baru telah ditampilkan, silakan coba lagi.'
      );
      regenerateCaptcha();
      captchaInputRef.current?.focus();
      return;
    }

    try {
      const loggedInUser = await login(username.trim(), password);

      if (!hasAllowedRole(loggedInUser)) {
        setIsAccessDenied(true);
        setErrorMessage(ACCESS_DENIED_MESSAGE);
        return;
      }

      navigate('/dashboard', { replace: true });
    } catch (err: unknown) {
      if (axios.isAxiosError<ApiErrorResponse>(err)) {
        if (err.response?.status === 403) {
          setIsAccessDenied(true);
          setErrorMessage(getApiMessage(err.response.data, ACCESS_DENIED_MESSAGE));
          return;
        }

        setErrorMessage(getApiMessage(err.response?.data, 'Gagal masuk'));
      } else {
        setErrorMessage(err instanceof Error ? err.message : 'Gagal masuk');
      }
    }
  };

  return (
    <div className="min-w-0 bg-white lg:grid lg:min-h-dvh lg:grid-cols-[47%_53%]">
      <aside className="relative isolate flex flex-col overflow-hidden bg-gradient-to-br from-[#072b38] via-[#0a3747] to-[#0c4657] px-6 py-8 text-white sm:px-10 sm:py-10 lg:min-h-dvh lg:px-12 xl:px-16">
        <svg
          className="pointer-events-none absolute inset-0 h-full w-full"
          viewBox="0 0 800 900"
          preserveAspectRatio="xMidYMid slice"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M-80 640C140 520 260 720 470 610C640 520 720 390 880 430"
            stroke="white"
            strokeOpacity="0.08"
            strokeWidth="1.5"
          />
          <path
            d="M-60 720C160 610 300 790 500 690C660 610 760 520 880 540"
            stroke="white"
            strokeOpacity="0.06"
            strokeWidth="1"
          />
          <path
            d="M-120 180C80 80 240 260 430 170C610 85 720 45 900 110"
            stroke="white"
            strokeOpacity="0.05"
            strokeWidth="1"
          />
          <circle cx="670" cy="760" r="220" stroke="white" strokeOpacity="0.05" strokeWidth="1" />
          <circle cx="670" cy="760" r="150" stroke="white" strokeOpacity="0.04" strokeWidth="1" />
        </svg>
        <div
          className="pointer-events-none absolute -right-24 top-1/3 h-72 w-72 rounded-full bg-sky-400/10 blur-3xl"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-center gap-3">
          <img
            src="/images/logo.png"
            alt="Logo BPPMHKP"
            className="h-11 w-11 shrink-0 object-contain"
          />
          <div>
            <p className="text-2xl font-extrabold tracking-tight">
              <span className="text-[#3B82F6]">BPP</span>
              <span className="text-[#F97316]">MHKP</span>
            </p>
            <p className="text-sm tracking-[0.22em] text-cyan-100/75">R e p o r t</p>
          </div>
        </div>

        <div className="relative z-10 flex flex-1 flex-col justify-center py-10 lg:py-8">
          <span className="inline-flex w-fit items-center gap-2 rounded-full border border-white/15 bg-white/[0.07] px-3 py-1 text-xs font-medium text-cyan-50">
            <span className="h-1.5 w-1.5 rounded-full bg-sky-300" aria-hidden="true" />
            Sistem Informasi Report BPPMHKP
          </span>

          <h1 className="mt-5 text-3xl font-bold leading-tight tracking-tight text-white sm:text-4xl lg:text-[2.15rem] xl:text-[2.5rem]">
            Selamat Datang di{' '}
            <span className="block">APLIKASI REPORT BPPMHKP</span>
          </h1>

          <p className="mt-4 max-w-xl text-sm leading-relaxed text-cyan-50/75 sm:text-base">
            Aplikasi yang menampilkan Dashboard dan Laporan dari Aplikasi SIAPMUTU BPPMHKP, terdiri dari Dashboard dan Report Sertifikat Mutu Hasil Kelautan dan Perikanan (SMKHP), Dashboard dan Report Sertifikasi Pusat Sertifikasi Mutu Primer, Dashboard dan Report Sertifikasi Mutu Pascapanen.
          </p>
          <div className="mt-8 grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-sky-400/15 text-sky-200">
                <Globe className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold leading-snug text-white">Ekspor</p>
              <p className="mt-1 text-xs text-cyan-100/65">SMKHP</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-emerald-400/15 text-emerald-200">
                <Sprout className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold leading-snug text-white">Sertifikasi Mutu Primer</p>
              <p className="mt-1 text-xs text-cyan-100/65">Hulu &amp; Budidaya</p>
            </div>

            <div className="rounded-2xl border border-white/10 bg-white/[0.06] p-4 backdrop-blur-sm">
              <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-amber-400/15 text-amber-200">
                <Award className="h-4 w-4" aria-hidden="true" />
              </span>
              <p className="mt-3 text-sm font-semibold leading-snug text-white">Sertifikasi Mutu Pascapanen</p>
              <p className="mt-1 text-xs text-cyan-100/65">Pengolahan &amp; Mutu</p>
            </div>
          </div>


        </div>

        <p className="relative z-10 text-[11px] leading-relaxed text-cyan-100/55 sm:text-xs">
          © 2026 BPPMHKP - Report. All rights reserved.
        </p>
      </aside>


      <main className="flex items-center justify-center bg-white px-5 py-10 sm:px-8 lg:min-h-dvh lg:px-12 lg:py-12">
        <div className="w-full max-w-[420px]">
          <p className="mb-7 text-sm leading-relaxed text-slate-500">
            Silakan masukkan username, password, dan kode keamanan untuk melanjutkan.
          </p>

          <form onSubmit={handleSubmit} className="space-y-5">
            {errorMessage && (
              <div
                role="alert"
                aria-live="assertive"
                className={
                  isAccessDenied
                    ? 'flex items-start gap-2.5 rounded-xl border border-amber-300 bg-amber-50 px-4 py-3 text-sm text-amber-900'
                    : 'flex items-start gap-2.5 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700'
                }
              >
                <TriangleAlert className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">
                    {isAccessDenied ? 'Akses Ditolak' : 'Gagal Masuk'}
                  </p>
                  <p>{errorMessage}</p>
                  {isAccessDenied && (
                    <p className="text-xs opacity-80">
                      Role yang diizinkan: {describeRoles()}.
                    </p>
                  )}
                </div>
              </div>
            )}

            <div>
              <label htmlFor="username" className="mb-1.5 block text-sm font-medium text-slate-700">
                Username
              </label>
              <div className="relative">
                <User
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="username"
                  name="username"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className={`${INPUT_CLASS} pl-11 pr-4`}
                  placeholder="Masukkan username"
                  required
                />
              </div>
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-medium text-slate-700">
                Password
              </label>
              <div className="relative">
                <Lock
                  className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  id="password"
                  name="password"
                  type={showPassword ? 'text' : 'password'}
                  autoComplete="current-password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className={`${INPUT_CLASS} pl-11 pr-12`}
                  placeholder="••••••••"
                  required
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Sembunyikan password' : 'Tampilkan password'}
                  aria-pressed={showPassword}
                  className="absolute right-2.5 top-1/2 flex h-8 w-8 -translate-y-1/2 items-center justify-center rounded-lg text-slate-400 transition hover:bg-slate-100 hover:text-slate-600 focus:outline-none focus:ring-2 focus:ring-sky-200"
                >
                  {showPassword ? (
                    <EyeOff className="h-4 w-4" aria-hidden="true" />
                  ) : (
                    <Eye className="h-4 w-4" aria-hidden="true" />
                  )}
                </button>
              </div>
            </div>

            <div>
              <div className="mb-1.5 flex items-center justify-between gap-3">
                <label htmlFor="captcha" className="block text-sm font-medium text-slate-700">
                  Kode Keamanan
                </label>
                <button
                  type="button"
                  onClick={handleRefreshCaptcha}
                  className="inline-flex items-center gap-1.5 rounded-lg px-1.5 py-1 text-xs font-semibold text-[#0284c7] transition hover:bg-sky-50 hover:text-[#0369a1] focus:outline-none focus:ring-2 focus:ring-sky-200"
                >
                  <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                  Ganti kode
                </button>
              </div>

              <div className="flex items-center gap-3">
                <div className="overflow-hidden rounded-lg ring-1 ring-slate-200">
                  <canvas
                    ref={captchaCanvasRef}
                    className="block h-[52px] w-40"
                    role="img"
                    aria-label="Gambar kode keamanan"
                  />
                </div>
                <p id="captcha-help" className="text-xs leading-relaxed text-slate-500">
                  Kode tidak membedakan huruf besar dan kecil.
                </p>
              </div>

              <input
                ref={captchaInputRef}
                id="captcha"
                name="security-code"
                type="text"
                value={captchaInput}
                onChange={(e) => {
                  setCaptchaInput(e.target.value);
                  if (captchaError) setCaptchaError('');
                }}
                maxLength={CAPTCHA_LENGTH}
                autoComplete="off"
                autoCapitalize="characters"
                spellCheck={false}
                aria-required="true"
                aria-invalid={captchaError ? true : undefined}
                aria-describedby={captchaError ? 'captcha-help captcha-error' : 'captcha-help'}
                className={`mt-3 w-full rounded-xl border bg-white px-4 py-3 text-sm uppercase tracking-[0.2em] text-slate-900 shadow-sm outline-none transition placeholder:normal-case placeholder:tracking-normal placeholder:text-slate-400 focus:ring-4 ${captchaError
                  ? 'border-rose-300 focus:border-rose-500 focus:ring-rose-100'
                  : 'border-slate-200 focus:border-sky-500 focus:ring-sky-100'
                  }`}
                placeholder="Ketik kode di samping"
              />

              {captchaError && (
                <p id="captcha-error" role="alert" className="mt-1.5 text-xs font-medium text-rose-600">
                  {captchaError}
                </p>
              )}
            </div>

            <label
              htmlFor="remember-me"
              className="inline-flex cursor-pointer select-none items-center gap-2.5 text-sm text-slate-600"
            >
              <input
                id="remember-me"
                name="remember"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 accent-[#0284c7]"
              />
              Ingat saya
            </label>

            <button
              type="submit"
              disabled={isLoading}
              className="w-full rounded-xl bg-[#0284c7] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-sky-600/20 transition hover:bg-[#0273ad] focus:outline-none focus:ring-4 focus:ring-sky-100 disabled:cursor-not-allowed disabled:bg-sky-300 disabled:shadow-none"
            >
              {isLoading ? 'Memproses...' : 'Masuk →'}
            </button>
          </form>
        </div>
      </main>
    </div>
  );
};

export default Login;
