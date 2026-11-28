import React, { useMemo, useState } from 'react';
import {
  BarChart3,
  CheckCircle2,
  Clock,
  DollarSign,
  Layers,
  Share2,
  Trash2,
  TrendingUp,
} from 'lucide-react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { KpiCard } from '../components/KpiCard';
import { PeriodFilter } from '../components/PeriodFilter';
import {
  computeChannelDistribution,
  computeFinanceSummary,
  computeMonthlySeries,
  computeTimeMetrics,
  computeTopFilaments,
  computeWasteMetrics,
} from '../services/financeEngine';
import { formatCurrency, formatHoursToHM } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { PeriodFilterState } from '../types/erp';

export const AnalisesPage: React.FC = () => {
  const { data, brandColor } = useErp();

  const now = new Date();
  const [period, setPeriod] = useState<PeriodFilterState>({
    mode: 'total',
    year: now.getFullYear(),
    month: now.getMonth() + 1,
    startDate: '',
    endDate: '',
  });

  const summary = useMemo(
    () => computeFinanceSummary(data.faturamento, data.ordens, period),
    [data.faturamento, data.ordens, period]
  );

  const waste = useMemo(
    () => computeWasteMetrics(data.historicoFalhas, period),
    [data.historicoFalhas, period]
  );

  const monthlySeries = useMemo(
    () => computeMonthlySeries(data.faturamento, period),
    [data.faturamento, period]
  );

  const topFilaments = useMemo(
    () => computeTopFilaments(data.ordens, period),
    [data.ordens, period]
  );

  const channelDist = useMemo(
    () => computeChannelDistribution(data.faturamento, period),
    [data.faturamento, period]
  );

  const timeMetrics = useMemo(
    () => computeTimeMetrics(data.ordens, data.historicoFalhas, period),
    [data.ordens, data.historicoFalhas, period]
  );

  return (
    <div className="space-y-6">
      <header>
        <div className="flex items-center gap-2.5">
          <BarChart3 className="w-5 h-5 text-[var(--brand-primary)]" />
          <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
            Análises
          </h1>
        </div>
        <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
          Visão detalhada de desempenho, desperdício de material, consumo de filamentos e horas de máquina.
        </p>
      </header>

      <PeriodFilter
        value={period}
        onChange={setPeriod}
        rightMeta={`${summary.pedidosCount} pedidos · ${summary.filteredFaturamento.length} transações`}
      />

      {/* 4 KPIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Receita Total"
          value={formatCurrency(summary.receitaBruta)}
          subtext={`de ${summary.filteredFaturamento.length} recebimento(s)`}
          icon={DollarSign}
        />
        <KpiCard
          label="Lucro Total"
          value={formatCurrency(summary.lucroLiquido)}
          subtext={`Margem líquida: ${summary.margemPct.toFixed(1)}%`}
          icon={TrendingUp}
          tone="success"
        />
        <KpiCard
          label="ROI sobre Custo"
          value={`${summary.roiPct.toFixed(1)}%`}
          subtext="Retorno sobre custo industrial"
          icon={TrendingUp}
          tone="brand"
        />
        <KpiCard
          label="Pedidos Concluídos"
          value={summary.pedidosCount}
          subtext={`Ticket médio: ${formatCurrency(summary.ticketMedio)}`}
          icon={CheckCircle2}
        />
      </div>

      {/* CARD DESPERDÍCIO */}
      <section className="surface-card rounded-2xl p-5 space-y-3">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <Trash2 className="w-4 h-4 text-[var(--brand-primary)] shrink-0" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Desperdício
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Matéria-prima e horas perdidas em falhas registradas no período
              </p>
            </div>
          </div>
          <span className="text-lg font-bold text-[var(--brand-primary)] tabular-nums">
            {formatCurrency(waste.totalCusto)}
          </span>
        </div>

        {waste.count === 0 ? (
          <div className="py-5 text-center text-xs text-slate-500 dark:text-slate-400">
            Nenhuma perda registrada neste período.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Filamento Perdido
              </span>
              <span className="text-base font-bold text-rose-600 dark:text-rose-400 tabular-nums">
                {waste.totalGramas.toFixed(0)} g
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Horas Perdidas
              </span>
              <span className="text-base font-bold text-amber-600 dark:text-amber-400 tabular-nums">
                {formatHoursToHM(waste.totalHoras)}
              </span>
            </div>
            <div className="p-3.5 rounded-xl bg-slate-50 dark:bg-slate-900/50">
              <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                Ocorrências de Falha
              </span>
              <span className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                {waste.count} registro(s)
              </span>
            </div>
          </div>
        )}
      </section>

      {/* GRID 2x2 GRÁFICOS RECHARTS */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        {/* 1. RECEITA VS LUCRO */}
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Receita vs Lucro
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Evolução mensal financeira
            </p>
          </div>
          {monthlySeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Nenhum dado disponível
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={monthlySeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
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
                  <Legend wrapperStyle={{ fontSize: 11 }} />
                  <Line
                    type="monotone"
                    dataKey="receita"
                    name="Receita"
                    stroke={brandColor}
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                  <Line
                    type="monotone"
                    dataKey="lucro"
                    name="Lucro"
                    stroke="#10B981"
                    strokeWidth={2.5}
                    dot={{ r: 3 }}
                  />
                </LineChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 2. VOLUME DE PEDIDOS */}
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Volume de Pedidos
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">Quantidade por mês</p>
          </div>
          {monthlySeries.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Nenhum dado disponível
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={monthlySeries} margin={{ top: 8, right: 16, left: 0, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis dataKey="label" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <Tooltip
                    formatter={(val: unknown) => [`${val} pedido(s)`, 'Volume']}
                    contentStyle={{
                      borderRadius: 10,
                      fontSize: 12,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                  <Bar dataKey="pedidos" name="Pedidos" fill={brandColor} radius={[6, 6, 0, 0]} maxBarSize={44} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 3. TOP 5 FILAMENTOS MAIS USADOS */}
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Layers className="w-4 h-4 text-[var(--brand-primary)]" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Consumo de Filamento
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Top 5 filamentos mais usados (gramas)
              </p>
            </div>
          </div>
          {topFilaments.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Nenhum dado de consumo
            </div>
          ) : (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart
                  data={topFilaments}
                  layout="vertical"
                  margin={{ top: 4, right: 20, left: 10, bottom: 4 }}
                >
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border-subtle)" />
                  <XAxis type="number" tick={{ fontSize: 11, fill: 'var(--text-muted)' }} />
                  <YAxis
                    type="category"
                    dataKey="nome"
                    width={110}
                    tick={{ fontSize: 11, fill: 'var(--text-muted)' }}
                  />
                  <Tooltip
                    formatter={(val: unknown) => [`${val} g`, 'Consumo']}
                    contentStyle={{
                      borderRadius: 10,
                      fontSize: 12,
                      border: '1px solid var(--border-subtle)',
                      backgroundColor: 'var(--bg-surface)',
                    }}
                  />
                  <Bar dataKey="gramas" radius={[0, 6, 6, 0]} maxBarSize={26}>
                    {topFilaments.map((f, idx) => (
                      <Cell
                        key={idx}
                        fill={f.corHex === '#FFFFFF' || f.corHex === '#F8FAFC' ? '#94A3B8' : f.corHex}
                      />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          )}
        </section>

        {/* 4. DISTRIBUIÇÃO POR CANAL DE VENDA */}
        <section className="surface-card rounded-2xl p-5 space-y-4">
          <div className="flex items-center gap-2">
            <Share2 className="w-4 h-4 text-[var(--brand-primary)]" />
            <div>
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                Distribuição por Canal de Venda
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Participação na receita bruta
              </p>
            </div>
          </div>
          {channelDist.length === 0 ? (
            <div className="h-64 flex items-center justify-center text-xs text-slate-400">
              Nenhum dado por canal
            </div>
          ) : (
            <div className="h-64 grid grid-cols-1 sm:grid-cols-12 items-center gap-4">
              <div className="sm:col-span-6 h-56">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={channelDist}
                      dataKey="valor"
                      nameKey="label"
                      innerRadius={44}
                      outerRadius={76}
                      paddingAngle={2}
                    >
                      {channelDist.map((entry, idx) => (
                        <Cell key={idx} fill={entry.cor} />
                      ))}
                    </Pie>
                    <Tooltip
                      formatter={(val: unknown) => formatCurrency(Number(val) || 0)}
                      contentStyle={{
                        borderRadius: 10,
                        fontSize: 12,
                        border: '1px solid var(--border-subtle)',
                        backgroundColor: 'var(--bg-surface)',
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="sm:col-span-6 space-y-2.5 text-xs">
                {channelDist.map((c) => (
                  <div key={c.canal} className="flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 truncate">
                      <span
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: c.cor }}
                      />
                      <span className="text-slate-700 dark:text-slate-200 truncate">
                        {c.label}
                      </span>
                    </span>
                    <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums shrink-0">
                      {formatCurrency(c.valor)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </section>
      </div>

      {/* ANÁLISE DE TEMPO */}
      <section className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center gap-2">
          <Clock className="w-4 h-4 text-[var(--brand-primary)]" />
          <div>
            <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
              Análise de Tempo
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Tempo de máquina das ordens concluídas e horas perdidas em falhas
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-center space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Tempo de Impressão (Concluídas)
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {formatHoursToHM(timeMetrics.totalPrintHours)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-center space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Horas Perdidas em Falhas
            </span>
            <span className="text-lg font-bold text-rose-600 dark:text-rose-400 tabular-nums">
              {formatHoursToHM(timeMetrics.lostHours)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-center space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Média por Ordem Concluída
            </span>
            <span className="text-lg font-bold text-slate-900 dark:text-slate-50 tabular-nums">
              {formatHoursToHM(timeMetrics.avgHoursPerOrder)}
            </span>
          </div>

          <div className="p-4 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-center space-y-1">
            <span className="text-xs text-slate-500 dark:text-slate-400 block">
              Aproveitamento de Máquina
            </span>
            <span className="text-lg font-bold text-emerald-600 dark:text-emerald-400 tabular-nums">
              {timeMetrics.efficiencyPct.toFixed(1)}%
            </span>
          </div>
        </div>
      </section>
    </div>
  );
};
