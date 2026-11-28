import React from 'react';
import { Check, Moon, Palette, RotateCcw, Sun, X } from 'lucide-react';
import { BRAND_COLOR_PRESETS, DEFAULT_BRAND_COLOR } from '../services/brandTheme';
import { useErp } from '../services/storage';

interface AppearanceModalProps {
  open: boolean;
  onClose: () => void;
}

export const AppearanceModal: React.FC<AppearanceModalProps> = ({ open, onClose }) => {
  const { theme, setTheme, brandColor, setBrandColor } = useErp();

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="surface-card rounded-2xl max-w-lg w-full p-6 space-y-6 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-border)] flex items-center justify-center">
              <Palette className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Aparência e Cores
              </h3>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Personalize a cor de destaque dos ícones selecionados, botões e gráficos.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Fechar"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* MODO CLARO / ESCURO */}
        <div className="space-y-2">
          <label className="block text-xs font-semibold text-slate-700 dark:text-slate-300">
            Tema da Interface
          </label>
          <div className="grid grid-cols-2 gap-2 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
            <button
              type="button"
              onClick={() => setTheme('light')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                theme === 'light'
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
              }`}
            >
              <Sun className="w-3.5 h-3.5" />
              <span>Modo Claro</span>
            </button>
            <button
              type="button"
              onClick={() => setTheme('dark')}
              className={`flex items-center justify-center gap-2 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                theme === 'dark'
                  ? 'bg-slate-900 text-slate-100 shadow-xs'
                  : 'text-slate-500 hover:text-slate-800'
              }`}
            >
              <Moon className="w-3.5 h-3.5" />
              <span>Modo Escuro</span>
            </button>
          </div>
        </div>

        {/* PALETA DE CORES */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <label className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Cor de Destaque do Sistema
            </label>
            <button
              type="button"
              onClick={() => setBrandColor(DEFAULT_BRAND_COLOR)}
              className="text-[11px] font-medium text-slate-500 hover:text-slate-800 dark:hover:text-slate-200 inline-flex items-center gap-1 cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Restaurar padrão</span>
            </button>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
            {BRAND_COLOR_PRESETS.map((preset) => {
              const selected = preset.hex.toLowerCase() === brandColor.toLowerCase();
              return (
                <button
                  key={preset.id}
                  type="button"
                  onClick={() => setBrandColor(preset.hex)}
                  className={`flex items-center gap-2.5 px-3 py-2.5 rounded-xl border text-left transition-all cursor-pointer ${
                    selected
                      ? 'bg-[var(--brand-soft)] border-[var(--brand-border)] text-[var(--brand-primary)] font-semibold'
                      : 'border-[var(--border-subtle)] text-slate-700 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/60'
                  }`}
                >
                  <span
                    className="w-5 h-5 rounded-full shrink-0 flex items-center justify-center ring-1 ring-black/10"
                    style={{ backgroundColor: preset.hex }}
                  >
                    {selected && <Check className="w-3 h-3 text-white stroke-[3]" />}
                  </span>
                  <span className="text-xs truncate">{preset.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* COR PERSONALIZADA */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 dark:bg-slate-900/40 p-3.5 flex items-center justify-between gap-3">
          <div>
            <div className="text-xs font-semibold text-slate-800 dark:text-slate-200">
              Cor Personalizada
            </div>
            <p className="text-[11px] text-slate-500 dark:text-slate-400">
              Escolha qualquer tom exato para os destaques do painel.
            </p>
          </div>
          <div className="flex items-center gap-2">
            <span className="font-code text-xs text-slate-600 dark:text-slate-300 uppercase">
              {brandColor}
            </span>
            <label className="relative w-9 h-9 rounded-xl border border-[var(--border-strong)] overflow-hidden cursor-pointer shadow-xs">
              <span
                className="block w-full h-full"
                style={{ backgroundColor: brandColor }}
              />
              <input
                type="color"
                value={brandColor}
                onChange={(e) => setBrandColor(e.target.value)}
                className="absolute inset-0 opacity-0 cursor-pointer w-full h-full"
                aria-label="Selecionar cor personalizada"
              />
            </label>
          </div>
        </div>

        {/* PRÉVIA RÁPIDA */}
        <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <span className="px-2.5 py-1 rounded-lg text-[11px] font-semibold bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-border)]">
              Item Ativo
            </span>
            <span className="font-code text-xs font-semibold text-[var(--brand-primary)]">
              OP-2026-089
            </span>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
          >
            Concluir
          </button>
        </div>
      </div>
    </div>
  );
};
