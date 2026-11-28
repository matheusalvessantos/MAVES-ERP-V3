import React from 'react';
import { LucideIcon } from 'lucide-react';

interface KpiCardProps {
  label: string;
  value: string | number;
  subtext?: string;
  icon?: LucideIcon;
  tone?: 'default' | 'success' | 'danger' | 'warning' | 'brand';
}

const TONE_VALUE_CLASSES: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'text-slate-900 dark:text-slate-50',
  success: 'text-emerald-600 dark:text-emerald-400',
  danger: 'text-rose-600 dark:text-rose-400',
  warning: 'text-amber-600 dark:text-amber-400',
  brand: 'text-[var(--brand-primary)]',
};

const TONE_ICON_CLASSES: Record<NonNullable<KpiCardProps['tone']>, string> = {
  default: 'text-slate-400 dark:text-slate-500',
  success: 'text-emerald-500 dark:text-emerald-400',
  danger: 'text-rose-500 dark:text-rose-400',
  warning: 'text-amber-500 dark:text-amber-400',
  brand: 'text-[var(--brand-primary)]',
};

export const KpiCard: React.FC<KpiCardProps> = ({
  label,
  value,
  subtext,
  icon: Icon,
  tone = 'default',
}) => {
  return (
    <div className="surface-card rounded-xl p-5 flex flex-col justify-between gap-2 transition-colors">
      <div className="flex items-center justify-between gap-2">
        <span className="text-xs font-medium text-slate-500 dark:text-slate-400 truncate">
          {label}
        </span>
        {Icon && <Icon className={`w-4 h-4 shrink-0 ${TONE_ICON_CLASSES[tone]}`} />}
      </div>
      <div className={`text-2xl font-bold tracking-tight tabular-nums ${TONE_VALUE_CLASSES[tone]}`}>
        {value}
      </div>
      {subtext && (
        <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums truncate">
          {subtext}
        </div>
      )}
    </div>
  );
};
