import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  DollarSign,
  FileSpreadsheet,
  Pencil,
  Percent,
  Receipt,
  Search,
  Trash2,
  TrendingDown,
  TrendingUp,
  Wallet,
  X,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KpiCard } from '../components/KpiCard';
import { PeriodFilter } from '../components/PeriodFilter';
import {
  computeFinanceSummary,
  computeMonthlySeries,
  formatMonthLabel,
  getPeriodTitle,
} from '../services/financeEngine';
import { formatCurrency, getChannelSpec } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { PeriodFilterState } from '../types/erp';

type FinanceSubTab = 'transacoes' | 'dre' | 'graficos';

export const FinanceiroPage: React.FC = () => {
  const { data, brandColor, updateMonthClosing, resetMonthClosing, notify } = useErp();

  const now = new Date();
  const [subTab, setSubTab] = useState<FinanceSubTab>('transacoes');
  const [period, setPeriod] = useState<PeriodFilterState>({
    mode: 'total',
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    startDate: '',
    endDate: '',
  });
  const [busca, setBusca] = useState('');
  const [canalFilter, setCanalFilter] = useState('todos');

  // Modal Editar Fechamento Mensal
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [editReceita, setEditReceita] = useState<number>(0);
  const [editTaxas, setEditTaxas] = useState<number>(0);
  const [editCustos, setEditCustos] = useState<number>(0);
  const [editPedidos, setEditPedidos] = useState<number>(0);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);

  const summary = useMemo(
    () => computeFinanceSummary(data.faturamento, data.ordens, period),
    [data.faturamento, data.ordens, period]
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(data.faturamento, period),
    [data.faturamento, period]
  );

  const filteredTransactions = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return summary.filteredFaturamento.filter((item) => {
      const ch = item.canal || 'pix';
      if (canalFilter !== 'todos' && ch !== canalFilter) return false;
      if (
        q &&
        !(
          item.descricao?.toLowerCase().includes(q) ||
          item.codigoOP?.toLowerCase().includes(q) ||
          item.nomePeca?.toLowerCase().includes(q) ||
          item.cliente?.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [summary.filteredFaturamento, busca, canalFilter]);

  const currentYearMonth = `${period.year}-${String(period.month).padStart(2, '0')}`;

  const openEditMonthModal = () => {
    if (period.mode !== 'mensal') {
      notify('Selecione o filtro "Mensal" para editar o fechamento de um mês específico.', 'info');
      return;
    }
    setEditReceita(Number(summary.receitaBruta.toFixed(2)));
    setEditTaxas(Number(summary.taxas.toFixed(2)));
    setEditCustos(Number(summary.custos.toFixed(2)));
    setEditPedidos(summary.pedidosCount);
    setEditModalOpen(true);
  };

  const handleSaveMonthClosing = (e: React.FormEvent) => {
    e.preventDefault();
    updateMonthClosing(currentYearMonth, editReceita, editTaxas, editCustos, editPedidos);
    setEditModalOpen(false);
  };

  const breakdownChartData = [
    { name: 'Receita Bruta', valor: Number(summary.receitaBruta.toFixed(2)), fill: brandColor },
    { name: 'Taxas', valor: Number(summary.taxas.toFixed(2)), fill: '#EF4444' },
    { name: 'Custos (CPV)', valor: Number(summary.custos.toFixed(2)), fill: '#F59E0B' },
    { name: 'Lucro Líquido', valor: Number(Math.max(0, summary.lucroLiquido).toFixed(2)), fill: '#10B981' },
  ];

  const subTabs: {
    id: FinanceSubTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
  }[] = [
    { id: 'transacoes', label: 'Transações', icon: Receipt },
    { id: 'dre', label: 'DRE Contábil', icon: FileSpreadsheet },
    { id: 'graficos', label: 'Gráficos', icon: BarChart3 },
  ];

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Wallet className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Controle Financeiro
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Gerencie receitas, comissões, custos de fabricação (CPV) e demonstrativo contábil.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={openEditMonthModal}
            className="px-3.5 py-2 rounded-xl text-xs font-medium surface-card text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Pencil className="w-3.5 h-3.5" />
            <span>Editar Mês</span>
          </button>
          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border border-rose-200 dark:border-rose-900/60 text-rose-600 dark:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Zerar Período</span>
          </button>
        </div>
      </header>

      {/* SUB-ABAS HORIZONTAIS */}
      <div className="inline-flex items-center gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
        {subTabs.map((t) => {
          const Icon = t.icon;
          const active = subTab === t.id;
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setSubTab(t.id)}
              className={`px-3.5 py-1.5 rounded-lg text-xs font-medium inline-flex items-center gap-1.5 transition-colors whitespace-nowrap cursor-pointer ${
                active
                  ? 'bg-white dark:bg-slate-900 text-slate-900 dark:text-slate-50 shadow-xs'
                  : 'text-slate-600 dark:text-slate-400 hover:text-slate-900 dark:hover:text-slate-200'
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{t.label}</span>
            </button>
          );
        })}
      </div>

      {/* FILTRO DE PERÍODO */}
      <PeriodFilter
        value={period}
        onChange={setPeriod}
        rightMeta={`${summary.filteredFaturamento.length} lançamento(s) · ${summary.pedidosCount} pedido(s)`}
      />

      {/* 4 KPIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Receita Bruta"
          value={formatCurrency(summary.receitaBruta)}
          subtext={`${summary.pedidosCount} pedidos faturados`}
          icon={TrendingUp}
          tone="default"
        />
        <KpiCard
          label="Taxas / Comissões"
          value={`- ${formatCurrency(summary.taxas)}`}
          subtext={`${summary.impactoTaxasPct.toFixed(1)}% sobre receita bruta`}
          icon={TrendingDown}
          tone="danger"
        />
        <KpiCard
          label="Custos (CPV)"
          value={`- ${formatCurrency(summary.custos)}`}
          subtext={`${summary.impactoCpvPct.toFixed(1)}% sobre receita bruta`}
          icon={DollarSign}
          tone="warning"
        />
        <KpiCard
          label="Lucro Líquido"
          value={formatCurrency(summary.lucroLiquido)}
          subtext={`Margem líquida: ${summary.margemPct.toFixed(1)}%`}
          icon={Percent}
          tone={summary.lucroLiquido >= 0 ? 'success' : 'danger'}
        />
      </div>

      {/* SUB-ABA: TRANSAÇÕES */}
      {subTab === 'transacoes' && (
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Ordens Faturadas e Lançamentos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {getPeriodTitle(period)} · {filteredTransactions.length} registro(s)
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={busca}
                  onChange={(e) => setBusca(e.target.value)}
                  placeholder="Buscar OP, peça, cliente..."
                  className="input-field rounded-xl pl-8 pr-3 py-1.5 text-xs w-52"
                />
              </div>
              <select
                value={canalFilter}
                onChange={(e) => setCanalFilter(e.target.value)}
                className="input-field rounded-xl px-3 py-1.5 text-xs"
                aria-label="Filtrar por canal"
              >
                <option value="todos">Todos os Canais</option>
                <option value="pix">Pix</option>
                <option value="shopee">Shopee</option>
                <option value="ml_classico">ML Clássico</option>
                <option value="ml_premium">ML Premium</option>
                <option value="cartao">Cartão</option>
              </select>
            </div>
          </div>

          {filteredTransactions.length === 0 ? (
            <div className="py-12 text-center text-xs text-slate-500 dark:text-slate-400">
              Nenhuma transação encontrada para o período selecionado.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-[var(--border-subtle)] text-slate-500 dark:text-slate-400">
                    <th className="py-2.5 pr-3 font-medium">Referência</th>
                    <th className="py-2.5 px-3 font-medium">Descrição / Peça</th>
                    <th className="py-2.5 px-3 font-medium">Cliente</th>
                    <th className="py-2.5 px-3 font-medium">Canal</th>
                    <th className="py-2.5 px-3 font-medium text-right">Bruto</th>
                    <th className="py-2.5 px-3 font-medium text-right">Taxas</th>
                    <th className="py-2.5 px-3 font-medium text-right">Custos</th>
                    <th className="py-2.5 pl-3 font-medium text-right">Lucro Líquido</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--border-subtle)]">
                  {filteredTransactions.map((item) => {
                    const bruto = Number(item.valorBruto) || 0;
                    const tax = Number(item.taxas) || 0;
                    const cus = Number(item.custos) || 0;
                    const luc = bruto - tax - cus;
                    const margem = bruto > 0 ? (luc / bruto) * 100 : 0;
                    return (
                      <tr
                        key={item.id}
                        className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                      >
                        <td className="py-3 pr-3 whitespace-nowrap">
                          <div className="font-code font-semibold text-[var(--brand-primary)]">
                            {item.codigoOP || 'MANUAL'}
                          </div>
                          <div className="text-[11px] text-slate-400 tabular-nums">
                            {item.data || item.mes}
                          </div>
                        </td>
                        <td className="py-3 px-3 font-medium text-slate-900 dark:text-slate-100">
                          {item.nomePeca || item.descricao}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300">
                          {item.cliente || 'Fechamento'}
                        </td>
                        <td className="py-3 px-3 text-slate-600 dark:text-slate-300 whitespace-nowrap">
                          {getChannelSpec(item.canal || 'pix').nomeCurto}
                        </td>
                        <td className="py-3 px-3 text-right font-semibold text-slate-900 dark:text-slate-100 tabular-nums whitespace-nowrap">
                          {formatCurrency(bruto)}
                        </td>
                        <td className="py-3 px-3 text-right text-rose-600 dark:text-rose-400 tabular-nums whitespace-nowrap">
                          - {formatCurrency(tax)}
                        </td>
                        <td className="py-3 px-3 text-right text-amber-600 dark:text-amber-400 tabular-nums whitespace-nowrap">
                          - {formatCurrency(cus)}
                        </td>
                        <td className="py-3 pl-3 text-right tabular-nums whitespace-nowrap">
                          <div
                            className={`font-semibold ${
                              luc >= 0
                                ? 'text-emerald-600 dark:text-emerald-400'
                                : 'text-rose-600 dark:text-rose-400'
                            }`}
                          >
                            {formatCurrency(luc)}
                          </div>
                          <div className="text-[11px] text-slate-400">{margem.toFixed(1)}%</div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>
      )}

      {/* SUB-ABA: DRE CONTÁBIL */}
      {subTab === 'dre' && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
          <section className="lg:col-span-7 surface-card rounded-2xl p-6 space-y-4">
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Demonstrativo de Resultado (DRE)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {getPeriodTitle(period)}
              </p>
            </div>

            <div className="divide-y divide-[var(--border-subtle)] text-xs">
              <div className="py-3 flex justify-between font-semibold text-slate-900 dark:text-slate-100">
                <span>(+) Receita Operacional Bruta</span>
                <span className="tabular-nums">{formatCurrency(summary.receitaBruta)}</span>
              </div>
              <div className="py-3 flex justify-between text-rose-600 dark:text-rose-400">
                <span>(-) Comissões e Taxas de Canais</span>
                <span className="tabular-nums">- {formatCurrency(summary.taxas)}</span>
              </div>
              <div className="py-3 px-3 rounded-lg bg-slate-50 dark:bg-slate-900/50 flex justify-between font-semibold text-slate-800 dark:text-slate-200">
                <span>(=) Receita Operacional Líquida</span>
                <span className="tabular-nums">{formatCurrency(summary.receitaLiquida)}</span>
              </div>
              <div className="py-3 flex justify-between text-amber-600 dark:text-amber-400">
                <span>(-) Custos Variáveis de Produção (CPV)</span>
                <span className="tabular-nums">- {formatCurrency(summary.custos)}</span>
              </div>
              <div className="py-3.5 px-3 mt-2 rounded-xl bg-emerald-50 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50 flex justify-between font-bold text-sm text-emerald-700 dark:text-emerald-400">
                <span>(=) Lucro Operacional Líquido</span>
                <span className="tabular-nums">{formatCurrency(summary.lucroLiquido)}</span>
              </div>
            </div>
          </section>

          <section className="lg:col-span-5 surface-card rounded-2xl p-6 space-y-4">
            <div className="border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Indicadores de Eficiência
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Proporção sobre o faturamento bruto do período
              </p>
            </div>

            <div className="space-y-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-300">Margem Líquida</span>
                <span className="font-bold text-emerald-600 dark:text-emerald-400 tabular-nums text-sm">
                  {summary.margemPct.toFixed(1)}%
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-300">Impacto CPV (Produção)</span>
                <span className="font-bold text-amber-600 dark:text-amber-400 tabular-nums text-sm">
                  {summary.impactoCpvPct.toFixed(1)}%
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-300">Impacto Taxas / Marketplaces</span>
                <span className="font-bold text-rose-600 dark:text-rose-400 tabular-nums text-sm">
                  {summary.impactoTaxasPct.toFixed(1)}%
                </span>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50 flex justify-between items-center">
                <span className="text-slate-600 dark:text-slate-300">Ticket Médio por Pedido</span>
                <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums text-sm">
                  {formatCurrency(summary.ticketMedio)}
                </span>
              </div>
            </div>
          </section>
        </div>
      )}

      {/* SUB-ABA: GRÁFICOS */}
      {subTab === 'graficos' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Composição do Resultado
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                {getPeriodTitle(period)}
              </p>
            </div>
            <div className="h-72">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={breakdownChartData} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="name" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(val: unknown) => formatCurrency(Number(val) || 0)}
                    contentStyle={{
                      borderRadius: 10,
                      fontSize: 12,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                  <Bar dataKey="valor" radius={[8, 8, 0, 0]} maxBarSize={56}>
                    {breakdownChartData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.fill} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Evolução Mensal (Receita vs Lucro)
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Comparativo histórico por competência
              </p>
            </div>
            {monthlySeries.length === 0 ? (
              <div className="h-72 flex items-center justify-center text-xs text-slate-500">
                Nenhum dado disponível para o período.
              </div>
            ) : (
              <div className="h-72">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={monthlySeries} margin={{ top: 8, right: 16, left: 0, bottom: 8 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                    <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <YAxis tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                    <Tooltip
                      formatter={(val: unknown) => formatCurrency(Number(val) || 0)}
                      contentStyle={{
                        borderRadius: 10,
                        fontSize: 12,
                        border: '1px solid var(--border-subtle)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    />
                    <Bar dataKey="receita" name="Receita" fill={brandColor} radius={[6, 6, 0, 0]} />
                    <Bar dataKey="lucro" name="Lucro" fill="#10B981" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </section>
        </div>
      )}

      {/* MODAL EDITAR FECHAMENTO MENSAL */}
      {editModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSaveMonthClosing}
            className="surface-card rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <div>
                <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Editar Fechamento Mensal
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {formatMonthLabel(currentYearMonth)}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Receita Bruta (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editReceita}
                  onChange={(e) => setEditReceita(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Taxas Canais (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editTaxas}
                  onChange={(e) => setEditTaxas(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Custos CPV (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  value={editCustos}
                  onChange={(e) => setEditCustos(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Pedidos Entregues
                </label>
                <input
                  type="number"
                  min={0}
                  value={editPedidos}
                  onChange={(e) => setEditPedidos(parseInt(e.target.value, 10) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditModalOpen(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                Salvar Fechamento
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={resetConfirmOpen}
        title="Zerar lançamentos financeiros?"
        description={
          period.mode === 'mensal'
            ? `Isso removerá todos os lançamentos financeiros de ${formatMonthLabel(currentYearMonth)}.`
            : 'Isso removerá TODOS os lançamentos financeiros acumulados. Se quiser limpar apenas um mês, selecione o filtro "Mensal" primeiro.'
        }
        confirmLabel="Zerar"
        destructive
        onConfirm={() => {
          resetMonthClosing(period.mode === 'mensal' ? currentYearMonth : 'todos');
          setResetConfirmOpen(false);
        }}
        onCancel={() => setResetConfirmOpen(false)}
      />
    </div>
  );
};
