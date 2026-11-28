import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Layers,
  Pencil,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { FilamentoEstoque } from '../types/erp';

export const EstoquePage: React.FC = () => {
  const { data, addFilamento, updateFilamento, deleteFilamento } = useErp();

  const [busca, setBusca] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);

  // Modal Criar / Editar
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<FilamentoEstoque | null>(null);
  const [material, setMaterial] = useState('PETG');
  const [cor, setCor] = useState('');
  const [corHex, setCorHex] = useState('#F97316');
  const [marca, setMarca] = useState('Maves');
  const [precoKg, setPrecoKg] = useState<number>(79.9);
  const [pesoTotalG, setPesoTotalG] = useState<number>(1000);
  const [pesoAtualG, setPesoAtualG] = useState<number>(1000);

  const [deleteTarget, setDeleteTarget] = useState<FilamentoEstoque | null>(null);

  const openCreate = () => {
    setEditing(null);
    setMaterial('PETG');
    setCor('');
    setCorHex('#F97316');
    setMarca('Maves');
    setPrecoKg(79.9);
    setPesoTotalG(1000);
    setPesoAtualG(1000);
    setModalOpen(true);
  };

  const openEdit = (f: FilamentoEstoque) => {
    setEditing(f);
    setMaterial(f.material);
    setCor(f.cor);
    setCorHex(f.corHex || '#F97316');
    setMarca(f.marca || 'Maves');
    setPrecoKg(f.precoKg);
    setPesoTotalG(f.pesoTotalG || 1000);
    setPesoAtualG(f.pesoAtualG);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!material.trim() || !cor.trim()) return;
    if (editing) {
      updateFilamento(editing.id, {
        material: material.trim().toUpperCase(),
        cor: cor.trim(),
        corHex: corHex.trim() || '#F97316',
        marca: marca.trim() || 'Maves',
        precoKg: Math.max(0, Number(precoKg) || 0),
        pesoTotalG: Math.max(1, Number(pesoTotalG) || 1000),
        pesoAtualG: Math.max(0, Math.round(Number(pesoAtualG) || 0)),
      });
    } else {
      addFilamento({
        material: material.trim().toUpperCase(),
        cor: cor.trim(),
        corHex: corHex.trim() || '#F97316',
        marca: marca.trim() || 'Maves',
        precoKg: Math.max(0, Number(precoKg) || 0),
        pesoTotalG: Math.max(1, Number(pesoTotalG) || 1000),
        pesoAtualG: Math.max(0, Math.round(Number(pesoAtualG) || 0)),
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return data.estoque.filter((f) => {
      if (onlyLow && f.pesoAtualG >= 250) return false;
      if (
        q &&
        !(
          f.material?.toLowerCase().includes(q) ||
          f.cor?.toLowerCase().includes(q) ||
          f.marca?.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [data.estoque, busca, onlyLow]);

  const lowCount = data.estoque.filter((f) => f.pesoAtualG < 250).length;
  const totalValue = data.estoque.reduce(
    (acc, f) => acc + ((f.pesoAtualG || 0) / 1000) * (f.precoKg || 0),
    0
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Layers className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Estoque de Filamentos
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {data.estoque.length} carretel(éis) cadastrados · Valor estimado em estoque:{' '}
            <strong className="text-slate-700 dark:text-slate-200">
              {formatCurrency(totalValue)}
            </strong>
          </p>
        </div>

        <button
          type="button"
          onClick={openCreate}
          className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Novo Filamento</span>
        </button>
      </header>

      {/* FILTROS */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative flex-1 min-w-[220px] max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar material, cor ou marca..."
            className="input-field w-full rounded-xl pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <button
          type="button"
          onClick={() => setOnlyLow((v) => !v)}
          className={`px-3.5 py-2 rounded-xl text-xs font-medium inline-flex items-center gap-1.5 cursor-pointer transition-colors ${
            onlyLow
              ? 'bg-rose-600 text-white'
              : 'surface-card text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
          }`}
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Estoque baixo ({lowCount})</span>
        </button>
      </div>

      {/* GRID */}
      {filtered.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <Layers className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Nenhum filamento encontrado
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adicione filamentos para controlar o peso restante e alimentar a composição de preços.
            </p>
          </div>
          <button
            type="button"
            onClick={openCreate}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Adicionar Filamento</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((fil) => {
            const pct = Math.min(
              100,
              Math.max(0, Math.round((fil.pesoAtualG / Math.max(1, fil.pesoTotalG || 1000)) * 100))
            );
            const isLow = fil.pesoAtualG < 250;
            const valorSaldo = ((fil.pesoAtualG || 0) / 1000) * (fil.precoKg || 0);

            return (
              <div
                key={fil.id}
                className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-8 h-8 rounded-full border border-slate-300 dark:border-slate-600 shrink-0 shadow-xs"
                        style={{ backgroundColor: fil.corHex || '#F97316' }}
                      />
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                          {fil.material} · {fil.cor}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {fil.marca || 'Maves'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {isLow && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>Estoque baixo (abaixo de 250g)</span>
                    </div>
                  )}

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">Restante</span>
                      <span
                        className={`font-semibold ${
                          isLow
                            ? 'text-rose-600 dark:text-rose-400'
                            : 'text-slate-800 dark:text-slate-100'
                        }`}
                      >
                        {fil.pesoAtualG}g / {fil.pesoTotalG || 1000}g ({pct}%)
                      </span>
                    </div>
                    <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                      <div
                        className={`h-full rounded-full transition-all ${
                          isLow ? 'bg-rose-500' : 'bg-[var(--brand-primary)]'
                        }`}
                        style={{ width: `${pct}%` }}
                      />
                    </div>
                  </div>

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatCurrency(fil.precoKg)}/kg
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Saldo: {formatCurrency(valorSaldo)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => openEdit(fil)}
                    className="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDeleteTarget(fil)}
                    className="p-1.5 rounded-lg border border-[var(--border-subtle)] text-slate-400 hover:text-rose-600 hover:border-rose-300 dark:hover:border-rose-900 cursor-pointer"
                    aria-label="Excluir filamento"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL CRIAR / EDITAR FILAMENTO */}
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
                {editing ? 'Editar Filamento' : 'Novo Filamento'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Material *
                </label>
                <select
                  value={material}
                  onChange={(e) => setMaterial(e.target.value)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="PLA">PLA</option>
                  <option value="PETG">PETG</option>
                  <option value="ABS">ABS</option>
                  <option value="ASA">ASA</option>
                  <option value="TPU">TPU</option>
                  <option value="RESINA">Resina</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Marca / Linha
                </label>
                <input
                  type="text"
                  value={marca}
                  onChange={(e) => setMarca(e.target.value)}
                  placeholder="Ex: Voolt3D / Maves"
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Cor *
                </label>
                <input
                  type="text"
                  value={cor}
                  onChange={(e) => setCor(e.target.value)}
                  placeholder="Ex: Branco"
                  required
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Cor (Hex)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="color"
                    value={corHex}
                    onChange={(e) => setCorHex(e.target.value)}
                    className="w-9 h-9 rounded-lg border border-[var(--border-subtle)] cursor-pointer bg-transparent"
                  />
                  <input
                    type="text"
                    value={corHex}
                    onChange={(e) => setCorHex(e.target.value)}
                    className="input-field flex-1 rounded-xl px-2.5 py-2 text-xs font-code"
                  />
                </div>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Preço / kg (R$)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={precoKg}
                  onChange={(e) => setPrecoKg(parseFloat(e.target.value) || 0)}
                  required
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Peso Total (g)
                </label>
                <input
                  type="number"
                  min={1}
                  value={pesoTotalG}
                  onChange={(e) => setPesoTotalG(parseInt(e.target.value, 10) || 1000)}
                  required
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Peso Atual (g)
                </label>
                <input
                  type="number"
                  min={0}
                  value={pesoAtualG}
                  onChange={(e) => setPesoAtualG(parseInt(e.target.value, 10) || 0)}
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
                {editing ? 'Salvar Alterações' : 'Cadastrar Filamento'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir filamento?"
        description={
          deleteTarget
            ? `Remover ${deleteTarget.material} ${deleteTarget.cor} do estoque?`
            : ''
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteFilamento(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
