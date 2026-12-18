import { ProposalItem, ProposalThemeId } from '../types/erp';
import { MAVES_LOGO_URL } from './brandTheme';
import { formatCurrency } from './pricingEngine';

export interface IssuerProfile {
  nome: string;
  telefone: string;
  email: string;
  subtitulo: string;
}

export const ISSUER_STORAGE_KEY = 'maves_issuer_profile_v1';

export const DEFAULT_ISSUER_PROFILE: IssuerProfile = {
  nome: 'Maves Studio 3D',
  telefone: '',
  email: '',
  subtitulo: 'Impressão 3D Sob Demanda & Modelagem',
};

export function loadIssuerProfile(): IssuerProfile {
  try {
    const raw = localStorage.getItem(ISSUER_STORAGE_KEY);
    if (!raw) return { ...DEFAULT_ISSUER_PROFILE };
    const parsed = JSON.parse(raw);
    return {
      nome: parsed.nome || DEFAULT_ISSUER_PROFILE.nome,
      telefone: parsed.telefone || '',
      email: parsed.email || '',
      subtitulo: parsed.subtitulo ?? DEFAULT_ISSUER_PROFILE.subtitulo,
    };
  } catch {
    return { ...DEFAULT_ISSUER_PROFILE };
  }
}

export function saveIssuerProfile(profile: IssuerProfile): void {
  try {
    localStorage.setItem(ISSUER_STORAGE_KEY, JSON.stringify(profile));
  } catch {
    // ignore
  }
}

export interface ProposalThemePalette {
  id: ProposalThemeId;
  label: string;
  accent: string;
  accentSoft: string;
  accentBorder: string;
  headingText: string;
  totalText: string;
}

export const PROPOSAL_THEMES: Record<ProposalThemeId, ProposalThemePalette> = {
  navy: {
    id: 'navy',
    label: 'Azul Petróleo',
    accent: '#1E3A5F',
    accentSoft: '#F1F5F9',
    accentBorder: '#94A3B8',
    headingText: '#1E3A5F',
    totalText: '#0F2942',
  },
  slate: {
    id: 'slate',
    label: 'Grafite Executivo',
    accent: '#334155',
    accentSoft: '#F8FAFC',
    accentBorder: '#CBD5E1',
    headingText: '#334155',
    totalText: '#0F172A',
  },
  sage: {
    id: 'sage',
    label: 'Verde Sálvia',
    accent: '#2D5A4C',
    accentSoft: '#F2F7F5',
    accentBorder: '#A7C4BA',
    headingText: '#2D5A4C',
    totalText: '#1F4237',
  },
};

export const PROPOSAL_THEME_LIST: ProposalThemePalette[] = Object.values(PROPOSAL_THEMES);

export interface ProposalDocumentData {
  codigoORC: string;
  dataEmissao: string;
  dataValidade: string;
  validadeDias: number;
  clienteNome: string;
  clienteTelefone: string;
  clienteEmail: string;
  itens: ProposalItem[];
  formaEnvio: string;
  previsaoEntrega: string;
  formaPagamento: string;
  freteValor: number;
  incluirFreteNoTotal: boolean;
  descontoGeralTipo: 'valor' | 'pct';
  descontoGeralValor: number;
  consideracoes: string;
  temaCor: ProposalThemeId;
}

export function computeItemSubtotal(item: ProposalItem): number {
  const bruto = (Number(item.quantidade) || 0) * (Number(item.precoUnit) || 0);
  const desc =
    item.descontoTipo === 'pct'
      ? bruto * (Math.min(100, Math.max(0, Number(item.descontoValor) || 0)) / 100)
      : Math.max(0, Number(item.descontoValor) || 0);
  return Math.max(0, bruto - desc);
}

