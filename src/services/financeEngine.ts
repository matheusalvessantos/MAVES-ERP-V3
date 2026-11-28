import {
  FaturamentoItem,
  HistoricoFalha,
  OrdemProducao,
  PeriodFilterState,
} from '../types/erp';
import { calculateChannelFee, getChannelSpec } from './pricingEngine';

const MONTH_NAMES_PT = [
  'Janeiro',
  'Fevereiro',
  'Março',
  'Abril',
  'Maio',
  'Junho',
  'Julho',
  'Agosto',
  'Setembro',
  'Outubro',
  'Novembro',
  'Dezembro',
];

const MONTH_SHORT_PT = [
  'Jan',
  'Fev',
  'Mar',
  'Abr',
  'Mai',
  'Jun',
  'Jul',
  'Ago',
  'Set',
  'Out',
  'Nov',
  'Dez',
];

export function formatMonthLabel(yearMonth: string): string {
  if (!yearMonth || yearMonth === 'todos') return 'Todo o Período';
  const parts = yearMonth.split('-');
  if (parts.length < 2) return yearMonth;
  const year = parts[0];
  const monthIdx = parseInt(parts[1], 10) - 1;
  return `${MONTH_NAMES_PT[monthIdx] || parts[1]} de ${year}`;
}

export function formatMonthShort(yearMonth: string): string {
  const parts = yearMonth.split('-');
  if (parts.length < 2) return yearMonth;
  const year = parts[0].slice(2);
  const monthIdx = parseInt(parts[1], 10) - 1;
  return `${MONTH_SHORT_PT[monthIdx] || parts[1]}/${year}`;
}

/**
 * Converte datas nos formatos DD/MM/YYYY, YYYY-MM-DD ou YYYY-MM para Date local.
 */
export function parseFlexibleDate(dateStr?: string, mesStr?: string): Date | null {
  if (dateStr) {
    const trimmed = dateStr.trim();
    // DD/MM/YYYY
    const brMatch = trimmed.match(/^(\d{2})\/(\d{2})\/(\d{4})/);
    if (brMatch) {
      return new Date(Number(brMatch[3]), Number(brMatch[2]) - 1, Number(brMatch[1]));
    }
    // YYYY-MM-DD
    const isoMatch = trimmed.match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      return new Date(Number(isoMatch[1]), Number(isoMatch[2]) - 1, Number(isoMatch[3]));
    }
  }
  if (mesStr) {
    const mMatch = mesStr.trim().match(/^(\d{4})-(\d{2})/);
    if (mMatch) {
      return new Date(Number(mMatch[1]), Number(mMatch[2]) - 1, 15);
    }
  }
  return null;
}

export function extractYearMonth(dateStr?: string, mesStr?: string): string {
  if (mesStr && /^\d{4}-\d{2}$/.test(mesStr)) return mesStr;
  const parsed = parseFlexibleDate(dateStr, mesStr);
  if (!parsed) return '2026-09';
  return `${parsed.getFullYear()}-${String(parsed.getMonth() + 1).padStart(2, '0')}`;
}

export function matchesPeriod(
  filter: PeriodFilterState,
  dateStr?: string,
  mesStr?: string
): boolean {
  if (filter.mode === 'total') return true;

  const ym = extractYearMonth(dateStr, mesStr);
  const [yStr, mStr] = ym.split('-');
  const y = Number(yStr);
  const m = Number(mStr);

  if (filter.mode === 'anual') {
    return y === filter.year;
  }

  if (filter.mode === 'mensal') {
    return y === filter.year && m === filter.month;
  }

  // Personalizado
  const d = parseFlexibleDate(dateStr, mesStr);
  if (!d) return false;
  if (filter.startDate) {
    const start = parseFlexibleDate(filter.startDate);
    if (start && d < start) return false;
  }
  if (filter.endDate) {
    const end = parseFlexibleDate(filter.endDate);
    if (end) {
      end.setHours(23, 59, 59, 999);
      if (d > end) return false;
    }
  }
  return true;
}

export function getPeriodTitle(filter: PeriodFilterState): string {
  if (filter.mode === 'total') return 'Todo o Período (Acumulado)';
  if (filter.mode === 'anual') return `Ano de ${filter.year}`;
  if (filter.mode === 'mensal') {
    return `${MONTH_NAMES_PT[filter.month - 1] || filter.month} de ${filter.year}`;
  }
  const s = filter.startDate ? filter.startDate.split('-').reverse().join('/') : 'Início';
  const e = filter.endDate ? filter.endDate.split('-').reverse().join('/') : 'Hoje';
  return `${s} até ${e}`;
}

