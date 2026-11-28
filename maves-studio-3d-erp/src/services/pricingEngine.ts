import {
  CanalVenda,
  ComboItem,
  FilamentoEstoque,
  ImpressoraConfig,
  Orcamento,
} from '../types/erp';

export interface PrinterSpec {
  id: string;
  nome: string;
  potenciaW: number;
  valorMaquina: number;
  vidaUtilH: number;
  depreciacaoHora: number;
  observacao?: string;
}

export const PRINTERS: Record<'k1c' | 'hi' | 'kobra_x', PrinterSpec> = {
  k1c: {
    id: 'k1c',
    nome: 'Creality K1C',
    potenciaW: 180,
    valorMaquina: 4500,
    vidaUtilH: 3600,
    depreciacaoHora: 1.25,
    observacao: 'CoreXY fechada alta velocidade',
  },
  hi: {
    id: 'hi',
    nome: 'Creality HI',
    potenciaW: 130,
    valorMaquina: 2550,
    vidaUtilH: 3000,
    depreciacaoHora: 0.85,
    observacao: 'Multicolor CFS / baixo consumo',
  },
  kobra_x: {
    id: 'kobra_x',
    nome: 'Anycubic Kobra X',
    potenciaW: 150,
    valorMaquina: 3300,
    vidaUtilH: 3000,
    depreciacaoHora: 1.1,
    observacao: 'FDM alta precisão',
  },
};

export const PRINTER_LIST: PrinterSpec[] = Object.values(PRINTERS);
export const DEFAULT_IMPRESSORAS: ImpressoraConfig[] = PRINTER_LIST.map((p) => ({ ...p }));

export interface SalesChannelSpec {
  id: CanalVenda;
  nome: string;
  nomeCurto: string;
  taxaPct: number;
  taxaFixa: number;
}

export const SALES_CHANNELS: Record<CanalVenda, SalesChannelSpec> = {
  pix: {
    id: 'pix',
    nome: 'Venda Direta / Pix (0%)',
    nomeCurto: 'Pix',
    taxaPct: 0,
    taxaFixa: 0,
  },
  shopee: {
    id: 'shopee',
    nome: 'Shopee (14% + R$ 4,00)',
    nomeCurto: 'Shopee',
    taxaPct: 0.14,
    taxaFixa: 4.0,
  },
  ml_classico: {
    id: 'ml_classico',
    nome: 'Mercado Livre Clássico (12% + R$ 6,00)',
    nomeCurto: 'ML Clássico',
    taxaPct: 0.12,
    taxaFixa: 6.0,
  },
  ml_premium: {
    id: 'ml_premium',
    nome: 'Mercado Livre Premium (17% + R$ 6,00)',
    nomeCurto: 'ML Premium',
    taxaPct: 0.17,
    taxaFixa: 6.0,
  },
  cartao: {
    id: 'cartao',
    nome: 'Cartão de Crédito (3,5%)',
    nomeCurto: 'Cartão',
    taxaPct: 0.035,
    taxaFixa: 0,
  },
};

export const SALES_CHANNEL_LIST: SalesChannelSpec[] = Object.values(SALES_CHANNELS);

export const PAINTING_PRESETS = [
  { value: '0', label: 'Sem Pintura (R$ 0,00)', cost: 0 },
  { value: '1.50', label: 'Pintura Leve / Caneta Acrílica (R$ 1,50)', cost: 1.5 },
  { value: '3.50', label: 'Pintura Média / 2-3 Cores (R$ 3,50)', cost: 3.5 },
  { value: '7.00', label: 'Pintura Completa + Verniz (R$ 7,00)', cost: 7.0 },
  { value: 'custom', label: 'Valor Manual Personalizado', cost: 0 },
];

export const SAFETY_FACTOR = 1.07;