export function computeProposalTotals(doc: ProposalDocumentData): {
  subtotalItens: number;
  descontoGeral: number;
  freteAplicado: number;
  totalFinal: number;
  custoTotal: number;
  lucroEstimado: number;
} {
  const subtotalItens = doc.itens.reduce((acc, item) => acc + computeItemSubtotal(item), 0);
  const descontoGeral =
    doc.descontoGeralTipo === 'pct'
      ? subtotalItens * (Math.min(100, Math.max(0, Number(doc.descontoGeralValor) || 0)) / 100)
      : Math.max(0, Number(doc.descontoGeralValor) || 0);
  const afterDiscount = Math.max(0, subtotalItens - descontoGeral);
  const freteAplicado = doc.incluirFreteNoTotal ? Math.max(0, Number(doc.freteValor) || 0) : 0;
  const totalFinal = afterDiscount + freteAplicado;
  const custoTotal = doc.itens.reduce(
    (acc, item) => acc + (Number(item.quantidade) || 0) * (Number(item.custoUnit) || 0),
    0
  );
  return {
    subtotalItens,
    descontoGeral,
    freteAplicado,
    totalFinal,
    custoTotal,
    lucroEstimado: afterDiscount - custoTotal,
  };
}

export function computeValidityDateBR(emissionBR: string, validadeDias: number): string {
  const days = Math.max(1, Math.floor(validadeDias || 7));
  let base = new Date();
  const match = emissionBR.trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/);
  if (match) {
    base = new Date(Number(match[3]), Number(match[2]) - 1, Number(match[1]));
  }
  const target = new Date(base.getTime() + days * 24 * 60 * 60 * 1000);
  return target.toLocaleDateString('pt-BR');
}

function loadImage(src: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = src;
  });
}

function wrapLines(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string[] {
  if (!text) return [];
  const paragraphs = text.split('\n');
  const result: string[] = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (words.length === 0) {
      result.push('');
      continue;
    }
    let line = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${line} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        line = test;
      } else {
        result.push(line);
        line = words[i];
      }
    }
    result.push(line);
  }
  return result;
}

/**
 * Renderiza o orçamento em alta resolução (1240x1754 — A4 150 DPI) usando HTML5 Canvas puro,
 * garantindo cores fiéis e compatibilidade total com PNG e PDF (sem bugs de html2canvas/oklch).
 */
