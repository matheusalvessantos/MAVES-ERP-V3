import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  Package,
  Pencil,
  Plus,
  Search,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { MaterialDireto } from '../types/erp';

const DEFAULT_MIN_STOCK = 10;

function getStockMeta(mat: MaterialDireto) {
  const hasStockTracking = typeof mat.qtdAtual === 'number';
  const qtdAtual = hasStockTracking ? Math.max(0, Number(mat.qtdAtual) || 0) : 0;
  const qtdTotal = Math.max(
    qtdAtual,
    typeof mat.qtdTotal === 'number' && mat.qtdTotal > 0 ? mat.qtdTotal : 0
  );
  const estoqueMinimo =
    typeof mat.estoqueMinimo === 'number' && mat.estoqueMinimo >= 0
      ? mat.estoqueMinimo
      : DEFAULT_MIN_STOCK;
  const unidade = (mat.unidade || 'un').trim() || 'un';
  const pct =
    qtdTotal > 0 ? Math.min(100, Math.max(0, Math.round((qtdAtual / qtdTotal) * 100))) : 0;
  const isLow = hasStockTracking ? qtdAtual <= estoqueMinimo : false;
  const valorSaldo = qtdAtual * (Number(mat.custoUnitario) || 0);

  return {
    hasStockTracking,
    qtdAtual,
    qtdTotal,
    estoqueMinimo,
    unidade,
    pct,
    isLow,
    valorSaldo,
  };
}

