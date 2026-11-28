import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  Copy,
  DollarSign,
  FileDown,
  FileText,
  FolderKanban,
  Plus,
  Search,
  Trash2,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KpiCard } from '../components/KpiCard';
import { QuoteProposalModal } from '../components/QuoteProposalModal';
import {
  buildQuoteWhatsAppText,
  calculateChannelFee,
  formatCurrency,
  getChannelSpec,
} from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { Orcamento, OrcamentoStatus } from '../types/erp';

const STATUS_FILTERS: { id: string; label: string }[] = [
  { id: 'todos', label: 'Todos' },
  { id: 'aberto', label: 'Em Aberto' },
  { id: 'aprovado', label: 'Aprovados' },
  { id: 'em_producao', label: 'Em Produção' },
  { id: 'concluido', label: 'Concluídos' },
];

const STATUS_LABELS: Record<string, string> = {
  aberto: 'Em Aberto',
  aprovado: 'Aprovado',
  em_producao: 'Em Produção',
  concluido: 'Concluído',
};

export const OrcamentosPage: React.FC = () => {
  const {
    data,
    updateOrcamentoPrecoReal,
    updateOrcamentoStatus,
    deleteOrcamento,
    sendOrcamentoToKanban,
    setActiveTab,
    notify,
  } = useErp();

  const [statusFilter, setStatusFilter] = useState('todos');
  const [search, setSearch] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<Orcamento | null>(null);
  const [proposalModalOpen, setProposalModalOpen] = useState(false);
  const [proposalTarget, setProposalTarget] = useState<Orcamento | null>(null);

  const openNewProposal = () => {
    setProposalTarget(null);
    setProposalModalOpen(true);
  };

  const openProposalForQuote = (orc: Orcamento) => {
    setProposalTarget(orc);
    setProposalModalOpen(true);
  };

  const filteredQuotes = useMemo(() => {
    const q = search.trim().toLowerCase();
    return data.orcamentos.filter((o) => {
      const st = o.status || 'aberto';
      if (statusFilter !== 'todos' && st !== statusFilter) return false;
      if (
        q &&
        !(
          o.codigoORC?.toLowerCase().includes(q) ||
          o.nomePeca?.toLowerCase().includes(q) ||
          o.cliente?.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [data.orcamentos, statusFilter, search]);

  const kpis = useMemo(() => {
    const totalValor = data.orcamentos.reduce(
      (acc, o) => acc + (typeof o.precoRealTotal === 'number' ? o.precoRealTotal : o.precoSugeridoTotal || 0),
      0
    );
    const totalCusto = data.orcamentos.reduce((acc, o) => acc + (o.custoTotal || 0), 0);
    const totalTaxas = data.orcamentos.reduce((acc, o) => {
      const real =
        typeof o.precoRealTotal === 'number' ? o.precoRealTotal : o.precoSugeridoTotal || 0;
      return acc + calculateChannelFee(o.canal || 'pix', real);
    }, 0);
    const totalLucro = totalValor - totalCusto - totalTaxas;
    const margemMedia = totalValor > 0 ? (totalLucro / totalValor) * 100 : 0;
    const abertos = data.orcamentos.filter((o) => !o.status || o.status === 'aberto').length;
    return {
      totalCount: data.orcamentos.length,
      abertos,
      totalValor,
      totalCusto,
      totalLucro,
      margemMedia,
    };
  }, [data.orcamentos]);

  const handleCopyWhatsApp = async (orc: Orcamento) => {
    try {
      await navigator.clipboard.writeText(buildQuoteWhatsAppText(orc));
      notify(`Orçamento ${orc.codigoORC} copiado com Preço Real.`);
    } catch {
      notify('Não foi possível copiar o texto.', 'error');
    }
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <FileText className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Orçamentos
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Compare preço sugerido com o preço real negociado e envie propostas aprovadas para o chão de fábrica.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 self-start sm:self-auto">
          <button
            type="button"
            onClick={() => setActiveTab('calculadora')}
            className="px-3.5 py-2 rounded-xl text-xs font-medium surface-card text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Via Calculadora</span>
          </button>
          <button
            type="button"
            onClick={openNewProposal}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            <span>Novo Orçamento (PDF / Imagem)</span>
          </button>
        </div>
      </header>

      {/* KPIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total de Orçamentos"
          value={kpis.totalCount}
          subtext={`${kpis.abertos} em negociação`}
          icon={FileText}
        />
        <KpiCard
          label="Valor Total Orçado (Real)"
          value={formatCurrency(kpis.totalValor)}
          subtext="Soma dos preços reais"
          icon={DollarSign}
          tone="brand"
        />
        <KpiCard
          label="Custo Industrial Total"
          value={formatCurrency(kpis.totalCusto)}
          subtext="Matéria-prima e operação"
          icon={Wallet}
          tone="warning"
        />
        <KpiCard
          label="Lucro Projetado (Real)"
          value={formatCurrency(kpis.totalLucro)}
          subtext={`Margem média líquida: ${kpis.margemMedia.toFixed(1)}%`}
          icon={TrendingUp}
          tone="success"
        />
      </div>

      {/* BARRA DE BUSCA E FILTRO POR STATUS */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar por código ORC, peça ou cliente..."
            className="input-field w-full rounded-xl pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          {STATUS_FILTERS.map((f) => {
            const active = statusFilter === f.id;
            return (
              <button
                key={f.id}
                type="button"
                onClick={() => setStatusFilter(f.id)}
                className={`px-3 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                  active
                    ? 'bg-[var(--brand-primary)] text-white'
                    : 'surface-card text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>
      </div>

      {/* LISTA DE ORÇAMENTOS */}
      {filteredQuotes.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <FileText className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Nenhum orçamento encontrado
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Use a Composição de Preços para gerar e salvar propostas comerciais.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewProposal}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Criar Primeiro Orçamento</span>
          </button>
        </div>
      ) : (
        <div className="space-y-4">
          {filteredQuotes.map((orc) => {
            const qtd = Math.max(1, orc.quantidade || 1);
            const precoRealTotal =
              typeof orc.precoRealTotal === 'number'
                ? orc.precoRealTotal
                : orc.precoSugeridoTotal || 0;
            const precoRealUnit = precoRealTotal / qtd;
            const sugeridoTotal = orc.precoSugeridoTotal || 0;
            const sugeridoUnit = orc.precoSugeridoUnit || sugeridoTotal / qtd;
            const custoTotal = orc.custoTotal || 0;
            const taxasCanal = calculateChannelFee(orc.canal || 'pix', precoRealTotal);
            const lucroReal = precoRealTotal - custoTotal - taxasCanal;
            const margemRealPct = precoRealTotal > 0 ? (lucroReal / precoRealTotal) * 100 : 0;
            const diffPreco = precoRealTotal - sugeridoTotal;
            const diffPct =
              sugeridoTotal > 0 ? ((precoRealTotal / sugeridoTotal) - 1) * 100 : 0;

            const st = (orc.status || 'aberto') as OrcamentoStatus;
            const jaNoKanban = st === 'em_producao' || st === 'concluido';
            const canalSpec = getChannelSpec(orc.canal || 'pix');

            return (
              <div key={orc.id} className="surface-card rounded-2xl p-5 space-y-4">
                {/* TOPO DO CARD */}
                <div className="flex flex-wrap items-center justify-between gap-3 pb-3 border-b border-[var(--border-subtle)]">
                  <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs">
                    <span className="font-code font-semibold text-[var(--brand-primary)]">
                      {orc.codigoORC}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-slate-500 dark:text-slate-400 tabular-nums">
                      {orc.data}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {STATUS_LABELS[st] || st}
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="text-slate-500 dark:text-slate-400">{canalSpec.nomeCurto}</span>
                  </div>

                  <div className="flex items-center gap-2">
                    <select
                      value={st}
                      onChange={(e) =>
                        updateOrcamentoStatus(orc.id, e.target.value as OrcamentoStatus)
                      }
                      className="input-field rounded-lg px-2.5 py-1.5 text-xs"
                      aria-label="Alterar status do orçamento"
                    >
                      <option value="aberto">Em Aberto</option>
                      <option value="aprovado">Aprovado</option>
                      <option value="em_producao">Em Produção</option>
                      <option value="concluido">Concluído</option>
                    </select>
                    <button
                      type="button"
                      onClick={() => setDeleteTarget(orc)}
                      className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                      aria-label="Excluir orçamento"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>

                {/* CORPO 2 COLUNAS */}
                <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
                  <div className="lg:col-span-7 space-y-3">
                    <div>
                      <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                        {orc.nomePeca}
                      </h3>
                      <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">
                        Cliente:{' '}
                        <strong className="text-slate-800 dark:text-slate-200">
                          {orc.cliente}
                        </strong>
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300 tabular-nums">
                      <span>{qtd} un</span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span>{orc.impressora}</span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span>{(orc.massaTotalG || 0).toFixed(0)}g total</span>
                      <span className="text-slate-300 dark:text-slate-700">·</span>
                      <span>{(orc.tempoTotalH || 0).toFixed(1)}h</span>
                    </div>

                    {orc.filamentosUsados && orc.filamentosUsados.length > 0 && (
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs text-slate-600 dark:text-slate-300">
                        {orc.filamentosUsados.map((f, i) => (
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

                    {orc.isCombo && orc.itensCombo && orc.itensCombo.length > 0 && (
                      <div className="text-xs text-slate-600 dark:text-slate-300 pt-1">
                        <span className="font-medium text-slate-700 dark:text-slate-200">
                          Itens do Combo:{' '}
                        </span>
                        {orc.itensCombo
                          .map((i) => `${i.quantidade}x ${i.nomePeca}`)
                          .join(' · ')}
                      </div>
                    )}

                    {!orc.isCombo && orc.materiaisUsados && orc.materiaisUsados.length > 0 && (
                      <div className="text-xs text-slate-500 dark:text-slate-400">
                        Insumos por peça:{' '}
                        {orc.materiaisUsados.map((m) => `${m.qtd}x ${m.nome}`).join(', ')}
                      </div>
                    )}
                  </div>

                  {/* PAINEL PREÇO SUGERIDO vs PREÇO REAL EDITÁVEL */}
                  <div className="lg:col-span-5 rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border-subtle)] p-4 space-y-3">
                    <div className="flex justify-between text-xs tabular-nums">
                      <span className="text-slate-500 dark:text-slate-400">Custo Industrial</span>
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {formatCurrency(custoTotal)} ({formatCurrency(custoTotal / qtd)}/un)
                      </span>
                    </div>
                    <div className="flex justify-between text-xs tabular-nums pb-2 border-b border-[var(--border-subtle)]">
                      <span className="text-slate-500 dark:text-slate-400">Preço Sugerido</span>
                      <span className="font-medium text-slate-700 dark:text-slate-200">
                        {formatCurrency(sugeridoTotal)} ({formatCurrency(sugeridoUnit)}/un)
                      </span>
                    </div>

                    <div className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <label className="font-semibold text-slate-900 dark:text-slate-100">
                          Preço Real (Lote)
                        </label>
                        <span
                          className={`font-medium tabular-nums ${
                            Math.abs(diffPreco) < 0.05
                              ? 'text-slate-400'
                              : diffPreco > 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-amber-600 dark:text-amber-400'
                          }`}
                        >
                          {Math.abs(diffPreco) < 0.05
                            ? 'Igual ao sugerido'
                            : `${diffPreco > 0 ? '+' : ''}${formatCurrency(diffPreco)} (${
                                diffPct > 0 ? '+' : ''
                              }${diffPct.toFixed(1)}%)`}
                        </span>
                      </div>

                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold text-slate-500">R$</span>
                        <input
                          type="number"
                          step="0.50"
                          min={0}
                          value={Number(precoRealTotal.toFixed(2))}
                          onChange={(e) => {
                            const val = parseFloat(e.target.value);
                            if (!Number.isNaN(val)) updateOrcamentoPrecoReal(orc.id, val);
                          }}
                          className="input-field flex-1 rounded-lg px-3 py-1.5 text-sm font-bold tabular-nums text-[var(--brand-primary)]"
                        />
                      </div>

                      <div className="flex justify-between text-xs tabular-nums pt-1">
                        <span className="text-slate-500 dark:text-slate-400">
                          Unitário Real: <strong>{formatCurrency(precoRealUnit)}</strong>
                        </span>
                        <span
                          className={`font-semibold ${
                            lucroReal >= 0
                              ? 'text-emerald-600 dark:text-emerald-400'
                              : 'text-rose-600 dark:text-rose-400'
                          }`}
                        >
                          Lucro: {formatCurrency(lucroReal)} ({margemRealPct.toFixed(1)}%)
                        </span>
                      </div>
                    </div>
                  </div>
                </div>

                {/* AÇÕES */}
                <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => openProposalForQuote(orc)}
                      className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-slate-300 dark:border-slate-700 bg-slate-800 text-white hover:bg-slate-700 dark:bg-slate-200 dark:text-slate-900 dark:hover:bg-slate-300 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FileDown className="w-3.5 h-3.5" />
                      <span>Proposta PDF / Imagem</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => void handleCopyWhatsApp(orc)}
                      className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Copy className="w-3.5 h-3.5" />
                      <span>Copiar WhatsApp</span>
                    </button>
                  </div>

                  {jaNoKanban ? (
                    <button
                      type="button"
                      onClick={() => setActiveTab('kanban')}
                      className="px-4 py-2 rounded-xl text-xs font-semibold border border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-primary)] inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderKanban className="w-3.5 h-3.5" />
                      <span>Ver no Chão de Fábrica</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => {
                        sendOrcamentoToKanban(orc.id);
                        setActiveTab('kanban');
                      }}
                      className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <FolderKanban className="w-3.5 h-3.5" />
                      <span>Enviar p/ Chão de Fábrica</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      <QuoteProposalModal
        open={proposalModalOpen}
        initialQuote={proposalTarget}
        onClose={() => {
          setProposalModalOpen(false);
          setProposalTarget(null);
        }}
      />

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir orçamento?"
        description={
          deleteTarget
            ? `Remover o orçamento ${deleteTarget.codigoORC} (${deleteTarget.nomePeca})?`
            : ''
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteOrcamento(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