export async function renderProposalToCanvas(
  doc: ProposalDocumentData,
  issuer: IssuerProfile
): Promise<HTMLCanvasElement> {
  const width = 1240;
  const height = 1754;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Canvas 2D indisponível');

  const palette = PROPOSAL_THEMES[doc.temaCor] || PROPOSAL_THEMES.navy;
  const totals = computeProposalTotals(doc);
  const logoImg = await loadImage(MAVES_LOGO_URL);

  const marginX = 90;
  const contentW = width - marginX * 2;

  // Fundo branco limpo
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  // Barra superior sutil de credibilidade
  ctx.fillStyle = palette.accent;
  ctx.fillRect(0, 0, width, 12);

  let y = 76;

  // --- CABEÇALHO ---
  // Logo circular
  if (logoImg) {
    ctx.save();
    ctx.beginPath();
    ctx.arc(marginX + 46, y + 46, 46, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    ctx.drawImage(logoImg, marginX, y, 92, 92);
    ctx.restore();

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(marginX + 46, y + 46, 46, 0, Math.PI * 2);
    ctx.stroke();
  } else {
    ctx.fillStyle = palette.accentSoft;
    ctx.fillRect(marginX, y, 92, 92);
    ctx.fillStyle = palette.accent;
    ctx.font = '700 30px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('MS', marginX + 46, y + 56);
    ctx.textAlign = 'left';
  }

  // Dados do emitente
  const issuerX = marginX + 116;
  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '700 30px Inter, sans-serif';
  ctx.fillText(issuer.nome || 'Maves Studio 3D', issuerX, y + 34);

  ctx.fillStyle = '#64748B';
  ctx.font = '400 18px Inter, sans-serif';
  if (issuer.subtitulo) {
    ctx.fillText(issuer.subtitulo, issuerX, y + 60);
  }
  const contactLine = [issuer.telefone, issuer.email].filter(Boolean).join('  ·  ');
  if (contactLine) {
    ctx.fillStyle = '#475569';
    ctx.font = '500 17px Inter, sans-serif';
    ctx.fillText(contactLine, issuerX, y + 86);
  }

  // Metadados do orçamento (direita)
  ctx.textAlign = 'right';
  ctx.fillStyle = palette.headingText;
  ctx.font = '700 18px Inter, sans-serif';
  ctx.fillText('ORÇAMENTO', width - marginX, y + 22);

  if (doc.codigoORC) {
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 18px "JetBrains Mono", monospace';
    ctx.fillText(doc.codigoORC, width - marginX, y + 48);
  }

  ctx.fillStyle = '#64748B';
  ctx.font = '400 16px Inter, sans-serif';
  ctx.fillText(`Emissão: ${doc.dataEmissao}`, width - marginX, y + 74);
  ctx.fillText(`Validade: ${doc.dataValidade}`, width - marginX, y + 96);

  ctx.textAlign = 'left';
  y += 140;

  // --- SEÇÃO CLIENTE ---
  ctx.fillStyle = palette.headingText;
  ctx.font = '700 14px Inter, sans-serif';
  ctx.fillText('CLIENTE', marginX, y);
  y += 12;

  ctx.strokeStyle = palette.accentBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(width - marginX, y);
  ctx.stroke();
  y += 28;

  const colW = contentW / 3;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 13px Inter, sans-serif';
  ctx.fillText('NOME', marginX, y);
  ctx.fillText('TELEFONE / WHATSAPP', marginX + colW, y);
  ctx.fillText('E-MAIL', marginX + colW * 2, y);
  y += 26;

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 19px Inter, sans-serif';
  ctx.fillText(doc.clienteNome || 'A definir', marginX, y);
  ctx.fillStyle = '#334155';
  ctx.font = '400 18px Inter, sans-serif';
  ctx.fillText(doc.clienteTelefone || '—', marginX + colW, y);
  ctx.fillText(doc.clienteEmail || '—', marginX + colW * 2, y);
  y += 52;

  // --- SEÇÃO ITENS DO ORÇAMENTO ---
  ctx.fillStyle = palette.headingText;
  ctx.font = '700 14px Inter, sans-serif';
  ctx.fillText('ITENS DO ORÇAMENTO', marginX, y);
  y += 12;

  ctx.strokeStyle = palette.accentBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(width - marginX, y);
  ctx.stroke();
  y += 10;

  // Cabeçalho da tabela
  ctx.fillStyle = palette.accentSoft;
  ctx.fillRect(marginX, y, contentW, 40);
  y += 26;

  const colNumX = marginX + 14;
  const colDescX = marginX + 66;
  const colQtdX = marginX + contentW - 330;
  const colUnitX = marginX + contentW - 180;
  const colTotX = width - marginX - 14;

  ctx.fillStyle = '#64748B';
  ctx.font = '600 13px Inter, sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('#', colNumX, y);
  ctx.fillText('DESCRIÇÃO', colDescX, y);
  ctx.textAlign = 'center';
  ctx.fillText('QTD', colQtdX, y);
  ctx.textAlign = 'right';
  ctx.fillText('VALOR UNIT.', colUnitX, y);
  ctx.fillText('VALOR TOTAL', colTotX, y);
  ctx.textAlign = 'left';
  y += 24;

  // Linhas dos itens
  const maxDescWidth = colQtdX - colDescX - 36;
  const itemsToRender = doc.itens.length > 0 ? doc.itens : [];

  for (let idx = 0; idx < itemsToRender.length; idx++) {
    const item = itemsToRender[idx];
    const itemTotal = computeItemSubtotal(item);
    const hasDiscount = (Number(item.descontoValor) || 0) > 0;

    ctx.font = '600 18px Inter, sans-serif';
    const nameLines = wrapLines(ctx, item.nome || `Item ${idx + 1}`, maxDescWidth);
    ctx.font = '400 15px Inter, sans-serif';
    const descLines = item.descricao
      ? wrapLines(ctx, item.descricao, maxDescWidth)
      : [];
    const discountNote = hasDiscount
      ? `Desconto aplicado: ${
          item.descontoTipo === 'pct'
            ? `${item.descontoValor}%`
            : formatCurrency(item.descontoValor)
        }`
      : '';

    const rowHeight = Math.max(
      54,
      20 + nameLines.length * 24 + descLines.length * 20 + (discountNote ? 20 : 0) + 14
    );

    if (y + rowHeight > height - 380) break; // evita estourar rodapé

    const rowTop = y;
    ctx.fillStyle = '#64748B';
    ctx.font = '600 16px "JetBrains Mono", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(String(idx + 1).padStart(2, '0'), colNumX, rowTop + 26);

    // Nome e descrição
    let textY = rowTop + 26;
    ctx.fillStyle = '#0F172A';
    ctx.font = '600 18px Inter, sans-serif';
    for (const ln of nameLines) {
      ctx.fillText(ln, colDescX, textY);
      textY += 24;
    }

    if (descLines.length > 0) {
      ctx.fillStyle = '#64748B';
      ctx.font = '400 15px Inter, sans-serif';
      for (const ln of descLines) {
        ctx.fillText(ln, colDescX, textY);
        textY += 20;
      }
    }

    if (discountNote) {
      ctx.fillStyle = '#0F766E';
      ctx.font = '500 14px Inter, sans-serif';
      ctx.fillText(discountNote, colDescX, textY);
    }

    // Qtd, Unit, Total
    ctx.fillStyle = '#334155';
    ctx.font = '500 18px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(item.quantidade || 1), colQtdX, rowTop + 26);

    ctx.textAlign = 'right';
    ctx.fillText(formatCurrency(item.precoUnit || 0), colUnitX, rowTop + 26);

    ctx.fillStyle = '#0F172A';
    ctx.font = '700 18px Inter, sans-serif';
    ctx.fillText(formatCurrency(itemTotal), colTotX, rowTop + 26);
    ctx.textAlign = 'left';

    y += rowHeight;
    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(width - marginX, y);
    ctx.stroke();
  }

  y += 22;

  // --- RESUMO DE TOTAIS ---
  const summaryLabelX = width - marginX - 240;
  ctx.textAlign = 'right';

  if (totals.descontoGeral > 0 || (doc.freteValor > 0 && doc.incluirFreteNoTotal)) {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 16px Inter, sans-serif';
    ctx.fillText('Subtotal:', summaryLabelX, y);
    ctx.fillStyle = '#334155';
    ctx.font = '600 17px Inter, sans-serif';
    ctx.fillText(formatCurrency(totals.subtotalItens), colTotX, y);
    y += 28;
  }

  if (totals.descontoGeral > 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 16px Inter, sans-serif';
    ctx.fillText('Desconto:', summaryLabelX, y);
    ctx.fillStyle = '#0F766E';
    ctx.font = '600 17px Inter, sans-serif';
    ctx.fillText(`- ${formatCurrency(totals.descontoGeral)}`, colTotX, y);
    y += 28;
  }

  if (doc.freteValor > 0) {
    ctx.fillStyle = '#64748B';
    ctx.font = '500 16px Inter, sans-serif';
    ctx.fillText(
      doc.incluirFreteNoTotal ? 'Frete:' : 'Frete (informativo):',
      summaryLabelX,
      y
    );
    ctx.fillStyle = '#334155';
    ctx.font = '600 17px Inter, sans-serif';
    ctx.fillText(formatCurrency(doc.freteValor), colTotX, y);
    y += 28;
  }

  // Box suave do TOTAL
  ctx.fillStyle = palette.accentSoft;
  ctx.fillRect(width - marginX - 420, y - 6, 420, 62);
  ctx.fillStyle = palette.accent;
  ctx.fillRect(width - marginX - 420, y - 6, 6, 62);

  ctx.textAlign = 'left';
  ctx.fillStyle = '#475569';
  ctx.font = '700 15px Inter, sans-serif';
  ctx.fillText('TOTAL DA PROPOSTA', width - marginX - 396, y + 31);

  ctx.textAlign = 'right';
  ctx.fillStyle = palette.totalText;
  ctx.font = '700 32px Inter, sans-serif';
  ctx.fillText(formatCurrency(totals.totalFinal), colTotX, y + 34);
  ctx.textAlign = 'left';

  y += 96;

  // --- ENTREGA & CONDIÇÕES ---
  ctx.fillStyle = palette.headingText;
  ctx.font = '700 14px Inter, sans-serif';
  ctx.fillText('ENTREGA & CONDIÇÕES', marginX, y);
  y += 12;

  ctx.strokeStyle = palette.accentBorder;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(marginX, y);
  ctx.lineTo(width - marginX, y);
  ctx.stroke();
  y += 30;

  const condColW = contentW / 4;
  ctx.fillStyle = '#94A3B8';
  ctx.font = '600 12px Inter, sans-serif';
  ctx.fillText('FORMA DE ENVIO', marginX, y);
  ctx.fillText('PREVISÃO DE ENTREGA', marginX + condColW, y);
  ctx.fillText('VALIDADE DA PROPOSTA', marginX + condColW * 2, y);
  ctx.fillText('PAGAMENTO', marginX + condColW * 3, y);
  y += 26;

  ctx.fillStyle = '#0F172A';
  ctx.font = '600 17px Inter, sans-serif';
  ctx.fillText(doc.formaEnvio || 'Retirada', marginX, y);
  ctx.fillText(doc.previsaoEntrega || 'A combinar', marginX + condColW, y);
  ctx.fillText(`${doc.validadeDias || 7} dias`, marginX + condColW * 2, y);
  ctx.fillText(doc.formaPagamento || 'Pix / A combinar', marginX + condColW * 3, y);
  y += 52;

  // --- CONSIDERAÇÕES GERAIS ---
  if (doc.consideracoes && doc.consideracoes.trim()) {
    ctx.fillStyle = palette.headingText;
    ctx.font = '700 14px Inter, sans-serif';
    ctx.fillText('CONSIDERAÇÕES GERAIS', marginX, y);
    y += 12;

    ctx.strokeStyle = '#E2E8F0';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(marginX, y);
    ctx.lineTo(width - marginX, y);
    ctx.stroke();
    y += 28;

    ctx.fillStyle = '#334155';
    ctx.font = '400 16px Inter, sans-serif';
    const noteLines = wrapLines(ctx, doc.consideracoes.trim(), contentW);
    for (const ln of noteLines.slice(0, 8)) {
      ctx.fillText(ln, marginX, y);
      y += 24;
    }
  }

  // --- RODAPÉ ---
  const footerY = height - 115;
  ctx.strokeStyle = '#E2E8F0';
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  ctx.moveTo(marginX, footerY);
  ctx.lineTo(width - marginX, footerY);
  ctx.stroke();

  ctx.textAlign = 'left';
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 17px Inter, sans-serif';
  ctx.fillText('Obrigado pela preferência.', marginX, footerY + 34);
  ctx.fillStyle = '#64748B';
  ctx.font = '400 15px Inter, sans-serif';
  ctx.fillText(
    'Estamos à disposição para ajustes e dúvidas sobre esta proposta.',
    marginX,
    footerY + 58
  );

  ctx.textAlign = 'right';
  ctx.fillStyle = '#0F172A';
  ctx.font = '600 17px Inter, sans-serif';
  ctx.fillText(issuer.nome || 'Maves Studio 3D', width - marginX, footerY + 34);
  ctx.fillStyle = '#64748B';
  ctx.font = '400 15px Inter, sans-serif';
  ctx.fillText(
    [issuer.telefone, issuer.email].filter(Boolean).join(' · ') || 'Impressão 3D Profissional',
    width - marginX,
    footerY + 58
  );

  return canvas;
}

function safeFileName(base: string): string {
  return base
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 60);
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function renderProposalPngBlob(
  doc: ProposalDocumentData,
  issuer: IssuerProfile
): Promise<Blob> {
  const canvas = await renderProposalToCanvas(doc, issuer);
  const blob = await new Promise<Blob | null>((resolve) =>
    canvas.toBlob((b) => resolve(b), 'image/png', 1)
  );
  if (!blob) throw new Error('Falha ao gerar imagem PNG');
  return blob;
}

export async function exportProposalAsPng(
  doc: ProposalDocumentData,
  issuer: IssuerProfile
): Promise<void> {
  const blob = await renderProposalPngBlob(doc, issuer);
  const name = safeFileName(`Orcamento_${doc.codigoORC || 'Maves'}_${doc.clienteNome || 'Cliente'}`);
  triggerDownload(blob, `${name}.png`);
}

export async function copyProposalAsImage(
  doc: ProposalDocumentData,
  issuer: IssuerProfile
): Promise<void> {
  if (typeof navigator === 'undefined' || !navigator.clipboard || typeof ClipboardItem === 'undefined') {
    throw new Error('UNSUPPORTED_CLIPBOARD');
  }

  // Passar a Promise<Blob> direto no ClipboardItem preserva a ativação do clique
  // em Safari/Chrome durante o render assíncrono do canvas.
  const blobPromise = renderProposalPngBlob(doc, issuer);
  try {
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blobPromise })]);
  } catch {
    const resolvedBlob = await blobPromise;
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': resolvedBlob })]);
  }
}

