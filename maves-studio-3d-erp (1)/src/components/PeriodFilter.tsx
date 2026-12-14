import React from 'react';
import { Calendar, ChevronLeft, ChevronRight } from 'lucide-react';
import { PeriodFilterState, PeriodMode } from '../types/erp';

const MONTHS_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

interface PeriodFilterProps {
  value: PeriodFilterState;
  onChange: (next: PeriodFilterState) => void;
  rightMeta?: string;
}

export const PeriodFilter: React.FC<PeriodFilterProps> = ({
  value,
  onChange,
  rightMeta,
}) => {
  const setMode = (mode: PeriodMode) => {
    onChange({ ...value, mode });
  };

  const stepYear = (delta: number) => {
    onChange({ ...value, year: value.year + delta });
  };

  const stepMonth = (delta: number) => {
    let m = value.month + delta;
    let y = value.year;
    if (m < 1) {
      m = 12;
      y -= 1;
    } else if (m > 12) {
      m = 1;
      y += 1;
    }
    onChange({ ...value, year: y, month: m });
  };

  const modes: { id: PeriodMode; label: string; withIcon?: boolean }[] = [
    { id: 'total', label: 'Total' },
    { id: 'anual', label: 'Anual' },
    { id: 'mensal', label: 'Mensal' },
    { id: 'personalizado', label: 'Personalizado', withIcon: true },
  ];

  return (
    <div className="surface-card rounded-xl px-4 py-3 flex flex-wrap items-center justify-between gap-3">
      <div className="flex flex-wrap items-center gap-2">
        <div className="inline-flex items-center gap-1">
          {modes.map((m) => {
            const active = value.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap shrink-0 inline-flex items-center gap-1.5 cursor-pointer ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white shadow-xs'
                    : 'text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800'
                }`}
              >
                {m.withIcon && <Calendar className="w-3.5 h-3.5" />}
                <span>{m.label}</span>
              </button>
            );
          })}
        </div>

        {value.mode === 'anual' && (
          <div className="inline-flex items-center gap-1.5 ml-1 pl-2 border-l border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => stepYear(-1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Ano anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-semibold tabular-nums px-2 text-slate-800 dark:text-slate-100">
              {value.year}
            </span>
            <button
              type="button"
              onClick={() => stepYear(1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Próximo ano"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {value.mode === 'mensal' && (
          <div className="inline-flex items-center gap-1.5 ml-1 pl-2 border-l border-slate-200 dark:border-slate-700">
            <button
              type="button"
              onClick={() => stepMonth(-1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Mês anterior"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="text-xs font-semibold tabular-nums px-2 min-w-[130px] text-center text-slate-800 dark:text-slate-100">
              {MONTHS_PT[value.month - 1]} de {value.year}
            </span>
            <button
              type="button"
              onClick={() => stepMonth(1)}
              className="p-1.5 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Próximo mês"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        )}

        {value.mode === 'personalizado' && (
          <div className="inline-flex flex-wrap items-center gap-2 ml-1 pl-2 border-l border-slate-200 dark:border-slate-700">
            <input
              type="date"
              value={value.startDate}
              onChange={(e) => onChange({ ...value, startDate: e.target.value })}
              className="input-field rounded-lg px-2.5 py-1 text-xs tabular-nums"
            />
            <span className="text-xs text-slate-400">até</span>
            <input
              type="date"
              value={value.endDate}
              onChange={(e) => onChange({ ...value, endDate: e.target.value })}
              className="input-field rounded-lg px-2.5 py-1 text-xs tabular-nums"
            />
          </div>
        )}
      </div>

      {rightMeta && (
        <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
          {rightMeta}
        </span>
      )}
    </div>
  );
};
