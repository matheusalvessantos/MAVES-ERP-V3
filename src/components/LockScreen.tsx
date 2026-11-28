import React, { useState } from 'react';
import { AlertCircle, ArrowRight, Eye, EyeOff, Lock } from 'lucide-react';
import { unlockSystem } from '../services/auth';
import { MAVES_LOGO_URL } from '../services/brandTheme';

interface LockScreenProps {
  onUnlocked: () => void;
}

export const LockScreen: React.FC<LockScreenProps> = ({ onUnlocked }) => {
  const [password, setPassword] = useState('');
  const [remember, setRemember] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!password.trim()) return;
    setSubmitting(true);
    setError('');
    const ok = await unlockSystem(password, remember);
    setSubmitting(false);
    if (ok) {
      setPassword('');
      onUnlocked();
    } else {
      setError('Senha incorreta. Tente novamente.');
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-[var(--bg-canvas)] flex items-center justify-center p-4">
      <div className="surface-card rounded-2xl max-w-md w-full p-8 space-y-6 shadow-xl">
        <div className="flex flex-col items-center text-center gap-3">
          <img
            src={MAVES_LOGO_URL}
            alt="Maves Studio 3D"
            className="w-16 h-16 rounded-full object-cover shadow-md ring-1 ring-slate-200 dark:ring-slate-700"
          />
          <div>
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Maves Studio 3D
            </h1>
            <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
              Painel Operacional Privado — Acesso Administrativo
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label
              htmlFor="lock-password"
              className="block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Senha de Acesso
            </label>
            <div className="relative">
              <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                id="lock-password"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Digite sua senha..."
                autoFocus
                className={`input-field w-full rounded-xl pl-10 pr-10 py-2.5 text-sm ${
                  error ? 'border-rose-500 focus:border-rose-500' : ''
                }`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((v) => !v)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-1 cursor-pointer"
                aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
              >
                {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
              </button>
            </div>
            {error && (
              <div className="flex items-center gap-1.5 text-xs text-rose-600 dark:text-rose-400 pt-1">
                <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                <span>{error}</span>
              </div>
            )}
          </div>

          <label className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-400 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={remember}
              onChange={(e) => setRemember(e.target.checked)}
              className="rounded border-slate-300 dark:border-slate-700 accent-[var(--brand-primary)]"
            />
            <span>Lembrar neste navegador</span>
          </label>

          <button
            type="submit"
            disabled={submitting}
            className="btn-brand w-full py-2.5 px-4 rounded-xl text-sm font-semibold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
          >
            <span>{submitting ? 'Verificando...' : 'Desbloquear Sistema'}</span>
            <ArrowRight className="w-4 h-4" />
          </button>
        </form>

        <div className="pt-4 border-t border-slate-200 dark:border-slate-800 text-center space-y-1">
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Senha inicial padrão:{' '}
            <span className="font-code font-semibold text-slate-800 dark:text-slate-200">
              maves3d
            </span>
          </p>
          <p className="text-[11px] text-slate-400 dark:text-slate-500">
            Alterável a qualquer momento em Sistema / Segurança.
          </p>
        </div>
      </div>
    </div>
  );
};
