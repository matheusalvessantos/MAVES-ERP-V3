import React, { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FolderKanban,
  LayoutGrid,
  List,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { HistoricoFalha, KanbanStatus, OrdemProducao } from '../types/erp';

const KANBAN_COLUMNS: {
  id: KanbanStatus;
  title: string;
  accent: string;
}[] = [
  { id: 'fila', title: '1. Fila', accent: 'bg-slate-400' },
  { id: 'setup', title: '2. Setup', accent: 'bg-indigo-500' },
  { id: 'imprimindo', title: '3. Imprimindo', accent: 'bg-[var(--brand-primary)]' },
  { id: 'pos_processo', title: '4. Pós-Processo', accent: 'bg-amber-500' },
  { id: 'embalagem', title: '5. Embalagem', accent: 'bg-violet-500' },
  { id: 'concluido', title: '6. Concluído', accent: 'bg-emerald-500' },
];

export const KanbanPage: React.FC = () => {
  const {
    data,
    moveOrdemStatus,
    concludeOrdem,
    deleteOrdem,
    registerFailureForOP,
    registerFailureAvulso,
    deleteFailure,
  } = useErp();

  const [buscaConcluidas, setBuscaConcluidas] = useState('');
  const [viewMode, setViewMode] = useState<'tabela' | 'cards'>('tabela');
  const [deleteOpTarget, setDeleteOpTarget] = useState<OrdemProducao | null>(null);
  const [deleteFailureTarget, setDeleteFailureTarget] = useState<HistoricoFalha | null>(null);

  // Modal de falha (OP ou Avulsa)
  const [failureModalOp, setFailureModalOp] = useState<OrdemProducao | 'avulso' | null>(null);
  const [failDesc, setFailDesc] = useState('');
  const [failGramas, setFailGramas] = useState<number>(30);
  const [failHoras, setFailHoras] = useState<number>(1.5);
  const [failMotivo, setFailMotivo] = useState('Descolamento da mesa (Warping)');
  const [failFilamentoId, setFailFilamentoId] = useState('');

  const openFailureModal = (target: OrdemProducao | 'avulso') => {
    setFailureModalOp(target);
    if (target === 'avulso') {
      setFailDesc('');
      setFailGramas(30);
      setFailHoras(1.5);
      setFailMotivo('Descolamento da mesa');
      setFailFilamentoId(data.estoque[0]?.id || '');
    } else {
      setFailDesc(target.nomePeca);
      setFailGramas(Math.max(1, Math.round((target.massaG || 20) * 0.5)));
      setFailHoras(Number(((target.tempoH || 1) * 0.5).toFixed(1)));
      setFailMotivo('Descolamento da mesa (Warping)');
      setFailFilamentoId(target.carretelId || '');
    }
  };

  const handleSaveFailure = (e: React.FormEvent) => {
    e.preventDefault();
    if (!failureModalOp || failGramas <= 0) return;
    if (failureModalOp === 'avulso') {
      registerFailureAvulso(
        failDesc.trim() || 'Impressão Teste',
        failGramas,
        failHoras,
        failMotivo,
        failFilamentoId || undefined
      );
    } else {
      registerFailureForOP(failureModalOp.id, failGramas, failHoras, failMotivo);
    }
    setFailureModalOp(null);
  };

  const ordensConcluidas = useMemo(() => {
    const q = buscaConcluidas.trim().toLowerCase();
    return data.ordens.filter((o) => {
      if (o.status !== 'concluido') return false;
      if (
        q &&
        !(
          o.codigoOP?.toLowerCase().includes(q) ||
          o.nomePeca?.toLowerCase().includes(q) ||
          o.cliente?.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [data.ordens, buscaConcluidas]);

  const totalConcluidasValor = useMemo(
    () => ordensConcluidas.reduce((acc, o) => acc + (o.valorTotal || 0), 0),
    [ordensConcluidas]
  );

  const falhasStats = useMemo(() => {
    return {
      gramas: data.historicoFalhas.reduce((a, f) => a + (f.gramas || 0), 0),
      horas: data.historicoFalhas.reduce((a, f) => a + (f.horas || 0), 0),
      custo: data.historicoFalhas.reduce((a, f) => a + (f.custo || 0), 0),
    };
  }, [data.historicoFalhas]);

  return (
    <div className="space-y-8">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <FolderKanban className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Chão de Fábrica
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Fluxo Kanban de produção com baixa automática de filamentos e lançamento financeiro ao concluir.
          </p>
        </div>

        <button
          type="button"
          onClick={() => openFailureModal('avulso')}
          className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-rose-200 dark:border-rose-900/60 bg-rose-50 dark:bg-rose-950/40 text-rose-700 dark:text-rose-300 hover:opacity-90 inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          <AlertTriangle className="w-3.5 h-3.5" />
          <span>Registrar Perda / Refugo Avulso</span>
        </button>
      </header>

      {/* KANBAN 6 COLUNAS */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 2xl:grid-cols-6 gap-3.5 items-start">
        {KANBAN_COLUMNS.map((col) => {
          const items = data.ordens.filter((o) => o.status === col.id);
          return (
            <div
              key={col.id}
              className="surface-card rounded-2xl p-3 flex flex-col gap-3 min-h-[260px]"
            >
              <div className="flex items-center justify-between pb-2.5 border-b border-[var(--border-subtle)] px-1">
                <span className="flex items-center gap-2 text-xs font-semibold text-slate-800 dark:text-slate-100">
                  <span className={`w-2 h-2 rounded-full ${col.accent}`} />
                  <span>{col.title}</span>
                </span>
                <span className="text-xs font-semibold text-slate-500 dark:text-slate-400 tabular-nums">
                  {items.length}
                </span>
              </div>

              <div className="space-y-2.5 max-h-[520px] overflow-y-auto pr-0.5">
                {items.length === 0 ? (
                  <div className="h-24 flex items-center justify-center text-xs text-slate-400 dark:text-slate-500">
                    Nenhuma ordem
                  </div>
                ) : (
                  items.map((op) => {
                    const qtd = op.quantidade || 1;
                    const falhasGramas = (op.falhas || []).reduce((a, f) => a + f.gramas, 0);
                    return (
                      <div
                        key={op.id}
                        className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 dark:bg-slate-900/50 p-3 space-y-2 text-xs"
                      >
                        <div className="flex items-center justify-between gap-1">
                          <span className="font-code text-[11px] font-semibold text-[var(--brand-primary)]">
                            {op.codigoOP}
                          </span>
                          <div className="flex items-center gap-1">
                            <span className="text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[90px]">
                              {op.impressora}
                            </span>
                            <button
                              type="button"
                              onClick={() => setDeleteOpTarget(op)}
                              className="p-0.5 text-slate-400 hover:text-rose-600 cursor-pointer"
                              aria-label="Excluir OP"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <div className="font-semibold text-slate-900 dark:text-slate-100 line-clamp-2 leading-snug">
                          {op.nomePeca}
                        </div>

                        <div className="flex items-center justify-between text-[11px] text-slate-500 dark:text-slate-400">
                          <span className="truncate">{op.cliente}</span>
                          <span className="tabular-nums font-medium text-slate-700 dark:text-slate-200 shrink-0">
                            {qtd} un
                          </span>
                        </div>

                        <div className="flex items-center justify-between pt-1.5 border-t border-[var(--border-subtle)] text-[11px] tabular-nums">
                          <span className="text-slate-500 dark:text-slate-400">
                            {Math.round(op.massaG || 0)}g
                          </span>
                          <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                            {formatCurrency(op.valorTotal || 0)}
                          </span>
                        </div>

                        {op.falhas && op.falhas.length > 0 && (
                          <div className="text-[11px] text-rose-600 dark:text-rose-400 flex items-center justify-between tabular-nums">
                            <span>{op.falhas.length} falha(s)</span>
                            <span>{falhasGramas}g</span>
                          </div>
                        )}

                        {col.id !== 'concluido' &&
                          op.materiaisUsados &&
                          op.materiaisUsados.length > 0 && (
                            <div className="text-[11px] text-slate-500 dark:text-slate-400 pt-1 border-t border-[var(--border-subtle)]">
                              Bancada:{' '}
                              {op.materiaisUsados.map((m) => `${m.qtd}x ${m.nome}`).join(', ')}
                            </div>
                          )}

                        {/* BOTÕES DE ETAPA */}
                        <div className="pt-1 space-y-1.5">
                          {col.id === 'fila' && (
                            <button
                              type="button"
                              onClick={() => moveOrdemStatus(op.id, 'setup')}
                              className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-medium bg-white dark:bg-slate-800 border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span>Setup</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          {col.id === 'setup' && (
                            <button
                              type="button"
                              onClick={() => moveOrdemStatus(op.id, 'imprimindo')}
                              className="btn-brand w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span>Imprimir</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          {col.id === 'imprimindo' && (
                            <>
                              <button
                                type="button"
                                onClick={() => moveOrdemStatus(op.id, 'pos_processo')}
                                className="btn-brand w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <span>Pós-Processo</span>
                                <ArrowRight className="w-3 h-3" />
                              </button>
                              <button
                                type="button"
                                onClick={() => openFailureModal(op)}
                                className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-medium text-rose-600 dark:text-rose-400 border border-rose-200 dark:border-rose-900/60 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center justify-center gap-1 cursor-pointer"
                              >
                                <AlertTriangle className="w-3 h-3" />
                                <span>Registrar Falha</span>
                              </button>
                            </>
                          )}
                          {col.id === 'pos_processo' && (
                            <button
                              type="button"
                              onClick={() => moveOrdemStatus(op.id, 'embalagem')}
                              className="btn-brand w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <span>Embalar</span>
                              <ArrowRight className="w-3 h-3" />
                            </button>
                          )}
                          {col.id === 'embalagem' && (
                            <button
                              type="button"
                              onClick={() => concludeOrdem(op.id)}
                              className="w-full py-1.5 px-2.5 rounded-lg text-[11px] font-semibold bg-emerald-600 hover:bg-emerald-700 text-white inline-flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <CheckCircle2 className="w-3 h-3" />
                              <span>Concluir e Faturar</span>
                            </button>
                          )}
                          {col.id === 'concluido' && (
                            <div className="flex items-center justify-center gap-1 text-[11px] font-medium text-emerald-600 dark:text-emerald-400 py-1">
                              <CheckCircle2 className="w-3.5 h-3.5" />
                              <span>Faturado</span>
                            </div>
                          )}
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* ORDENS CONCLUÍDAS */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Ordens Concluídas e Faturadas
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {ordensConcluidas.length} ordem(ns) · Total faturado:{' '}
              <strong className="text-emerald-600 dark:text-emerald-400">
                {formatCurrency(totalConcluidasValor)}
              </strong>
            </p>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buscaConcluidas}
                onChange={(e) => setBuscaConcluidas(e.target.value)}
                placeholder="Buscar OP, peça, cliente..."
                className="input-field rounded-xl pl-8 pr-3 py-1.5 text-xs w-52"
              />
            </div>

            <div className="inline-flex p-0.5 rounded-lg bg-slate-100 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setViewMode('tabela')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'tabela'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <List className="w-3.5 h-3.5" />
                <span>Tabela</span>
              </button>
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                className={`px-2.5 py-1.5 rounded-md text-xs font-medium inline-flex items-center gap-1 cursor-pointer ${
                  viewMode === 'cards'
                    ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-100 shadow-xs'
                    : 'text-slate-500'
                }`}
              >
                <LayoutGrid className="w-3.5 h-3.5" />
                <span>Cards</span>
              </button>
            </div>
          </div>
        </div>

        {ordensConcluidas.length === 0 ? (
          <div className="py-8 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma ordem concluída encontrada.
          </div>
        ) : viewMode === 'tabela' ? (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-3 font-medium">Código</th>
                  <th className="py-2.5 px-3 font-medium">Peça</th>
                  <th className="py-2.5 px-3 font-medium">Cliente</th>
                  <th className="py-2.5 px-3 font-medium text-right">Qtd</th>
                  <th className="py-2.5 px-3 font-medium">Impressora</th>
                  <th className="py-2.5 px-3 font-medium">Filamentos</th>
                  <th className="py-2.5 px-3 font-medium text-right">Valor Real</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Ações</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {ordensConcluidas.map((op) => (
                  <tr
                    key={op.id}
                    className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                  >
                    <td className="py-3 pr-3">
                      <div className="font-code font-semibold text-[var(--brand-primary)]">
                        {op.codigoOP}
                      </div>
                      <div className="text-[11px] text-slate-400 tabular-nums">
                        {op.dataConclusao || op.data || ''}
                      </div>
                    </td>
                    <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {op.nomePeca}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{op.cliente}</td>
                    <td className="py-3 px-3 text-right tabular-nums">{op.quantidade || 1} un</td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {op.impressora}
                    </td>
                    <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                      {op.filamentosUsados && op.filamentosUsados.length > 0
                        ? op.filamentosUsados.map((f) => `${f.nome} (${f.massaG}g)`).join(', ')
                        : `${op.massaG || 0}g`}
                    </td>
                    <td className="py-3 px-3 text-right font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums">
                      {formatCurrency(op.valorTotal || 0)}
                    </td>
                    <td className="py-3 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteOpTarget(op)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Excluir OP"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
            {ordensConcluidas.map((op) => (
              <div
                key={op.id}
                className="rounded-xl border border-[var(--border-subtle)] p-4 space-y-2.5 text-xs"
              >
                <div className="flex items-center justify-between">
                  <span className="font-code font-semibold text-[var(--brand-primary)]">
                    {op.codigoOP}
                  </span>
                  <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
                    {formatCurrency(op.valorTotal || 0)}
                  </span>
                </div>
                <div className="font-semibold text-sm text-slate-900 dark:text-slate-100">
                  {op.nomePeca}
                </div>
                <div className="text-slate-500 dark:text-slate-400">
                  {op.cliente} · {op.quantidade || 1} un · {op.impressora}
                </div>
                <div className="pt-2 border-t border-[var(--border-subtle)] flex items-center justify-between text-[11px] text-slate-400">
                  <span className="tabular-nums">{op.dataConclusao || op.data || ''}</span>
                  <button
                    type="button"
                    onClick={() => setDeleteOpTarget(op)}
                    className="text-rose-500 hover:underline cursor-pointer"
                  >
                    Excluir
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </section>

      {/* HISTÓRICO DE FALHAS / REFUGOS */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pb-3 border-b border-[var(--border-subtle)]">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Histórico de Falhas e Refugos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
              {falhasStats.gramas.toFixed(0)}g perdidos · {falhasStats.horas.toFixed(1)}h de máquina ·
              Prejuízo estimado: {formatCurrency(falhasStats.custo)}
            </p>
          </div>
        </div>

        {data.historicoFalhas.length === 0 ? (
          <div className="py-6 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma falha ou refugo registrado.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-slate-500 dark:text-slate-400">
                  <th className="py-2 pr-3 font-medium">Data</th>
                  <th className="py-2 px-3 font-medium">Origem / Peça</th>
                  <th className="py-2 px-3 font-medium">Material</th>
                  <th className="py-2 px-3 font-medium text-right">Perda</th>
                  <th className="py-2 px-3 font-medium text-right">Horas</th>
                  <th className="py-2 px-3 font-medium text-right">Prejuízo</th>
                  <th className="py-2 px-3 font-medium">Motivo</th>
                  <th className="py-2 pl-3 font-medium text-right">Ação</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {data.historicoFalhas.map((f) => (
                  <tr key={f.id}>
                    <td className="py-2.5 pr-3 tabular-nums text-slate-500">{f.data}</td>
                    <td className="py-2.5 px-3 font-medium text-slate-900 dark:text-slate-100">
                      {f.opCodigo !== 'AVULSO' && (
                        <span className="font-code text-[var(--brand-primary)] mr-1.5">
                          {f.opCodigo}
                        </span>
                      )}
                      {f.nomePeca}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{f.material}</td>
                    <td className="py-2.5 px-3 text-right font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                      {f.gramas}g
                    </td>
                    <td className="py-2.5 px-3 text-right tabular-nums text-slate-600 dark:text-slate-300">
                      {f.horas}h
                    </td>
                    <td className="py-2.5 px-3 text-right font-semibold text-rose-600 dark:text-rose-400 tabular-nums">
                      - {formatCurrency(f.custo || 0)}
                    </td>
                    <td className="py-2.5 px-3 text-slate-600 dark:text-slate-300">{f.motivo}</td>
                    <td className="py-2.5 pl-3 text-right">
                      <button
                        type="button"
                        onClick={() => setDeleteFailureTarget(f)}
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Excluir registro de falha"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* MODAL REGISTRAR FALHA */}
      {failureModalOp && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveFailure}
            className="surface-card rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {failureModalOp === 'avulso'
                  ? 'Registrar Perda / Refugo Avulso'
                  : `Registrar Falha — ${failureModalOp.codigoOP}`}
              </h3>
              <button
                type="button"
                onClick={() => setFailureModalOp(null)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {failureModalOp === 'avulso' && (
              <>
                <div>
                  <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Peça ou Teste *
                  </label>
                  <input
                    type="text"
                    value={failDesc}
                    onChange={(e) => setFailDesc(e.target.value)}
                    placeholder="Ex: Teste suporte articulado"
                    required
                    className="input-field w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                {data.estoque.length > 0 && (
                  <div>
                    <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                      Filamento a Debitar (opcional)
                    </label>
                    <select
                      value={failFilamentoId}
                      onChange={(e) => setFailFilamentoId(e.target.value)}
                      className="input-field w-full rounded-xl px-3 py-2 text-xs"
                    >
                      <option value="">Não debitar de rolo específico</option>
                      {data.estoque.map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.material} {f.cor} ({f.pesoAtualG}g)
                        </option>
                      ))}
                    </select>
                  </div>
                )}
              </>
            )}

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Filamento Perdido (g) *
                </label>
                <input
                  type="number"
                  min={1}
                  value={failGramas}
                  onChange={(e) => setFailGramas(Math.max(0, parseFloat(e.target.value) || 0))}
                  required
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Horas Perdidas
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.1"
                  value={failHoras}
                  onChange={(e) => setFailHoras(Math.max(0, parseFloat(e.target.value) || 0))}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Motivo da Falha
              </label>
              <input
                type="text"
                value={failMotivo}
                onChange={(e) => setFailMotivo(e.target.value)}
                className="input-field w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setFailureModalOp(null)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="px-4 py-2 rounded-lg text-xs font-semibold bg-rose-600 hover:bg-rose-700 text-white cursor-pointer"
              >
                Registrar Perda
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteOpTarget)}
        title="Remover ordem de produção?"
        description={
          deleteOpTarget
            ? `Excluir ${deleteOpTarget.codigoOP} (${deleteOpTarget.nomePeca})? Se já estiver faturada, o lançamento correspondente também será removido.`
            : ''
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteOpTarget) deleteOrdem(deleteOpTarget.id);
          setDeleteOpTarget(null);
        }}
        onCancel={() => setDeleteOpTarget(null)}
      />

      <ConfirmDialog
        open={Boolean(deleteFailureTarget)}
        title="Excluir registro de falha?"
        description="Deseja remover este registro do histórico de desperdício?"
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteFailureTarget) deleteFailure(deleteFailureTarget.id);
          setDeleteFailureTarget(null);
        }}
        onCancel={() => setDeleteFailureTarget(null)}
      />
    </div>
  );
};
