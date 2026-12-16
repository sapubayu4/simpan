import { AlertCircle, Layers, Loader2, Moon, Settings, Sun } from 'lucide-react';
import type { ThemeMode } from '../types/directory';

interface AuthGateScreenProps {
  theme: ThemeMode;
  onToggleTheme: () => void;
  isSigningIn: boolean;
  authNotice: string | null;
  hasCustomClientId: boolean;
  onGoogleSignIn: () => void;
  onContinueOffline: () => void;
  onOpenSettings: () => void;
}

export function AuthGateScreen({
  theme,
  onToggleTheme,
  isSigningIn,
  authNotice,
  hasCustomClientId,
  onGoogleSignIn,
  onContinueOffline,
  onOpenSettings,
}: AuthGateScreenProps) {
  return (
    <div className="relative min-h-screen w-full overflow-hidden flex flex-col items-center justify-center p-4 sm:p-6 bg-slate-50 bg-gradient-to-br from-white via-blue-50/40 to-indigo-50/60 dark:from-slate-950 dark:via-slate-950 dark:to-slate-900 text-slate-900 dark:text-slate-100">
      {/* Subtle ambient background glow accents */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -top-28 -left-24 w-96 h-96 rounded-full bg-blue-200/35 dark:bg-blue-900/20 blur-3xl"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -right-24 w-96 h-96 rounded-full bg-indigo-200/35 dark:bg-indigo-900/20 blur-3xl"
      />

      {/* Top-right Light/Dark toggle */}
      <div className="fixed top-4 right-4 z-20">
        <button
          type="button"
          onClick={onToggleTheme}
          title={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
          aria-label={theme === 'light' ? 'Aktifkan Mode Gelap' : 'Aktifkan Mode Terang'}
          className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-white/90 dark:bg-slate-900/90 border border-slate-200 dark:border-slate-800 text-slate-700 dark:text-slate-200 shadow-xs hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
        </button>
      </div>

      {/* Centered Login Card */}
      <main className="relative z-10 w-full max-w-md bg-white/95 dark:bg-slate-900/95 backdrop-blur-sm rounded-2xl border border-slate-200/80 dark:border-slate-800 shadow-xl p-7 sm:p-8 space-y-6">
        {/* Corner Gear Icon for Client ID & Sheets Settings */}
        <button
          type="button"
          onClick={onOpenSettings}
          title="Pengaturan Client ID & Sheets"
          aria-label="Pengaturan Client ID & Sheets"
          className="absolute top-4 right-4 inline-flex items-center justify-center w-9 h-9 rounded-xl text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Brand & Subtitle */}
        <div className="flex flex-col items-center text-center space-y-3 pt-2">
          <div className="w-12 h-12 rounded-2xl bg-blue-600 text-white flex items-center justify-center shadow-sm">
            <Layers className="w-6 h-6" />
          </div>
          <div className="space-y-1.5">
            <h1 className="font-display font-bold text-2xl tracking-tight text-slate-900 dark:text-slate-100">
              PustakaLink
            </h1>
            <p className="text-sm text-slate-500 dark:text-slate-400 leading-relaxed max-w-xs mx-auto">
              Kelola link, kontak WhatsApp, dan catatan lintas perangkat dengan sinkronisasi Google Drive serta cadangan Google Sheets.
            </p>
          </div>
        </div>

        {/* Auth notice */}
        {authNotice && (
          <div
            role="alert"
            className="flex items-start gap-2.5 p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 border border-rose-200 dark:border-rose-800/70 text-xs text-rose-800 dark:text-rose-200"
          >
            <AlertCircle className="w-4 h-4 text-rose-600 dark:text-rose-400 shrink-0 mt-0.5" />
            <span>{authNotice}</span>
          </div>
        )}

        {/* Primary Google Sign-In Button */}
        <div className="space-y-3">
          <button
            type="button"
            disabled={isSigningIn}
            onClick={onGoogleSignIn}
            className="w-full flex items-center justify-center gap-3 px-5 py-3 rounded-xl bg-white dark:bg-slate-800 border border-slate-300 dark:border-slate-700 text-sm font-semibold text-slate-800 dark:text-slate-100 shadow-xs hover:shadow-md hover:border-slate-400 dark:hover:border-slate-600 hover:-translate-y-0.5 active:translate-y-0 transition-all duration-150 disabled:opacity-60 disabled:pointer-events-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            {isSigningIn ? (
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
            ) : (
              <svg
                width="20"
                height="20"
                viewBox="0 0 48 48"
                aria-hidden="true"
                className="shrink-0"
              >
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
            )}
            <span>{isSigningIn ? 'Menghubungkan Akun Google...' : 'Masuk dengan Google'}</span>
          </button>

          {hasCustomClientId && (
            <p className="text-center text-xs text-slate-500 dark:text-slate-400">
              Menggunakan OAuth Client ID kustom tersimpan
            </p>
          )}
        </div>

        {/* Bottom Offline Link */}
        <div className="pt-4 border-t border-slate-100 dark:border-slate-800 flex flex-col items-center gap-2">
          <button
            type="button"
            onClick={onContinueOffline}
            className="text-xs font-medium text-slate-500 dark:text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 underline-offset-4 hover:underline transition-colors"
          >
            Lanjutkan Mode Offline (Lokal)
          </button>
        </div>
      </main>
    </div>
  );
}