export interface FinanceSummary {
  receitaBruta: number;
  taxas: number;
  receitaLiquida: number;
  custos: number;
  lucroLiquido: number;
  margemPct: number;
  roiPct: number;
  impactoCpvPct: number;
  impactoTaxasPct: number;
  pedidosCount: number;
  ticketMedio: number;
  filteredFaturamento: FaturamentoItem[];
  filteredOrdensConcluidas: OrdemProducao[];
}

export function normalizeCompletedOrderFinancials(op: OrdemProducao): {
  valorBruto: number;
  taxas: number;
  custos: number;
  lucro: number;
} {
  const valorBruto = Number(op.valorTotal) || 0;
  let taxas = typeof op.taxas === 'number' ? op.taxas : calculateChannelFee(op.canal || 'pix', valorBruto);
  if (taxas === 0 && op.canal && op.canal !== 'pix') {
    taxas = calculateChannelFee(op.canal, valorBruto);
  }
  const custos =
    typeof op.custoReal === 'number'
      ? op.custoReal
      : typeof op.custoTotal === 'number' && op.custoTotal > 0
      ? op.custoTotal
      : valorBruto * 0.35;
  const lucro =
    typeof op.lucroReal === 'number' ? op.lucroReal : valorBruto - taxas - custos;

  return { valorBruto, taxas, custos, lucro };
}

export function computeFinanceSummary(
  faturamento: FaturamentoItem[],
  ordens: OrdemProducao[],
  filter: PeriodFilterState
): FinanceSummary {
  const filteredFaturamento = faturamento.filter((item) =>
    matchesPeriod(filter, item.data, item.mes)
  );
  const filteredOrdensConcluidas = ordens.filter(
    (op) =>
      op.status === 'concluido' &&
      matchesPeriod(filter, op.dataConclusao || op.data, op.mesConclusao)
  );

  const receitaBruta = filteredFaturamento.reduce((acc, i) => acc + (Number(i.valorBruto) || 0), 0);
  const taxas = filteredFaturamento.reduce((acc, i) => acc + (Number(i.taxas) || 0), 0);
  const custos = filteredFaturamento.reduce((acc, i) => acc + (Number(i.custos) || 0), 0);
  const receitaLiquida = receitaBruta - taxas;
  const lucroLiquido = receitaLiquida - custos;
  const margemPct = receitaBruta > 0 ? (lucroLiquido / receitaBruta) * 100 : 0;
  const roiPct = custos > 0 ? (lucroLiquido / custos) * 100 : 0;
  const impactoCpvPct = receitaBruta > 0 ? (custos / receitaBruta) * 100 : 0;
  const impactoTaxasPct = receitaBruta > 0 ? (taxas / receitaBruta) * 100 : 0;
  const pedidosCount = filteredFaturamento.reduce((acc, i) => acc + (i.pedidosCount || 1), 0);
  const ticketMedio = pedidosCount > 0 ? receitaBruta / pedidosCount : 0;

  return {
    receitaBruta,
    taxas,
    receitaLiquida,
    custos,
    lucroLiquido,
    margemPct,
    roiPct,
    impactoCpvPct,
    impactoTaxasPct,
    pedidosCount,
    ticketMedio,
    filteredFaturamento,
    filteredOrdensConcluidas,
  };
}

export interface MonthlyChartPoint {
  mes: string;
  label: string;
  receita: number;
  lucro: number;
  custos: number;
  taxas: number;
  pedidos: number;
}

export function computeMonthlySeries(
  faturamento: FaturamentoItem[],
  filter: PeriodFilterState
): MonthlyChartPoint[] {
  const filtered = faturamento.filter((item) => matchesPeriod(filter, item.data, item.mes));
  const map = new Map<string, MonthlyChartPoint>();

  for (const item of filtered) {
    const ym = extractYearMonth(item.data, item.mes);
    const existing = map.get(ym) || {
      mes: ym,
      label: formatMonthShort(ym),
      receita: 0,
      lucro: 0,
      custos: 0,
      taxas: 0,
      pedidos: 0,
    };
    const bruto = Number(item.valorBruto) || 0;
    const tax = Number(item.taxas) || 0;
    const cus = Number(item.custos) || 0;
    existing.receita += bruto;
    existing.taxas += tax;
    existing.custos += cus;
    existing.lucro += bruto - tax - cus;
    existing.pedidos += item.pedidosCount || 1;
    map.set(ym, existing);
  }

  return Array.from(map.values())
    .sort((a, b) => a.mes.localeCompare(b.mes))
    .map((p) => ({
      ...p,
      receita: Number(p.receita.toFixed(2)),
      lucro: Number(p.lucro.toFixed(2)),
      custos: Number(p.custos.toFixed(2)),
      taxas: Number(p.taxas.toFixed(2)),
    }));
}

