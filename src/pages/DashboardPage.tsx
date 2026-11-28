import React, { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calculator,
  Clock,
  DollarSign,
  FolderKanban,
  Layers,
  LayoutGrid,
  Package,
  TrendingUp,
} from 'lucide-react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { computeFinanceSummary } from '../services/financeEngine';
import { formatCurrency } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { PeriodFilterState } from '../types/erp';

const STAGE_META = [
  { id: 'fila', label: 'Na Fila', color: '#94A3B8' },
  { id: 'setup', label: 'Setup', color: '#6366F1' },
  { id: 'imprimindo', label: 'Imprimindo', color: '#F97316' },
  { id: 'pos_processo', label: 'Pós-Processo', color: '#F59E0B' },
  { id: 'embalagem', label: 'Embalagem', color: '#A855F7' },
];

export const DashboardPage: React.FC = () => {
  const { data, setActiveTab } = useErp();

  const now = new Date();
  const currentMonthFilter: PeriodFilterState = useMemo(
    () => ({
      mode: 'mensal',
      year: now.getFullYear(),
      month: now.getMonth() + 1,
      startDate: '',
      endDate: '',
    }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    []
  );

  const monthSummary = useMemo(
    () => computeFinanceSummary(data.faturamento, data.ordens, currentMonthFilter),
    [data.faturamento, data.ordens, currentMonthFilter]
  );

  const pendingPedidos = useMemo(
    () => data.listaPedidos.filter((p) => !p.status || p.status === 'pendente'),
    [data.listaPedidos]
  );

  const activeOps = useMemo(
    () => data.ordens.filter((op) => op.status !== 'concluido'),
    [data.ordens]
  );

  const completedOps = useMemo(
    () => data.ordens.filter((op) => op.status === 'concluido'),
    [data.ordens]
  );

  const lowStockFilaments = useMemo(
    () => data.estoque.filter((f) => f.pesoAtualG < 250),
    [data.estoque]
  );

  const stageCounts = useMemo(() => {
    return STAGE_META.map((stage) => ({
      ...stage,
      count: activeOps.filter((op) => op.status === stage.id).length,
    }));
  }, [activeOps]);

  const productionDonutData = useMemo(() => {
    const populated = stageCounts.filter((s) => s.count > 0);
    if (populated.length === 0) {
      return [{ label: 'Sem produções ativas', count: 1, color: '#E2E8F0', empty: true }];
    }
    return populated.map((s) => ({ ...s, empty: false }));
  }, [stageCounts]);

  const recentPedidos = useMemo(() => data.listaPedidos.slice(0, 5), [data.listaPedidos]);

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <LayoutGrid className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Dashboard
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Visão geral da operação da Maves Studio 3D hoje.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setActiveTab('calculadora')}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-2 whitespace-nowrap cursor-pointer"
          >
            <Calculator className="w-3.5 h-3.5" />
            <span>Nova Precificação</span>
          </button>
        </div>
      </header>

      {/* 4 KPIS PRINCIPAIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Faturamento do Mês"
          value={formatCurrency(monthSummary.receitaBruta)}
          subtext={`Lucro líquido: ${formatCurrency(monthSummary.lucroLiquido)}`}
          icon={DollarSign}
          tone="success"
        />
        <KpiCard
          label="Pedidos Pendentes"
          value={pendingPedidos.length}
          subtext={`${data.listaPedidos.length} solicitações no total`}
          icon={Package}
          tone={pendingPedidos.length > 0 ? 'brand' : 'default'}
        />
        <KpiCard
          label="OPs em Produção"
          value={activeOps.length}
          subtext={`${completedOps.length} concluídas no histórico`}
          icon={FolderKanban}
          tone="default"
        />
        <KpiCard
          label="Estoque Baixo (<250g)"
          value={lowStockFilaments.length}
          subtext={`${data.estoque.length} filamentos cadastrados`}
          icon={AlertTriangle}
          tone={lowStockFilaments.length > 0 ? 'danger' : 'default'}
        />
      </div>

      {/* GRID PRINCIPAL: LINHA DE PRODUÇÃO + ESTOQUE DE FILAMENTOS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        {/* LINHA DE PRODUÇÃO */}
        <section className="lg:col-span-6 surface-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Linha de Produção
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Ordens ativas por etapa do chão de fábrica
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('kanban')}
              className="text-xs font-medium text-[var(--brand-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Ver Kanban</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
            <div className="sm:col-span-5 h-44 relative">
              <ResponsiveContainer width="100%" height="100%">
                <PieChart>
                  <Pie
                    data={productionDonutData}
                    dataKey="count"
                    nameKey="label"
                    innerRadius={48}
                    outerRadius={68}
                    strokeWidth={0}
                  >
                    {productionDonutData.map((entry, idx) => (
                      <Cell key={idx} fill={entry.color} />
                    ))}
                  </Pie>
                  {activeOps.length > 0 && (
                    <Tooltip
                      formatter={(val: unknown) => [`${val} OP(s)`, 'Quantidade']}
                      contentStyle={{
                        borderRadius: 10,
                        fontSize: 12,
                        border: '1px solid var(--border-subtle)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    />
                  )}
                </PieChart>
              </ResponsiveContainer>
              <div className="absolute inset-0 flex flex-col items-center justify-center pointer-events-none">
                <span className="text-2xl font-bold text-slate-900 dark:text-slate-50 tabular-nums">
                  {activeOps.length}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400">
                  no fluxo
                </span>
              </div>
            </div>

            <div className="sm:col-span-7 space-y-2.5">
              {stageCounts.map((s) => {
                const pct =
                  activeOps.length > 0 ? Math.round((s.count / activeOps.length) * 100) : 0;
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between text-xs text-slate-700 dark:text-slate-300"
                  >
                    <span className="flex items-center gap-2">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: s.color }}
                      />
                      <span>{s.label}</span>
                    </span>
                    <span className="tabular-nums text-slate-500 dark:text-slate-400 flex items-center gap-3">
                      <span>{pct}%</span>
                      <strong className="text-slate-900 dark:text-slate-100 w-5 text-right">
                        {s.count}
                      </strong>
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>Concluídas: {completedOps.length}</span>
            <span>Orçamentos abertos: {data.orcamentos.filter((o) => o.status === 'aberto').length}</span>
          </div>
        </section>

        {/* ESTOQUE DE FILAMENTOS & ALERTAS */}
        <section className="lg:col-span-6 surface-card rounded-2xl p-5 flex flex-col justify-between gap-4">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Estoque de Filamentos
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Carretéis em nível crítico ou próximos do fim
              </p>
            </div>
            <button
              type="button"
              onClick={() => setActiveTab('estoque')}
              className="text-xs font-medium text-[var(--brand-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
            >
              <span>Ver estoque</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {data.estoque.length === 0 ? (
            <div className="py-10 text-center space-y-2">
              <Layers className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Nenhum filamento cadastrado ainda.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {(lowStockFilaments.length > 0
                ? lowStockFilaments
                : [...data.estoque].sort((a, b) => a.pesoAtualG - b.pesoAtualG)
              )
                .slice(0, 5)
                .map((fil) => {
                  const pct = Math.min(
                    100,
                    Math.max(0, Math.round((fil.pesoAtualG / Math.max(1, fil.pesoTotalG)) * 100))
                  );
                  const critical = fil.pesoAtualG < 250;
                  return (
                    <div key={fil.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="flex items-center gap-2 font-medium text-slate-800 dark:text-slate-200 truncate">
                          <span
                            className="w-3 h-3 rounded-full border border-slate-300 dark:border-slate-600 shrink-0"
                            style={{ backgroundColor: fil.corHex }}
                          />
                          <span className="truncate">
                            {fil.material} {fil.cor}
                          </span>
                          {critical && (
                            <span className="text-[11px] font-medium text-rose-600 dark:text-rose-400">
                              · Estoque baixo
                            </span>
                          )}
                        </span>
                        <span
                          className={`tabular-nums font-medium shrink-0 ${
                            critical
                              ? 'text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
                          }`}
                        >
                          {fil.pesoAtualG}g / {fil.pesoTotalG}g
                        </span>
                      </div>
                      <div className="h-1.5 w-full rounded-full bg-slate-100 dark:bg-slate-800 overflow-hidden">
                        <div
                          className={`h-full rounded-full ${
                            critical ? 'bg-rose-500' : 'bg-[var(--brand-primary)]'
                          }`}
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                })}
            </div>
          )}

          <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs text-slate-500 dark:text-slate-400 tabular-nums">
            <span>
              Total em estoque:{' '}
              {(data.estoque.reduce((acc, f) => acc + (f.pesoAtualG || 0), 0) / 1000).toFixed(2)} kg
            </span>
            <span>{data.catalogoProdutos.length} modelos salvos</span>
          </div>
        </section>
      </div>

      {/* PEDIDOS RECENTES NO INBOX */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Solicitações Recentes (Inbox)
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Últimos pedidos aguardando triagem ou precificação
            </p>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab('pedidos')}
            className="text-xs font-medium text-[var(--brand-primary)] hover:underline inline-flex items-center gap-1 cursor-pointer"
          >
            <span>Ver todos</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>

        {recentPedidos.length === 0 ? (
          <div className="py-10 text-center space-y-2">
            <Clock className="w-8 h-8 text-slate-300 dark:text-slate-600 mx-auto" />
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Nenhum pedido registrado no inbox ainda.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-slate-500 dark:text-slate-400">
                  <th className="py-2.5 pr-4 font-medium">Produto</th>
                  <th className="py-2.5 px-3 font-medium">Cliente</th>
                  <th className="py-2.5 px-3 font-medium text-right">Qtd</th>
                  <th className="py-2.5 px-3 font-medium">Data</th>
                  <th className="py-2.5 pl-3 font-medium text-right">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {recentPedidos.map((p) => {
                  const statusText =
                    p.status === 'orcado'
                      ? 'Orçado'
                      : p.status === 'em_estudo'
                      ? 'Em Estudo'
                      : 'Pendente';
                  const statusTone =
                    p.status === 'orcado'
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : p.status === 'em_estudo'
                      ? 'text-sky-600 dark:text-sky-400'
                      : 'text-amber-600 dark:text-amber-400';

                  return (
                    <tr
                      key={p.id}
                      className="hover:bg-slate-50 dark:hover:bg-slate-800/40 transition-colors"
                    >
                      <td className="py-3 pr-4 font-medium text-slate-900 dark:text-slate-100">
                        {p.produto}
                      </td>
                      <td className="py-3 px-3 text-slate-600 dark:text-slate-300">{p.cliente}</td>
                      <td className="py-3 px-3 text-right tabular-nums text-slate-700 dark:text-slate-200">
                        {p.qtd || 1} un
                      </td>
                      <td className="py-3 px-3 tabular-nums text-slate-500 dark:text-slate-400">
                        {p.data}
                      </td>
                      <td className={`py-3 pl-3 text-right font-medium ${statusTone}`}>
                        {statusText}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* ATALHO ANÁLISES */}
      <div className="surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] flex items-center justify-center shrink-0">
            <TrendingUp className="w-4 h-4" />
          </div>
          <div>
            <div className="text-xs font-semibold text-slate-900 dark:text-slate-100">
              Margem líquida no mês atual: {monthSummary.margemPct.toFixed(1)}%
            </div>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Acompanhe receita vs lucro, desperdício e consumo de filamentos em Análises.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setActiveTab('analises')}
          className="px-3.5 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
        >
          <span>Abrir Análises</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};
