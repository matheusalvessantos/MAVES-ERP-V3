import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calculator,
  FolderPlus,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { useErp } from '../services/storage';
import { ProdutoModelo } from '../types/erp';

export const ModelosPage: React.FC = () => {
  const {
    data,
    loadModeloToCalculator,
    deleteModelo,
    setComboItems,
    setActiveTab,
    notify,
  } = useErp();

  const [busca, setBusca] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<ProdutoModelo | null>(null);

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return data.catalogoProdutos.filter((m) => {
      if (!m || !m.config) return false;
      if (q && !m.nomeModelo?.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [data.catalogoProdutos, busca]);

  const handleAddToCombo = (modelo: ProdutoModelo) => {
    setComboItems((prev) => [
      ...prev,
      {
        id: 'combo-item-' + Date.now(),
        modeloId: modelo.id,
        nomeModelo: modelo.nomeModelo,
        nomePeca: modelo.config.nomePeca || modelo.nomeModelo,
        quantidade: modelo.config.quantidade || 1,
        config: JSON.parse(JSON.stringify(modelo.config)),
      },
    ]);
    notify(`"${modelo.nomeModelo}" adicionado ao combo.`);
    setActiveTab('calculadora');
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Archive className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Modelos Salvos
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Catálogo interno de produtos reutilizáveis com filamentos, tempos e insumos prontos para precificar.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setActiveTab('calculadora')}
          className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Criar Modelo na Calculadora</span>
        </button>
      </header>

      <div className="relative max-w-sm">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar por nome do modelo..."
          className="input-field w-full rounded-xl pl-9 pr-3 py-2 text-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <Archive className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Nenhum modelo salvo ainda
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Configure uma peça na Composição de Preços e clique em &quot;Salvar Modelo&quot;.
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('calculadora')}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Ir para Composição de Preços</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((modelo) => {
            const c = modelo.config;
            const totalG = (c.filamentos || []).reduce((a, f) => a + (f.massaG || 0), 0);
            return (
              <div
                key={modelo.id}
                className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                        {modelo.nomeModelo}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums mt-0.5">
                        Criado em {modelo.criadoEm} · {modelo.vezesUsado || 0}x usado
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(modelo)}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer shrink-0"
                      aria-label="Excluir modelo"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                    <span>{c.quantidade || 1} un</span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span>{totalG}g</span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span>
                      {c.horas || 0}h {c.minutos || 0}m
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span>Margem {c.margem || 45}%</span>
                  </div>

                  {c.filamentos && c.filamentos.length > 0 && (
                    <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                      {c.filamentos.map((f, i) => (
                        <span key={i} className="inline-flex items-center gap-1.5 tabular-nums">
                          <span
                            className="w-2.5 h-2.5 rounded-full border border-slate-300 dark:border-slate-600"
                            style={{ backgroundColor: f.corHex || '#F97316' }}
                          />
                          <span>
                            {f.nome} ({f.massaG}g)
                          </span>
                        </span>
                      ))}
                    </div>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-2 pt-3 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => loadModeloToCalculator(modelo.id)}
                    className="btn-brand py-2 px-3 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Carregar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleAddToCombo(modelo)}
                    className="py-2 px-3 rounded-xl text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <FolderPlus className="w-3.5 h-3.5" />
                    <span>Combo</span>
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir modelo salvo?"
        description={
          deleteTarget ? `Remover o modelo "${deleteTarget.nomeModelo}" do catálogo?` : ''
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteModelo(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