export interface FilamentUsagePoint {
  nome: string;
  gramas: number;
  corHex: string;
}

export function computeTopFilaments(
  ordens: OrdemProducao[],
  filter: PeriodFilterState
): FilamentUsagePoint[] {
  const filtered = ordens.filter(
    (op) =>
      op.status === 'concluido' &&
      matchesPeriod(filter, op.dataConclusao || op.data, op.mesConclusao)
  );

  const usageMap = new Map<string, FilamentUsagePoint>();

  for (const op of filtered) {
    if (op.filamentosUsados && op.filamentosUsados.length > 0) {
      for (const f of op.filamentosUsados) {
        const key = f.nome || 'Filamento 3D';
        const cur = usageMap.get(key) || {
          nome: key,
          gramas: 0,
          corHex: f.corHex || '#F97316',
        };
        cur.gramas += Number(f.massaG) || 0;
        usageMap.set(key, cur);
      }
    } else if (op.massaG > 0) {
      const key = 'Filamento Geral';
      const cur = usageMap.get(key) || { nome: key, gramas: 0, corHex: '#64748B' };
      cur.gramas += Number(op.massaG) || 0;
      usageMap.set(key, cur);
    }
  }

  return Array.from(usageMap.values())
    .sort((a, b) => b.gramas - a.gramas)
    .slice(0, 5)
    .map((item) => ({ ...item, gramas: Math.round(item.gramas) }));
}

export interface ChannelDistributionPoint {
  canal: string;
  label: string;
  valor: number;
  quantidade: number;
  cor: string;
}

const CHANNEL_COLORS: Record<string, string> = {
  pix: '#10B981',
  shopee: '#F97316',
  ml_classico: '#EAB308',
  ml_premium: '#F59E0B',
  cartao: '#3B82F6',
};

export function computeChannelDistribution(
  faturamento: FaturamentoItem[],
  filter: PeriodFilterState
): ChannelDistributionPoint[] {
  const filtered = faturamento.filter((item) => matchesPeriod(filter, item.data, item.mes));
  const map = new Map<string, ChannelDistributionPoint>();

  for (const item of filtered) {
    const canal = item.canal || 'pix';
    const spec = getChannelSpec(canal);
    const cur = map.get(canal) || {
      canal,
      label: spec.nomeCurto,
      valor: 0,
      quantidade: 0,
      cor: CHANNEL_COLORS[canal] || '#64748B',
    };
    cur.valor += Number(item.valorBruto) || 0;
    cur.quantidade += item.pedidosCount || 1;
    map.set(canal, cur);
  }

  return Array.from(map.values())
    .sort((a, b) => b.valor - a.valor)
    .map((c) => ({ ...c, valor: Number(c.valor.toFixed(2)) }));
}

export interface WasteMetrics {
  totalGramas: number;
  totalHoras: number;
  totalCusto: number;
  count: number;
  items: HistoricoFalha[];
}

export function computeWasteMetrics(
  historicoFalhas: HistoricoFalha[],
  filter: PeriodFilterState
): WasteMetrics {
  const items = historicoFalhas.filter((f) => matchesPeriod(filter, f.data));
  return {
    totalGramas: items.reduce((acc, f) => acc + (Number(f.gramas) || 0), 0),
    totalHoras: items.reduce((acc, f) => acc + (Number(f.horas) || 0), 0),
    totalCusto: items.reduce((acc, f) => acc + (Number(f.custo) || 0), 0),
    count: items.length,
    items,
  };
}

export interface TimeMetrics {
  totalPrintHours: number;
  lostHours: number;
  avgHoursPerOrder: number;
  completedOrders: number;
  efficiencyPct: number;
}

export function computeTimeMetrics(
  ordens: OrdemProducao[],
  historicoFalhas: HistoricoFalha[],
  filter: PeriodFilterState
): TimeMetrics {
  const completed = ordens.filter(
    (op) =>
      op.status === 'concluido' &&
      matchesPeriod(filter, op.dataConclusao || op.data, op.mesConclusao)
  );
  const failures = historicoFalhas.filter((f) => matchesPeriod(filter, f.data));

  const totalPrintHours = completed.reduce((acc, op) => acc + (Number(op.tempoH) || 0), 0);
  const lostHours = failures.reduce((acc, f) => acc + (Number(f.horas) || 0), 0);
  const totalMachineHours = totalPrintHours + lostHours;
  const efficiencyPct = totalMachineHours > 0 ? (totalPrintHours / totalMachineHours) * 100 : 100;

  return {
    totalPrintHours,
    lostHours,
    avgHoursPerOrder: completed.length > 0 ? totalPrintHours / completed.length : 0,
    completedOrders: completed.length,
    efficiencyPct,
  };
}