/**
 * Empacota uma página JPEG de alta resolução em um arquivo PDF 1.4 válido em tamanho A4
 * (595.28 x 841.89 pt), sem dependências externas e sem abrir popups.
 */
function buildSinglePagePdfFromJpeg(jpegBytes: Uint8Array, imgWidth: number, imgHeight: number): Blob {
  const encoder = new TextEncoder();
  const pageW = 595.28;
  const pageH = 841.89;

  const chunks: Uint8Array[] = [];
  const offsets: number[] = [];
  let currentOffset = 0;

  const pushStr = (str: string) => {
    const bytes = encoder.encode(str);
    chunks.push(bytes);
    currentOffset += bytes.length;
  };
  const pushBytes = (bytes: Uint8Array) => {
    chunks.push(bytes);
    currentOffset += bytes.length;
  };

  pushStr('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');

  // Obj 1: Catalog
  offsets.push(currentOffset);
  pushStr('1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n');

  // Obj 2: Pages
  offsets.push(currentOffset);
  pushStr('2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n');

  // Obj 3: Page
  offsets.push(currentOffset);
  pushStr(
    `3 0 obj\n<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pageW} ${pageH}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>\nendobj\n`
  );

  // Obj 4: Image XObject (DCTDecode / JPEG)
  offsets.push(currentOffset);
  pushStr(
    `4 0 obj\n<< /Type /XObject /Subtype /Image /Width ${imgWidth} /Height ${imgHeight} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpegBytes.length} >>\nstream\n`
  );
  pushBytes(jpegBytes);
  pushStr('\nendstream\nendobj\n');

  // Obj 5: Content Stream drawing full A4 image
  const contentStream = `q\n${pageW} 0 0 ${pageH} 0 0 cm\n/Im0 Do\nQ\n`;
  offsets.push(currentOffset);
  pushStr(
    `5 0 obj\n<< /Length ${contentStream.length} >>\nstream\n${contentStream}endstream\nendobj\n`
  );

  // Xref table
  const xrefStart = currentOffset;
  pushStr(`xref\n0 ${offsets.length + 1}\n`);
  pushStr('0000000000 65535 f \n');
  for (const off of offsets) {
    pushStr(`${String(off).padStart(10, '0')} 00000 n \n`);
  }

  pushStr(
    `trailer\n<< /Size ${offsets.length + 1} /Root 1 0 R >>\nstartxref\n${xrefStart}\n%%EOF`
  );

  const totalLen = chunks.reduce((acc, c) => acc + c.length, 0);
  const merged = new Uint8Array(totalLen);
  let pos = 0;
  for (const c of chunks) {
    merged.set(c, pos);
    pos += c.length;
  }
  return new Blob([merged], { type: 'application/pdf' });
}

export async function exportProposalAsPdf(
  doc: ProposalDocumentData,
  issuer: IssuerProfile
): Promise<void> {
  const canvas = await renderProposalToCanvas(doc, issuer);
  const dataUrl = canvas.toDataURL('image/jpeg', 0.94);
  const base64 = dataUrl.split(',')[1];
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  const pdfBlob = buildSinglePagePdfFromJpeg(bytes, canvas.width, canvas.height);
  const name = safeFileName(`Orcamento_${doc.codigoORC || 'Maves'}_${doc.clienteNome || 'Cliente'}`);
  triggerDownload(pdfBlob, `${name}.pdf`);
}