export function getPrinterSpec(
  idOrName: string,
  customPrinters?: ImpressoraConfig[]
): PrinterSpec {
  const query = (idOrName || '').trim().toLowerCase();
  const pool =
    customPrinters && customPrinters.length > 0 ? customPrinters : DEFAULT_IMPRESSORAS;

  const exact = pool.find(
    (p) => p.id.toLowerCase() === query || p.nome.toLowerCase() === query
  );
  if (exact) {
    return {
      id: exact.id,
      nome: exact.nome,
      potenciaW: Number(exact.potenciaW) || 150,
      valorMaquina: Number(exact.valorMaquina) || 0,
      vidaUtilH: Number(exact.vidaUtilH) || 5000,
      depreciacaoHora:
        typeof exact.depreciacaoHora === 'number' && exact.depreciacaoHora >= 0
          ? exact.depreciacaoHora
          : exact.vidaUtilH > 0
          ? exact.valorMaquina / exact.vidaUtilH
          : 0,
      observacao: exact.observacao,
    };
  }

  const partial = pool.find((p) => query && p.nome.toLowerCase().includes(query));
  if (partial) {
    return {
      id: partial.id,
      nome: partial.nome,
      potenciaW: Number(partial.potenciaW) || 150,
      valorMaquina: Number(partial.valorMaquina) || 0,
      vidaUtilH: Number(partial.vidaUtilH) || 5000,
      depreciacaoHora:
        typeof partial.depreciacaoHora === 'number' && partial.depreciacaoHora >= 0
          ? partial.depreciacaoHora
          : partial.vidaUtilH > 0
          ? partial.valorMaquina / partial.vidaUtilH
          : 0,
      observacao: partial.observacao,
    };
  }

  if (query.includes('k1c')) return PRINTERS.k1c;
  if (query.includes('kobra')) return PRINTERS.kobra_x;
  if (query.includes('hi')) return PRINTERS.hi;
  return pool[0]
    ? {
        id: pool[0].id,
        nome: pool[0].nome,
        potenciaW: Number(pool[0].potenciaW) || 150,
        valorMaquina: Number(pool[0].valorMaquina) || 0,
        vidaUtilH: Number(pool[0].vidaUtilH) || 5000,
        depreciacaoHora: Number(pool[0].depreciacaoHora) || 0,
        observacao: pool[0].observacao,
      }
    : PRINTERS.k1c;
}

export function getChannelSpec(canal: string): SalesChannelSpec {
  return SALES_CHANNELS[(canal as CanalVenda) || 'pix'] || SALES_CHANNELS.pix;
}

export function calculateChannelFee(canal: string, valorTotal: number): number {
  const spec = getChannelSpec(canal);
  if (valorTotal <= 0) return 0;
  return valorTotal * spec.taxaPct + spec.taxaFixa;
}

export interface PricingInput {
  qtd: number;
  horas: number;
  minutos: number;
  impressora: string;
  perda: number;
  tarifa: number;
  acabamentoMin: number;
  valorHora: number;
  taxaPinturaUnit: number;
  canal: string;
  margem: number;
  filamentos: { filamentoId: string; massaG: number }[];
  materiais: { qtd: number; custoUnitario: number }[];
  estoque: FilamentoEstoque[];
  impressoras?: ImpressoraConfig[];
}

export interface PricingResult {
  qtd: number;
  massaUnit: number;
  massaTotal: number;
  tempoUnitH: number;
  tempoTotalH: number;
  cMaterialTotal: number;
  cMatDiretosTotal: number;
  cMatDiretosUnit: number;
  cEnergiaTotal: number;
  cDeprecTotal: number;
  cMOTotal: number;
  cBaseSemSeguranca: number;
  cBaseTotal: number;
  cBaseUnit: number;
  comissaoTotal: number;
  precoSugeridoTotal: number;
  precoSugeridoUnit: number;
  lucroTotal: number;
  lucroUnit: number;
  canal: string;
  margemDesejada: number;
  taxaPinturaUnit: number;
  margemInviavel: boolean;
}

