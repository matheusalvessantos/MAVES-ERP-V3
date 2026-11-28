import React, { useMemo, useState } from 'react';
import { Pencil, Plus, Search, Trash2, Wrench, X } from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { MaterialDireto } from '../types/erp';

export const MateriaisPage: React.FC = () => {
  const { data, addMaterialDireto, updateMaterialDireto, deleteMaterialDireto } = useErp();

  const [busca, setBusca] = useState('');
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialDireto | null>(null);
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('Acessórios');
  const [custoUnitario, setCustoUnitario] = useState<number>(0.5);
  const [deleteTarget, setDeleteTarget] = useState<MaterialDireto | null>(null);

  const openCreate = () => {
    setEditing(null);
    setNome('');
    setCategoria('Acessórios');
    setCustoUnitario(0.5);
    setModalOpen(true);
  };

  const openEdit = (m: MaterialDireto) => {
    setEditing(m);
    setNome(m.nome);
    setCategoria(m.categoria || 'Geral');
    setCustoUnitario(m.custoUnitario);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;
    if (editing) {
      updateMaterialDireto(editing.id, {
        nome: nome.trim(),
        categoria: categoria.trim() || 'Geral',
        custoUnitario: Math.max(0, Number(custoUnitario) || 0),
      });
    } else {
      addMaterialDireto({
        nome: nome.trim(),
        categoria: categoria.trim() || 'Geral',
        custoUnitario: Math.max(0, Number(custoUnitario) || 0),
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return data.materiaisDiretos.filter((m) => {
      if (
        q &&
        !(
          m.nome?.toLowerCase().includes(q) ||
          m.categoria?.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [data.materiaisDiretos, busca]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Wrench className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Insumos Diretos
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Argolas, ímãs, mecanismos clicker, caixas de envio, saquinhos, adesivos e acabamentos.
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Insumo</span>
        </button>
      </header>

      <div className="relative max-w-sm">
        <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder="Buscar insumo ou categoria..."
          className="input-field w-full rounded-xl pl-9 pr-3 py-2 text-xs"
        />
      </div>

      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <Wrench className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Nenhum insumo direto cadastrado
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adicione componentes e embalagens para compor o custo exato de cada peça.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar Insumo</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {filtered.map((mat) => (
            <div
              key={mat.id}
              className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
            >
              <div className="space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                    {mat.categoria || 'Geral'}
                  </span>
                  <span className="text-base font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatCurrency(mat.custoUnitario)}
                  </span>
                </div>
                <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50">
                  {mat.nome}
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Custo direto por unidade montada
                </p>
              </div>

              <div className="flex items-center gap-2 pt-3 border-t border-[var(--border-subtle)]">
                <button
                  type="button"
                  onClick={() => openEdit(mat)}
                  className="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Pencil className="w-3.5 h-3.5" />
                  <span>Editar Custo</span>
                </button>
                <button
                  type="button"
                  onClick={() => setDeleteTarget(mat)}
                  className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-slate-400 hover:text-rose-600 hover:border-rose-300 dark:hover:border-rose-900 cursor-pointer"
                  aria-label="Excluir insumo"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* MODAL */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="surface-card rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? 'Editar Insumo Direto' : 'Novo Insumo Direto'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Nome do Insumo *
              </label>
              <input
                type="text"
                value={nome}
                onChange={(e) => setNome(e.target.value)}
                placeholder="Ex: Argola de Chaveiro com Corrente"
                required
                autoFocus
                className="input-field w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Categoria
                </label>
                <input
                  type="text"
                  value={categoria}
                  onChange={(e) => setCategoria(e.target.value)}
                  placeholder="Acessórios, Embalagens..."
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Custo Unitário (R$) *
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={custoUnitario}
                  onChange={(e) => setCustoUnitario(parseFloat(e.target.value) || 0)}
                  required
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                {editing ? 'Salvar Alterações' : 'Cadastrar Insumo'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir insumo?"
        description={deleteTarget ? `Remover "${deleteTarget.nome}" do catálogo de insumos?` : ''}
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteMaterialDireto(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