export const MateriaisPage: React.FC = () => {
  const { data, addMaterialDireto, updateMaterialDireto, deleteMaterialDireto } = useErp();

  const [busca, setBusca] = useState('');
  const [onlyLow, setOnlyLow] = useState(false);

  // Modal Criar / Editar
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<MaterialDireto | null>(null);
  const [nome, setNome] = useState('');
  const [categoria, setCategoria] = useState('Acessórios');
  const [unidade, setUnidade] = useState('un');
  const [custoUnitario, setCustoUnitario] = useState<number>(0.5);
  const [qtdTotal, setQtdTotal] = useState<number>(100);
  const [qtdAtual, setQtdAtual] = useState<number>(100);
  const [estoqueMinimo, setEstoqueMinimo] = useState<number>(DEFAULT_MIN_STOCK);
  const [deleteTarget, setDeleteTarget] = useState<MaterialDireto | null>(null);

  const openCreate = () => {
    setEditing(null);
    setNome('');
    setCategoria('Acessórios');
    setUnidade('un');
    setCustoUnitario(0.5);
    setQtdTotal(100);
    setQtdAtual(100);
    setEstoqueMinimo(DEFAULT_MIN_STOCK);
    setModalOpen(true);
  };

  const openEdit = (m: MaterialDireto) => {
    const meta = getStockMeta(m);
    setEditing(m);
    setNome(m.nome);
    setCategoria(m.categoria || 'Geral');
    setUnidade(meta.unidade);
    setCustoUnitario(Number(m.custoUnitario) || 0);
    setQtdTotal(meta.qtdTotal > 0 ? meta.qtdTotal : 100);
    setQtdAtual(meta.qtdAtual);
    setEstoqueMinimo(meta.estoqueMinimo);
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) return;

    const safeCusto = Math.max(0, Number(custoUnitario) || 0);
    const safeAtual = Math.max(0, Number(qtdAtual) || 0);
    const safeTotal = Math.max(safeAtual, Math.max(1, Number(qtdTotal) || 1));
    const safeMinimo = Math.max(0, Number(estoqueMinimo) || 0);
    const safeUnidade = unidade.trim() || 'un';

    if (editing) {
      updateMaterialDireto(editing.id, {
        nome: nome.trim(),
        categoria: categoria.trim() || 'Geral',
        unidade: safeUnidade,
        custoUnitario: safeCusto,
        qtdTotal: safeTotal,
        qtdAtual: safeAtual,
        estoqueMinimo: safeMinimo,
      });
    } else {
      addMaterialDireto({
        nome: nome.trim(),
        categoria: categoria.trim() || 'Geral',
        unidade: safeUnidade,
        custoUnitario: safeCusto,
        qtdTotal: safeTotal,
        qtdAtual: safeAtual,
        estoqueMinimo: safeMinimo,
      });
    }
    setModalOpen(false);
  };

  const filtered = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return data.materiaisDiretos.filter((m) => {
      const meta = getStockMeta(m);
      if (onlyLow && !meta.isLow) return false;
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
  }, [data.materiaisDiretos, busca, onlyLow]);

  const lowCount = useMemo(
    () => data.materiaisDiretos.filter((m) => getStockMeta(m).isLow).length,
    [data.materiaisDiretos]
  );

  const totalValue = useMemo(
    () => data.materiaisDiretos.reduce((acc, m) => acc + getStockMeta(m).valorSaldo, 0),
    [data.materiaisDiretos]
  );

  const totalUnits = useMemo(
    () => data.materiaisDiretos.reduce((acc, m) => acc + getStockMeta(m).qtdAtual, 0),
    [data.materiaisDiretos]
  );

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Wrench className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Estoque de Insumos Diretos
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1 tabular-nums">
            {data.materiaisDiretos.length} insumo(s) cadastrado(s) · {totalUnits} un em estoque ·
            Valor estimado em estoque:{' '}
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
          <span>Novo Insumo</span>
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
            placeholder="Buscar insumo ou categoria..."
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
          <Wrench className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Nenhum insumo direto encontrado
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adicione componentes e embalagens para controlar o saldo em estoque e compor o custo de cada peça.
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
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {filtered.map((mat) => {
            const meta = getStockMeta(mat);

            return (
              <div
                key={mat.id}
                className="surface-card rounded-2xl p-4 flex flex-col justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-8 h-8 rounded-full bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-border)] flex items-center justify-center shrink-0">
                        <Package className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <h3 className="text-sm font-semibold text-slate-900 dark:text-slate-50 truncate">
                          {mat.nome}
                        </h3>
                        <p className="text-xs text-slate-500 dark:text-slate-400 truncate">
                          {mat.categoria || 'Geral'}
                        </p>
                      </div>
                    </div>
                  </div>

                  {meta.isLow && (
                    <div className="flex items-center gap-1.5 text-xs font-medium text-rose-600 dark:text-rose-400">
                      <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                      <span>
                        Estoque baixo (mínimo: {meta.estoqueMinimo} {meta.unidade})
                      </span>
                    </div>
                  )}

                  {meta.hasStockTracking ? (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">Restante</span>
                        <span
                          className={`font-semibold ${
                            meta.isLow
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-800 dark:text-slate-100'
                          }`}
                        >
                          {meta.qtdAtual} / {meta.qtdTotal} {meta.unidade} ({meta.pct}%)
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full transition-all ${
                            meta.isLow ? 'bg-rose-500' : 'bg-[var(--brand-primary)]'
                          }`}
                          style={{ width: `${meta.pct}%` }}
                        />
                      </div>
                    </div>
                  ) : (
                    <div className="space-y-1.5">
                      <div className="flex justify-between text-xs tabular-nums">
                        <span className="text-slate-500 dark:text-slate-400">Restante</span>
                        <span className="text-slate-400 dark:text-slate-500 italic">
                          Informar em Editar
                        </span>
                      </div>
                      <div className="h-2 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden" />
                    </div>
                  )}

                  <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs tabular-nums">
                    <span className="text-slate-500 dark:text-slate-400">
                      {formatCurrency(mat.custoUnitario)}/{meta.unidade}
                    </span>
                    <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                      Saldo: {formatCurrency(meta.valorSaldo)}
                    </span>
                  </div>
                </div>

                <div className="flex items-center gap-2 pt-2 border-t border-[var(--border-subtle)]">
                  <button
                    type="button"
                    onClick={() => openEdit(mat)}
                    className="flex-1 py-1.5 px-3 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <Pencil className="w-3.5 h-3.5" />
                    <span>Editar</span>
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
            );
          })}
        </div>
      )}

      {/* MODAL CRIAR / EDITAR INSUMO */}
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
                  Unidade
                </label>
                <select
                  value={unidade}
                  onChange={(e) => setUnidade(e.target.value)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                >
                  <option value="un">Unidade (un)</option>
                  <option value="par">Par (par)</option>
                  <option value="pct">Pacote (pct)</option>
                  <option value="m">Metro (m)</option>
                  <option value="ml">Mililitro (ml)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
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
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Alerta Estoque Baixo
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={estoqueMinimo}
                  onChange={(e) => setEstoqueMinimo(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Qtd Total ({unidade})
                </label>
                <input
                  type="number"
                  min={1}
                  step="1"
                  value={qtdTotal}
                  onChange={(e) => setQtdTotal(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  required
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Qtd Atual ({unidade})
                </label>
                <input
                  type="number"
                  min={0}
                  step="1"
                  value={qtdAtual}
                  onChange={(e) => setQtdAtual(Math.max(0, parseInt(e.target.value, 10) || 0))}
                  required
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border-subtle)] px-3.5 py-2.5 flex items-center justify-between text-xs tabular-nums">
              <span className="text-slate-500 dark:text-slate-400">
                Valor estimado em estoque:
              </span>
              <span className="font-bold text-emerald-600 dark:text-emerald-400">
                {formatCurrency((Number(qtdAtual) || 0) * (Number(custoUnitario) || 0))}
              </span>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                {editing ? 'Salvar Alterações' : 'Cadastrar Insumo'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir insumo?"
        description={deleteTarget ? `Remover "${deleteTarget.nome}" do estoque de insumos?` : ''}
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