export function calculatePricing(input: PricingInput): PricingResult {
  const qtd = Math.max(1, Math.floor(input.qtd || 1));
  const horas = Math.max(0, Number(input.horas) || 0);
  const minutos = Math.max(0, Number(input.minutos) || 0);
  const tempoTotalH = horas + minutos / 60;
  const tempoUnitH = tempoTotalH / qtd;

  const perda = Math.max(0, Number(input.perda) || 0);
  const tarifa = Math.max(0, Number(input.tarifa) || 0);
  const acabamentoMinUnit = Math.max(0, Number(input.acabamentoMin) || 0);
  const valorHora = Math.max(0, Number(input.valorHora) || 0);
  const taxaPinturaUnit = Math.max(0, Number(input.taxaPinturaUnit) || 0);
  const margem = Math.min(95, Math.max(0, Number(input.margem) || 0));

  const printer = getPrinterSpec(input.impressora, input.impressoras);
  const channel = getChannelSpec(input.canal);

  let massaTotal = 0;
  let cMaterialTotal = 0;

  for (const f of input.filamentos) {
    const est = input.estoque.find((item) => item.id === f.filamentoId);
    const precoKg = est ? est.precoKg : 79.9;
    const massaG = Math.max(0, Number(f.massaG) || 0);
    massaTotal += massaG;
    cMaterialTotal += (massaG / 1000) * precoKg * (1 + perda / 100);
  }

  const massaUnit = massaTotal / qtd;
  const cMatDiretosUnit = input.materiais.reduce(
    (acc, m) => acc + (Number(m.qtd) || 0) * (Number(m.custoUnitario) || 0),
    0
  );
  const cMatDiretosTotal = cMatDiretosUnit * qtd;
  const cEnergiaTotal = (printer.potenciaW / 1000) * tarifa * tempoTotalH;
  const cDeprecTotal = printer.depreciacaoHora * tempoTotalH;
  const cMOTotal = ((acabamentoMinUnit * qtd) / 60) * valorHora + taxaPinturaUnit * qtd;

  const cBaseSemSeguranca =
    cMaterialTotal + cMatDiretosTotal + cEnergiaTotal + cDeprecTotal + cMOTotal;
  const cBaseTotal = cBaseSemSeguranca * SAFETY_FACTOR;
  const cBaseUnit = cBaseTotal / qtd;

  const divisor = 1 - (channel.taxaPct + margem / 100);
  let precoSugeridoTotal = 0;
  let comissaoTotal = 0;
  let lucroTotal = 0;
  const margemInviavel = divisor <= 0.05;

  if (!margemInviavel) {
    precoSugeridoTotal = (cBaseTotal + channel.taxaFixa) / divisor;
    comissaoTotal = precoSugeridoTotal * channel.taxaPct + channel.taxaFixa;
    lucroTotal = precoSugeridoTotal - cBaseTotal - comissaoTotal;
  }

  return {
    qtd,
    massaUnit,
    massaTotal,
    tempoUnitH,
    tempoTotalH,
    cMaterialTotal,
    cMatDiretosTotal,
    cMatDiretosUnit,
    cEnergiaTotal,
    cDeprecTotal,
    cMOTotal,
    cBaseSemSeguranca,
    cBaseTotal,
    cBaseUnit,
    comissaoTotal,
    precoSugeridoTotal,
    precoSugeridoUnit: precoSugeridoTotal / qtd,
    lucroTotal,
    lucroUnit: lucroTotal / qtd,
    canal: channel.id,
    margemDesejada: margem,
    taxaPinturaUnit,
    margemInviavel,
  };
}

export interface ComboSummaryResult {
  totalCusto: number;
  totalTempoH: number;
  totalMassa: number;
  totalUnidades: number;
  precoSugeridoTotal: number;
  lucroEstimado: number;
}

export function calculateComboSummary(
  items: ComboItem[],
  canal: string,
  margem: number,
  impressoras?: ImpressoraConfig[]
): ComboSummaryResult {
  let totalCusto = 0;
  let totalTempoH = 0;
  let totalMassa = 0;
  let totalUnidades = 0;

  for (const item of items) {
    const c = item.config;
    const qtd = Math.max(1, item.quantidade || 1);
    const perda = c.perda ?? 5;
    let custoFil = 0;
    let massaItem = 0;

    for (const f of c.filamentos || []) {
      massaItem += f.massaG || 0;
      custoFil += ((f.massaG || 0) / 1000) * (f.precoKg || 79.9) * (1 + perda / 100);
    }

    const custoMat = (c.materiais || []).reduce(
      (acc, m) => acc + (m.qtd || 0) * (m.custoUnitario || 0),
      0
    );
    const tempoH = (c.horas || 0) + (c.minutos || 0) / 60;
    const printer = getPrinterSpec(c.impressora || 'k1c', impressoras);
    const tarifa = c.tarifa ?? 0.92;
    const custoEnergia = (printer.potenciaW / 1000) * tarifa * tempoH;
    const custoDep = printer.depreciacaoHora * tempoH;
    const custoMO =
      ((c.acabamentoMin || 0) / 60) * (c.valorHora || 35) + (c.taxaPintura || 0);
    const custoUnit = (custoFil + custoMat + custoEnergia + custoDep + custoMO) * SAFETY_FACTOR;

    totalCusto += custoUnit * qtd;
    totalTempoH += tempoH * qtd;
    totalMassa += massaItem * qtd;
    totalUnidades += qtd;
  }

  const channel = getChannelSpec(canal);
  const divisor = 1 - (channel.taxaPct + margem / 100);
  const precoSugeridoTotal =
    divisor > 0.05 ? (totalCusto + channel.taxaFixa) / divisor : totalCusto * 2;
  const taxas = precoSugeridoTotal * channel.taxaPct + channel.taxaFixa;

  return {
    totalCusto,
    totalTempoH,
    totalMassa,
    totalUnidades,
    precoSugeridoTotal,
    lucroEstimado: precoSugeridoTotal - totalCusto - taxas,
  };
}

