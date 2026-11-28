import React from 'react';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';
import { useErp } from '../services/storage';

export const ToastContainer: React.FC = () => {
  const { toasts, dismissToast } = useErp();

  if (toasts.length === 0) return null;

  return (
    <div className="fixed bottom-4 right-4 z-50 flex flex-col gap-2 max-w-sm w-full pointer-events-none">
      {toasts.map((t) => {
        const Icon =
          t.type === 'success'
            ? CheckCircle2
            : t.type === 'error' || t.type === 'warning'
            ? AlertCircle
            : Info;
        const iconColor =
          t.type === 'success'
            ? 'text-emerald-600 dark:text-emerald-400'
            : t.type === 'error'
            ? 'text-rose-600 dark:text-rose-400'
            : t.type === 'warning'
            ? 'text-amber-600 dark:text-amber-400'
            : 'text-[var(--brand-primary)]';

        return (
          <div
            key={t.id}
            className="pointer-events-auto surface-card rounded-xl px-4 py-3 shadow-lg flex items-center gap-3 text-xs text-slate-800 dark:text-slate-100"
          >
            <Icon className={`w-4 h-4 shrink-0 ${iconColor}`} />
            <span className="flex-1 leading-snug">{t.message}</span>
            <button
              type="button"
              onClick={() => dismissToast(t.id)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 p-0.5 cursor-pointer"
              aria-label="Fechar notificação"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        );
      })}
    </div>
  );
};