export function formatCurrency(value: number): string {
  const safe = Number.isFinite(value) ? value : 0;
  return safe.toLocaleString('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  });
}

export function formatHoursToHM(hoursFloat: number): string {
  const safe = Math.max(0, Number.isFinite(hoursFloat) ? hoursFloat : 0);
  const h = Math.floor(safe);
  const m = Math.round((safe - h) * 60);
  if (m === 60) return `${h + 1}h 00min`;
  return `${h}h ${String(m).padStart(2, '0')}min`;
}

export function buildCalculatorWhatsAppText(params: {
  nome: string;
  cliente: string;
  horas: number;
  minutos: number;
  filamentos: { filamentoId: string; massaG: number }[];
  materiais: { nome: string; qtd: number }[];
  estoque: FilamentoEstoque[];
  result: PricingResult;
}): string {
  const { nome, cliente, horas, minutos, filamentos, materiais, estoque, result } = params;
  const filamentosStr =
    filamentos.length > 0
      ? filamentos
          .map((f) => {
            const est = estoque.find((item) => item.id === f.filamentoId);
            return est ? `${est.material} ${est.cor} (${f.massaG}g)` : `${f.massaG}g`;
          })
          .join(' + ')
      : 'A definir';

  const insumosStr =
    materiais.length > 0
      ? `\nItens Inclusos (por un): ${materiais.map((m) => `${m.qtd}x ${m.nome}`).join(', ')}`
      : '';

  return [
    '*ORÇAMENTO - MAVES STUDIO 3D*',
    '----------------------------------------',
    `*Item:* ${nome || 'Peça 3D'}`,
    ...(cliente ? [`*Cliente:* ${cliente}`] : []),
    `*Quantidade:* ${result.qtd} unidade(s)`,
    `*Filamentos:* ${filamentosStr}`,
    `*Tempo Total:* ${horas}h ${minutos}min`,
    `*Valor Unitário:* ${formatCurrency(result.precoSugeridoUnit)}`,
    `*Valor Total do Lote:* ${formatCurrency(result.precoSugeridoTotal)}${insumosStr}`,
    '----------------------------------------',
    '*Garantia de acabamento e precisão técnica Maves Studio 3D.*',
  ].join('\n');
}

export function buildQuoteWhatsAppText(orc: Orcamento): string {
  const qtd = orc.quantidade || 1;
  const precoRealTotal =
    typeof orc.precoRealTotal === 'number' ? orc.precoRealTotal : orc.precoSugeridoTotal;
  const precoRealUnit = precoRealTotal / qtd;

  const filamentosStr =
    orc.filamentosUsados && orc.filamentosUsados.length > 0
      ? `*Filamentos:* ${orc.filamentosUsados.map((f) => `${f.nome} (${f.massaG}g)`).join(', ')}`
      : '';

  const itensComboStr =
    orc.isCombo && orc.itensCombo
      ? `*Itens do Combo:* ${orc.itensCombo.map((i) => `${i.quantidade}x ${i.nomePeca}`).join(' + ')}`
      : '';

  const insumosStr =
    orc.materiaisUsados && orc.materiaisUsados.length > 0
      ? `*Itens Inclusos:* ${orc.materiaisUsados.map((m) => `${m.qtd}x ${m.nome}`).join(', ')}`
      : '';

  return [
    '*ORÇAMENTO - MAVES STUDIO 3D*',
    '----------------------------------------',
    `*Código:* ${orc.codigoORC}`,
    `*Item:* ${orc.nomePeca}`,
    ...(orc.cliente ? [`*Cliente:* ${orc.cliente}`] : []),
    `*Quantidade:* ${qtd} unidade(s)`,
    ...(itensComboStr ? [itensComboStr] : []),
    ...(filamentosStr ? [filamentosStr] : []),
    `*Valor Unitário:* ${formatCurrency(precoRealUnit)}`,
    `*VALOR TOTAL:* ${formatCurrency(precoRealTotal)}`,
    ...(insumosStr ? [insumosStr] : []),
    '----------------------------------------',
    '*Garantia de precisão mecânica e acabamento Maves Studio 3D.*',
  ].join('\n');
}
