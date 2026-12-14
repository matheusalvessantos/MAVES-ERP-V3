import React, { useEffect, useMemo, useState } from 'react';
import {
  Building2,
  Check,
  ChevronDown,
  ChevronUp,
  Copy,
  Download,
  FileDown,
  Image as ImageIcon,
  Plus,
  Save,
  Trash2,
  X,
} from 'lucide-react';
import { MAVES_LOGO_URL } from '../services/brandTheme';
import {
  calculatePricing,
  formatCurrency,
  getChannelSpec,
  SALES_CHANNEL_LIST,
} from '../services/pricingEngine';
import {
  computeItemSubtotal,
  computeProposalTotals,
  computeValidityDateBR,
  copyProposalAsImage,
  exportProposalAsPdf,
  exportProposalAsPng,
  IssuerProfile,
  loadIssuerProfile,
  PROPOSAL_THEME_LIST,
  PROPOSAL_THEMES,
  ProposalDocumentData,
  saveIssuerProfile,
} from '../services/proposalExporter';
import { useErp } from '../services/storage';
import { Orcamento, ProposalItem, ProposalThemeId } from '../types/erp';

interface QuoteProposalModalProps {
  open: boolean;
  initialQuote: Orcamento | null;
  onClose: () => void;
}

function generateNextOrcCode(existing: Orcamento[]): string {
  const year = new Date().getFullYear();
  let maxNum = existing.length;
  for (const o of existing) {
    const match = (o.codigoORC || '').match(/(\d+)$/);
    if (match) {
      const n = parseInt(match[1], 10);
      if (n > maxNum) maxNum = n;
    }
  }
  return `ORC-${year}-${String(maxNum + 1).padStart(3, '0')}`;
}

function makeBlankItem(): ProposalItem {
  return {
    id: `item-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    nome: '',
    descricao: '',
    quantidade: 1,
    precoUnit: 0,
    custoUnit: 0,
    descontoTipo: 'valor',
    descontoValor: 0,
    modeloId: null,
  };
}

function buildInitialItemsFromQuote(quote: Orcamento | null): ProposalItem[] {
  if (!quote) return [makeBlankItem()];
  if (quote.proposta?.itens && quote.proposta.itens.length > 0) {
    return quote.proposta.itens.map((it) => ({ ...it }));
  }
  const qtd = Math.max(1, quote.quantidade || 1);
  const precoTotal =
    typeof quote.precoRealTotal === 'number'
      ? quote.precoRealTotal
      : quote.precoSugeridoTotal || 0;
  const precoUnit = precoTotal / qtd;
  const custoUnit = (quote.custoTotal || 0) / qtd;

  if (quote.isCombo && quote.itensCombo && quote.itensCombo.length > 0) {
    const totalUnidades = quote.itensCombo.reduce((a, i) => a + Math.max(1, i.quantidade || 1), 0);
    const rateioUnit = totalUnidades > 0 ? precoTotal / totalUnidades : 0;
    const rateioCusto = totalUnidades > 0 ? (quote.custoTotal || 0) / totalUnidades : 0;
    return quote.itensCombo.map((ci, idx) => ({
      id: ci.id || `combo-${idx}`,
      nome: ci.nomePeca || ci.nomeModelo || `Item ${idx + 1}`,
      descricao:
        ci.config?.filamentos && ci.config.filamentos.length > 0
          ? `Material: ${ci.config.filamentos.map((f) => f.nome).join(', ')}`
          : '',
      quantidade: Math.max(1, ci.quantidade || 1),
      precoUnit: Number(rateioUnit.toFixed(2)),
      custoUnit: Number(rateioCusto.toFixed(2)),
      descontoTipo: 'valor',
      descontoValor: 0,
      modeloId: ci.modeloId || null,
    }));
  }

  const descParts: string[] = [];
  if (quote.filamentosUsados && quote.filamentosUsados.length > 0) {
    descParts.push(
      `Material: ${quote.filamentosUsados.map((f) => f.nome).join(' + ')}`
    );
  }
  if (quote.materiaisUsados && quote.materiaisUsados.length > 0) {
    descParts.push(
      `Inclui: ${quote.materiaisUsados.map((m) => `${m.qtd}x ${m.nome}`).join(', ')}`
    );
  }

  return [
    {
      id: `item-${quote.id}`,
      nome: quote.nomePeca || '',
      descricao: descParts.join(' · '),
      quantidade: qtd,
      precoUnit: Number(precoUnit.toFixed(2)),
      custoUnit: Number(custoUnit.toFixed(2)),
      descontoTipo: 'valor',
      descontoValor: 0,
      modeloId: null,
    },
  ];
}

export const QuoteProposalModal: React.FC<QuoteProposalModalProps> = ({
  open,
  initialQuote,
  onClose,
}) => {
  const { data, impressoras, addOrcamento, updateOrcamento, notify } = useErp();

  const [issuer, setIssuer] = useState<IssuerProfile>(() => loadIssuerProfile());
  const [issuerOpen, setIssuerOpen] = useState(false);

  const [codigoORC, setCodigoORC] = useState('');
  const [dataEmissao, setDataEmissao] = useState('');
  const [clienteNome, setClienteNome] = useState('');
  const [clienteTelefone, setClienteTelefone] = useState('');
  const [clienteEmail, setClienteEmail] = useState('');
  const [canal, setCanal] = useState('pix');
  const [itens, setItens] = useState<ProposalItem[]>([makeBlankItem()]);
  const [formaEnvio, setFormaEnvio] = useState('Retirada');
  const [previsaoEntrega, setPrevisaoEntrega] = useState('A combinar');
  const [validadeDias, setValidadeDias] = useState<number>(7);
  const [freteValor, setFreteValor] = useState<number>(0);
  const [incluirFreteNoTotal, setIncluirFreteNoTotal] = useState(false);
  const [descontoGeralTipo, setDescontoGeralTipo] = useState<'valor' | 'pct'>('valor');
  const [descontoGeralValor, setDescontoGeralValor] = useState<number>(0);
  const [consideracoes, setConsideracoes] = useState('');
  const [temaCor, setTemaCor] = useState<ProposalThemeId>('navy');

  const [exporting, setExporting] = useState<'pdf' | 'png' | 'copy' | null>(null);
  const [copiedRecently, setCopiedRecently] = useState(false);

  useEffect(() => {
    if (!open) return;
    setIssuer(loadIssuerProfile());
    if (initialQuote) {
      const p = initialQuote.proposta;
      setCodigoORC(initialQuote.codigoORC || generateNextOrcCode(data.orcamentos));
      setDataEmissao(initialQuote.data || new Date().toLocaleDateString('pt-BR'));
      setClienteNome(initialQuote.cliente || '');
      setClienteTelefone(p?.clienteTelefone || '');
      setClienteEmail(p?.clienteEmail || '');
      setCanal(initialQuote.canal || 'pix');
      setItens(buildInitialItemsFromQuote(initialQuote));
      setFormaEnvio(p?.formaEnvio || 'Retirada');
      setPrevisaoEntrega(p?.previsaoEntrega || 'A combinar');
      setValidadeDias(p?.validadeDias || 7);
      setFreteValor(p?.freteValor || 0);
      setIncluirFreteNoTotal(Boolean(p?.incluirFreteNoTotal));
      setDescontoGeralTipo(p?.descontoGeralTipo || 'valor');
      setDescontoGeralValor(p?.descontoGeralValor || 0);
      setConsideracoes(p?.consideracoes || '');
      setTemaCor(p?.temaCor || 'navy');
    } else {
      setCodigoORC(generateNextOrcCode(data.orcamentos));
      setDataEmissao(new Date().toLocaleDateString('pt-BR'));
      setClienteNome('');
      setClienteTelefone('');
      setClienteEmail('');
      setCanal('pix');
      setItens([makeBlankItem()]);
      setFormaEnvio('Retirada');
      setPrevisaoEntrega('A combinar');
      setValidadeDias(7);
      setFreteValor(0);
      setIncluirFreteNoTotal(false);
      setDescontoGeralTipo('valor');
      setDescontoGeralValor(0);
      setConsideracoes(
        'Produção iniciada mediante aprovação e confirmação de pagamento. Cores e acabamento conforme combinado.'
      );
      setTemaCor('navy');
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialQuote]);

  const updateIssuer = (patch: Partial<IssuerProfile>) => {
    setIssuer((prev) => {
      const next = { ...prev, ...patch };
      saveIssuerProfile(next);
      return next;
    });
  };

  const updateItem = (id: string, patch: Partial<ProposalItem>) => {
    setItens((prev) => prev.map((it) => (it.id === id ? { ...it, ...patch } : it)));
  };

  const applySavedModelToItem = (itemId: string, modeloId: string) => {
    if (!modeloId) {
      updateItem(itemId, { modeloId: null });
      return;
    }
    const mod = data.catalogoProdutos.find((m) => m.id === modeloId);
    if (!mod || !mod.config) return;
    const c = mod.config;
    const calc = calculatePricing({
      qtd: Math.max(1, c.quantidade || 1),
      horas: c.horas || 0,
      minutos: c.minutos || 0,
      impressora: c.impressora || 'k1c',
      perda: c.perda ?? 5,
      tarifa: c.tarifa ?? 0.92,
      acabamentoMin: c.acabamentoMin || 0,
      valorHora: c.valorHora ?? 35,
      taxaPinturaUnit: c.taxaPintura || 0,
      canal: c.canal || canal,
      margem: c.margem ?? 45,
      filamentos: (c.filamentos || []).map((f) => ({
        filamentoId: f.filamentoId,
        massaG: f.massaG,
      })),
      materiais: (c.materiais || []).map((m) => ({
        qtd: m.qtd,
        custoUnitario: m.custoUnitario || 0,
      })),
      estoque: data.estoque,
      impressoras,
    });
    const desc =
      c.filamentos && c.filamentos.length > 0
        ? `Impressão 3D em ${c.filamentos.map((f) => f.nome).join(' + ')}`
        : '';

    updateItem(itemId, {
      modeloId: mod.id,
      nome: mod.nomeModelo || c.nomePeca || '',
      descricao: desc,
      quantidade: Math.max(1, c.quantidade || 1),
      precoUnit: Number(calc.precoSugeridoUnit.toFixed(2)),
      custoUnit: Number(calc.cBaseUnit.toFixed(2)),
    });
  };

  const dataValidade = useMemo(
    () => computeValidityDateBR(dataEmissao || new Date().toLocaleDateString('pt-BR'), validadeDias),
    [dataEmissao, validadeDias]
  );

  const proposalDoc: ProposalDocumentData = useMemo(
    () => ({
      codigoORC,
      dataEmissao: dataEmissao || new Date().toLocaleDateString('pt-BR'),
      dataValidade,
      validadeDias,
      clienteNome,
      clienteTelefone,
      clienteEmail,
      itens,
      formaEnvio,
      previsaoEntrega,
      formaPagamento: getChannelSpec(canal).nomeCurto,
      freteValor,
      incluirFreteNoTotal,
      descontoGeralTipo,
      descontoGeralValor,
      consideracoes,
      temaCor,
    }),
    [
      codigoORC,
      dataEmissao,
      dataValidade,
      validadeDias,
      clienteNome,
      clienteTelefone,
      clienteEmail,
      itens,
      formaEnvio,
      previsaoEntrega,
      canal,
      freteValor,
      incluirFreteNoTotal,
      descontoGeralTipo,
      descontoGeralValor,
      consideracoes,
      temaCor,
    ]
  );

  const totals = useMemo(() => computeProposalTotals(proposalDoc), [proposalDoc]);
  const palette = PROPOSAL_THEMES[temaCor] || PROPOSAL_THEMES.navy;

  if (!open) return null;

  const handleSaveQuote = () => {
    const validItems = itens.filter((i) => i.nome.trim() || i.precoUnit > 0);
    if (validItems.length === 0) {
      notify('Adicione pelo menos um item com nome ou valor ao orçamento.', 'warning');
      return;
    }

    const totalQtd = validItems.reduce((acc, i) => acc + Math.max(1, i.quantidade || 1), 0);
    const resumoNome =
      validItems.length === 1
        ? validItems[0].nome.trim() || 'Peça 3D Personalizada'
        : `${validItems[0].nome.trim() || 'Proposta'} (+${validItems.length - 1} ${
            validItems.length - 1 === 1 ? 'item' : 'itens'
          })`;

    const propostaPayload = {
      clienteTelefone: clienteTelefone.trim(),
      clienteEmail: clienteEmail.trim(),
      itens: validItems,
      formaEnvio,
      previsaoEntrega,
      validadeDias,
      freteValor,
      incluirFreteNoTotal,
      descontoGeralTipo,
      descontoGeralValor,
      consideracoes: consideracoes.trim(),
      temaCor,
    };

    if (initialQuote) {
      updateOrcamento(initialQuote.id, {
        cliente: clienteNome.trim() || initialQuote.cliente || 'Cliente',
        nomePeca: resumoNome,
        quantidade: totalQtd,
        canal,
        custoTotal: totals.custoTotal > 0 ? totals.custoTotal : initialQuote.custoTotal,
        custoUnit:
          totals.custoTotal > 0 ? totals.custoTotal / totalQtd : initialQuote.custoUnit,
        precoRealTotal: Number(totals.totalFinal.toFixed(2)),
        precoRealUnit: Number((totals.totalFinal / totalQtd).toFixed(2)),
        proposta: propostaPayload,
      });
    } else {
      const novoOrc: Orcamento = {
        id: 'orc-' + Date.now(),
        codigoORC: codigoORC || generateNextOrcCode(data.orcamentos),
        data: dataEmissao || new Date().toLocaleDateString('pt-BR'),
        nomePeca: resumoNome,
        cliente: clienteNome.trim() || 'Cliente',
        quantidade: totalQtd,
        filamentosUsados: [],
        impressora: impressoras[0]?.nome || 'Creality K1C',
        canal,
        massaUnitG: 0,
        massaTotalG: 0,
        tempoUnitH: 0,
        tempoTotalH: 0,
        custoTotal: Number(totals.custoTotal.toFixed(2)),
        custoUnit: Number((totals.custoTotal / totalQtd).toFixed(2)),
        precoSugeridoTotal: Number(totals.totalFinal.toFixed(2)),
        precoSugeridoUnit: Number((totals.totalFinal / totalQtd).toFixed(2)),
        precoRealTotal: Number(totals.totalFinal.toFixed(2)),
        precoRealUnit: Number((totals.totalFinal / totalQtd).toFixed(2)),
        materiaisUsados: [],
        status: 'aberto',
        opGeradaId: null,
        proposta: propostaPayload,
      };
      addOrcamento(novoOrc);
    }

    onClose();
  };

  const handleExportPdf = async () => {
    setExporting('pdf');
    try {
      await exportProposalAsPdf(proposalDoc, issuer);
      notify('PDF da proposta baixado com sucesso.');
    } catch {
      notify('Erro ao gerar o PDF da proposta.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleExportPng = async () => {
    setExporting('png');
    try {
      await exportProposalAsPng(proposalDoc, issuer);
      notify('Imagem PNG da proposta baixada com sucesso.');
    } catch {
      notify('Erro ao gerar a imagem da proposta.', 'error');
    } finally {
      setExporting(null);
    }
  };

  const handleCopyImage = async () => {
    setExporting('copy');
    try {
      await copyProposalAsImage(proposalDoc, issuer);
      setCopiedRecently(true);
      notify('Imagem copiada! Agora é só colar direto no WhatsApp (Ctrl+V).');
      setTimeout(() => setCopiedRecently(false), 2500);
    } catch (err) {
      const isUnsupported = err instanceof Error && err.message === 'UNSUPPORTED_CLIPBOARD';
      notify(
        isUnsupported
          ? 'Seu navegador não permite copiar imagem diretamente. Use "Baixar Imagem".'
          : 'Não foi possível copiar a imagem automaticamente. Verifique a permissão da área de transferência ou use "Baixar Imagem".',
        'warning'
      );
    } finally {
      setExporting(null);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 backdrop-blur-[2px] p-2 sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="surface-card rounded-2xl w-full max-w-[1220px] h-[92vh] flex flex-col overflow-hidden shadow-2xl">
        {/* TOPO DO MODAL */}
        <div className="px-5 py-3.5 border-b border-[var(--border-subtle)] flex flex-wrap items-center justify-between gap-3 shrink-0 bg-[var(--bg-surface)]">
          <div>
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-50">
              {initialQuote ? `Proposta Comercial · ${codigoORC}` : 'Novo Orçamento e Proposta'}
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Monte os itens à esquerda e visualize a proposta em tempo real para copiar ou exportar em PDF/PNG.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => void handleCopyImage()}
              disabled={exporting !== null}
              className={`px-3 py-1.5 rounded-xl text-xs font-semibold border inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-colors ${
                copiedRecently
                  ? 'border-emerald-300 dark:border-emerald-800 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300'
                  : 'border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800'
              }`}
              title="Copiar imagem do orçamento para colar no WhatsApp"
            >
              {copiedRecently ? (
                <Check className="w-3.5 h-3.5" />
              ) : (
                <Copy className="w-3.5 h-3.5" />
              )}
              <span>
                {exporting === 'copy'
                  ? 'Copiando...'
                  : copiedRecently
                  ? 'Imagem Copiada!'
                  : 'Copiar Imagem'}
              </span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportPng()}
              disabled={exporting !== null}
              className="px-3 py-1.5 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ImageIcon className="w-3.5 h-3.5" />
              <span>{exporting === 'png' ? 'Gerando...' : 'Baixar Imagem'}</span>
            </button>
            <button
              type="button"
              onClick={() => void handleExportPdf()}
              disabled={exporting !== null}
              className="px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50 transition-opacity hover:opacity-90"
              style={{ backgroundColor: palette.accent }}
            >
              <FileDown className="w-3.5 h-3.5" />
              <span>{exporting === 'pdf' ? 'Gerando...' : 'Baixar PDF'}</span>
            </button>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* CORPO SPLIT-SCREEN */}
        <div className="flex-1 min-h-0 grid grid-cols-1 lg:grid-cols-12 overflow-hidden">
          {/* COLUNA ESQUERDA: FORMULÁRIO */}
          <div className="lg:col-span-6 overflow-y-auto p-5 space-y-5 border-b lg:border-b-0 lg:border-r border-[var(--border-subtle)]">
            {/* DADOS DO EMITENTE (RECOLHÍVEL) */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 dark:bg-slate-900/40 p-3.5 space-y-3">
              <button
                type="button"
                onClick={() => setIssuerOpen((v) => !v)}
                className="w-full flex items-center justify-between text-xs font-semibold text-slate-700 dark:text-slate-200 cursor-pointer"
              >
                <span className="inline-flex items-center gap-2">
                  <Building2 className="w-3.5 h-3.5 text-slate-500" />
                  <span>Dados da Empresa no Cabeçalho ({issuer.nome})</span>
                </span>
                {issuerOpen ? (
                  <ChevronUp className="w-3.5 h-3.5 text-slate-400" />
                ) : (
                  <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                )}
              </button>

              {issuerOpen && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5 pt-1">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Nome / Marca
                    </label>
                    <input
                      type="text"
                      value={issuer.nome}
                      onChange={(e) => updateIssuer({ nome: e.target.value })}
                      className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Telefone / WhatsApp
                    </label>
                    <input
                      type="text"
                      value={issuer.telefone}
                      onChange={(e) => updateIssuer({ telefone: e.target.value })}
                      placeholder="(11) 99999-9999"
                      className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      E-mail ou Instagram
                    </label>
                    <input
                      type="text"
                      value={issuer.email}
                      onChange={(e) => updateIssuer({ email: e.target.value })}
                      placeholder="@mavesstudio3d"
                      className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-slate-500 mb-1">
                      Subtítulo
                    </label>
                    <input
                      type="text"
                      value={issuer.subtitulo}
                      onChange={(e) => updateIssuer({ subtitulo: e.target.value })}
                      className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* CLIENTE */}
            <div className="space-y-2.5">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Dados do Cliente
              </h3>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                <div className="sm:col-span-1">
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Cliente *
                  </label>
                  <input
                    type="text"
                    value={clienteNome}
                    onChange={(e) => setClienteNome(e.target.value)}
                    placeholder="Nome do cliente"
                    className="input-field w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Telefone / WhatsApp
                  </label>
                  <input
                    type="text"
                    value={clienteTelefone}
                    onChange={(e) => setClienteTelefone(e.target.value)}
                    placeholder="(00) 00000-0000"
                    className="input-field w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    E-mail
                  </label>
                  <input
                    type="email"
                    value={clienteEmail}
                    onChange={(e) => setClienteEmail(e.target.value)}
                    placeholder="cliente@email.com"
                    className="input-field w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
              </div>
            </div>

            {/* ITENS DO ORÇAMENTO */}
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                  Itens do Orçamento
                </h3>
                <button
                  type="button"
                  onClick={() => setItens((prev) => [...prev, makeBlankItem()])}
                  className="px-2.5 py-1 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:bg-slate-50 dark:hover:bg-slate-800 inline-flex items-center gap-1 cursor-pointer"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar item</span>
                </button>
              </div>

              <div className="space-y-3">
                {itens.map((item, idx) => {
                  const sub = computeItemSubtotal(item);
                  const margemPct =
                    item.precoUnit > 0
                      ? ((item.precoUnit - item.custoUnit) / item.precoUnit) * 100
                      : 0;

                  return (
                    <div
                      key={item.id}
                      className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-3.5 space-y-3"
                    >
                      <div className="flex items-center justify-between">
                        <span className="text-[11px] font-semibold text-slate-500">
                          Item {String(idx + 1).padStart(2, '0')}
                        </span>
                        {itens.length > 1 && (
                          <button
                            type="button"
                            onClick={() =>
                              setItens((prev) => prev.filter((x) => x.id !== item.id))
                            }
                            className="p-1 rounded text-slate-400 hover:text-rose-600 cursor-pointer"
                            title="Remover item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>

                      {data.catalogoProdutos.length > 0 && (
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Modelo salvo (opcional)
                          </label>
                          <select
                            value={item.modeloId || ''}
                            onChange={(e) => applySavedModelToItem(item.id, e.target.value)}
                            className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs"
                          >
                            <option value="">Item avulso</option>
                            {data.catalogoProdutos.map((m) => (
                              <option key={m.id} value={m.id}>
                                {m.nomeModelo}
                              </option>
                            ))}
                          </select>
                        </div>
                      )}

                      <div className="grid grid-cols-12 gap-2.5">
                        <div className="col-span-8">
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Nome do item *
                          </label>
                          <input
                            type="text"
                            value={item.nome}
                            onChange={(e) => updateItem(item.id, { nome: e.target.value })}
                            placeholder="Ex: Miniatura personalizada 12cm"
                            className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs"
                          />
                        </div>
                        <div className="col-span-4">
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Quantidade
                          </label>
                          <input
                            type="number"
                            min={1}
                            value={item.quantidade}
                            onChange={(e) =>
                              updateItem(item.id, {
                                quantidade: Math.max(1, parseInt(e.target.value, 10) || 1),
                              })
                            }
                            className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
                          />
                        </div>
                      </div>

                      <div className="grid grid-cols-3 gap-2.5">
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Preço unit. (R$)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.precoUnit}
                            onChange={(e) =>
                              updateItem(item.id, {
                                precoUnit: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                            Custo unit. (interno)
                          </label>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.custoUnit}
                            onChange={(e) =>
                              updateItem(item.id, {
                                custoUnit: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
                          />
                        </div>
                        <div>
                          <label className="block text-[11px] font-medium text-slate-500 mb-1">
                            Subtotal / Margem
                          </label>
                          <div className="h-[30px] px-2.5 rounded-lg bg-slate-50 dark:bg-slate-900/60 border border-[var(--border-subtle)] flex items-center justify-between text-xs tabular-nums">
                            <span className="font-semibold text-slate-800 dark:text-slate-100">
                              {formatCurrency(sub)}
                            </span>
                            {item.custoUnit > 0 && (
                              <span className="text-[10px] text-emerald-600 dark:text-emerald-400">
                                {margemPct.toFixed(0)}%
                              </span>
                            )}
                          </div>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                          Descrição (aparece na proposta)
                        </label>
                        <input
                          type="text"
                          value={item.descricao}
                          onChange={(e) => updateItem(item.id, { descricao: e.target.value })}
                          placeholder="Material, cor, acabamento, dimensões..."
                          className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs"
                        />
                      </div>

                      <div className="flex items-center justify-between gap-2 pt-1">
                        <span className="text-[11px] text-slate-500">Desconto neste item</span>
                        <div className="flex items-center gap-1.5">
                          <div className="inline-flex rounded-lg border border-[var(--border-subtle)] overflow-hidden text-[11px]">
                            <button
                              type="button"
                              onClick={() => updateItem(item.id, { descontoTipo: 'valor' })}
                              className={`px-2 py-1 font-semibold cursor-pointer ${
                                item.descontoTipo === 'valor'
                                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                                  : 'text-slate-500'
                              }`}
                            >
                              R$
                            </button>
                            <button
                              type="button"
                              onClick={() => updateItem(item.id, { descontoTipo: 'pct' })}
                              className={`px-2 py-1 font-semibold cursor-pointer ${
                                item.descontoTipo === 'pct'
                                  ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                                  : 'text-slate-500'
                              }`}
                            >
                              %
                            </button>
                          </div>
                          <input
                            type="number"
                            step="0.01"
                            min={0}
                            value={item.descontoValor}
                            onChange={(e) =>
                              updateItem(item.id, {
                                descontoValor: parseFloat(e.target.value) || 0,
                              })
                            }
                            className="input-field w-24 rounded-lg px-2 py-1 text-xs tabular-nums text-right"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            {/* DESCONTO GERAL, FRETE & CONDIÇÕES */}
            <div className="space-y-3 pt-2 border-t border-[var(--border-subtle)]">
              <h3 className="text-xs font-bold uppercase tracking-wider text-slate-500 dark:text-slate-400">
                Condições, Entrega e Totais
              </h3>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Forma de envio
                  </label>
                  <select
                    value={formaEnvio}
                    onChange={(e) => setFormaEnvio(e.target.value)}
                    className="input-field w-full rounded-xl px-3 py-2 text-xs"
                  >
                    <option value="Retirada">Retirada no local</option>
                    <option value="Entrega Local">Entrega local</option>
                    <option value="Correios / Transportadora">Correios / Transportadora</option>
                    <option value="A combinar">A combinar</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Previsão de entrega
                  </label>
                  <input
                    type="text"
                    value={previsaoEntrega}
                    onChange={(e) => setPrevisaoEntrega(e.target.value)}
                    placeholder="Ex: 5 dias úteis"
                    className="input-field w-full rounded-xl px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Validade (dias)
                  </label>
                  <input
                    type="number"
                    min={1}
                    value={validadeDias}
                    onChange={(e) => setValidadeDias(Math.max(1, parseInt(e.target.value, 10) || 7))}
                    className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                  />
                </div>
                <div>
                  <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                    Canal / Pagamento
                  </label>
                  <select
                    value={canal}
                    onChange={(e) => setCanal(e.target.value)}
                    className="input-field w-full rounded-xl px-3 py-2 text-xs"
                  >
                    {SALES_CHANNEL_LIST.map((ch) => (
                      <option key={ch.id} value={ch.id}>
                        {ch.nome}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* DESCONTO GERAL + FRETE */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                <div className="rounded-xl border border-[var(--border-subtle)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    <span>Desconto geral</span>
                    <div className="inline-flex rounded-md border border-[var(--border-subtle)] overflow-hidden text-[10px]">
                      <button
                        type="button"
                        onClick={() => setDescontoGeralTipo('valor')}
                        className={`px-1.5 py-0.5 font-semibold cursor-pointer ${
                          descontoGeralTipo === 'valor'
                            ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                            : 'text-slate-500'
                        }`}
                      >
                        R$
                      </button>
                      <button
                        type="button"
                        onClick={() => setDescontoGeralTipo('pct')}
                        className={`px-1.5 py-0.5 font-semibold cursor-pointer ${
                          descontoGeralTipo === 'pct'
                            ? 'bg-slate-800 text-white dark:bg-slate-200 dark:text-slate-900'
                            : 'text-slate-500'
                        }`}
                      >
                        %
                      </button>
                    </div>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={descontoGeralValor}
                    onChange={(e) => setDescontoGeralValor(parseFloat(e.target.value) || 0)}
                    className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>

                <div className="rounded-xl border border-[var(--border-subtle)] p-2.5 space-y-1.5">
                  <div className="flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
                    <span>Frete (R$)</span>
                    <label className="inline-flex items-center gap-1 text-[10px] text-slate-500 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={incluirFreteNoTotal}
                        onChange={(e) => setIncluirFreteNoTotal(e.target.checked)}
                        className="rounded"
                      />
                      <span>Somar no total</span>
                    </label>
                  </div>
                  <input
                    type="number"
                    step="0.01"
                    min={0}
                    value={freteValor}
                    onChange={(e) => setFreteValor(parseFloat(e.target.value) || 0)}
                    className="input-field w-full rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
                  />
                </div>
              </div>

              {/* CONSIDERAÇÕES GERAIS */}
              <div>
                <label className="block text-[11px] font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Considerações Gerais (aparece no PDF e na imagem)
                </label>
                <textarea
                  rows={3}
                  value={consideracoes}
                  onChange={(e) => setConsideracoes(e.target.value)}
                  placeholder="Condições de pagamento, sinal de 50%, observações técnicas..."
                  className="input-field w-full rounded-xl px-3 py-2 text-xs resize-none"
                />
              </div>

              {/* RESUMO INTERNO */}
              <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border-subtle)] p-3.5 flex items-center justify-between text-xs tabular-nums">
                <div>
                  <div className="text-[11px] text-slate-500">Total da Proposta</div>
                  <div className="text-base font-bold text-slate-900 dark:text-slate-50">
                    {formatCurrency(totals.totalFinal)}
                  </div>
                </div>
                {totals.custoTotal > 0 && (
                  <div className="text-right">
                    <div className="text-[11px] text-slate-500">Lucro Estimado (interno)</div>
                    <div
                      className={`text-sm font-bold ${
                        totals.lucroEstimado >= 0
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-rose-600 dark:text-rose-400'
                      }`}
                    >
                      {formatCurrency(totals.lucroEstimado)}
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* COLUNA DIREITA: PRÉVIA DO PDF EM TEMPO REAL (CORES SUAVES E SÉRIAS) */}
          <div className="lg:col-span-6 bg-slate-100/90 dark:bg-slate-950/70 flex flex-col min-h-0">
            <div className="px-4 py-2.5 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-2 shrink-0">
              <div className="flex items-center gap-2 text-xs">
                <span className="font-semibold text-slate-700 dark:text-slate-200">
                  Prévia da Proposta
                </span>
                <span className="text-[11px] text-slate-400">· Atualiza em tempo real</span>
              </div>

              {/* SELETOR DE PALETA SÓBRIA PARA O DOCUMENTO */}
              <div className="flex items-center gap-1.5">
                <span className="text-[11px] text-slate-400 mr-1">Estilo:</span>
                {PROPOSAL_THEME_LIST.map((t) => {
                  const active = temaCor === t.id;
                  return (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setTemaCor(t.id)}
                      className={`px-2 py-1 rounded-lg text-[11px] font-medium inline-flex items-center gap-1.5 border transition-colors cursor-pointer ${
                        active
                          ? 'border-slate-400 dark:border-slate-500 bg-slate-100 dark:bg-slate-800 text-slate-900 dark:text-slate-100'
                          : 'border-transparent text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800/60'
                      }`}
                    >
                      <span
                        className="w-2.5 h-2.5 rounded-full"
                        style={{ backgroundColor: t.accent }}
                      />
                      <span>{t.label}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* FOLHA A4 VISUAL */}
            <div className="flex-1 overflow-y-auto p-4 sm:p-6 flex justify-center">
              <div className="w-full max-w-[540px] bg-white text-slate-900 rounded-md shadow-lg border border-slate-200 overflow-hidden flex flex-col min-h-[740px]">
                {/* Barra superior sóbria */}
                <div className="h-1.5 w-full shrink-0" style={{ backgroundColor: palette.accent }} />

                <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
                  <div className="space-y-5">
                    {/* Cabeçalho */}
                    <div className="flex items-start justify-between gap-4">
                      <div className="flex items-center gap-3">
                        <img
                          src={MAVES_LOGO_URL}
                          alt="Maves Studio 3D"
                          className="w-12 h-12 rounded-full object-cover ring-1 ring-slate-200 shrink-0"
                        />
                        <div>
                          <div className="text-sm font-bold text-slate-900 leading-tight">
                            {issuer.nome || 'Maves Studio 3D'}
                          </div>
                          {issuer.subtitulo && (
                            <div className="text-[10px] text-slate-500 mt-0.5">
                              {issuer.subtitulo}
                            </div>
                          )}
                          {(issuer.telefone || issuer.email) && (
                            <div className="text-[10px] text-slate-600 mt-0.5">
                              {[issuer.telefone, issuer.email].filter(Boolean).join(' · ')}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="text-right shrink-0">
                        <div
                          className="text-[11px] font-bold tracking-wider uppercase"
                          style={{ color: palette.headingText }}
                        >
                          ORÇAMENTO
                        </div>
                        {codigoORC && (
                          <div className="font-code text-[11px] font-semibold text-slate-800 mt-0.5">
                            {codigoORC}
                          </div>
                        )}
                        <div className="text-[10px] text-slate-500 mt-1 tabular-nums">
                          Emissão {proposalDoc.dataEmissao}
                        </div>
                        <div className="text-[10px] text-slate-500 tabular-nums">
                          Validade {dataValidade}
                        </div>
                      </div>
                    </div>

                    {/* Cliente */}
                    <div className="space-y-1.5">
                      <div
                        className="text-[10px] font-bold tracking-wider uppercase pb-1 border-b"
                        style={{
                          color: palette.headingText,
                          borderColor: palette.accentBorder,
                        }}
                      >
                        Cliente
                      </div>
                      <div className="grid grid-cols-3 gap-2 pt-1 text-[10px]">
                        <div>
                          <div className="text-[9px] uppercase text-slate-400 font-semibold">
                            Nome
                          </div>
                          <div className="font-semibold text-slate-800 truncate">
                            {clienteNome || 'A definir'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400 font-semibold">
                            Telefone
                          </div>
                          <div className="text-slate-600 truncate">
                            {clienteTelefone || '—'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400 font-semibold">
                            E-mail
                          </div>
                          <div className="text-slate-600 truncate">
                            {clienteEmail || '—'}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Itens */}
                    <div className="space-y-1.5">
                      <div
                        className="text-[10px] font-bold tracking-wider uppercase pb-1 border-b"
                        style={{
                          color: palette.headingText,
                          borderColor: palette.accentBorder,
                        }}
                      >
                        Itens do Orçamento
                      </div>

                      <table className="w-full text-[10px] border-collapse">
                        <thead>
                          <tr
                            className="text-slate-500 uppercase text-[9px]"
                            style={{ backgroundColor: palette.accentSoft }}
                          >
                            <th className="py-1.5 px-2 text-left font-semibold w-7">#</th>
                            <th className="py-1.5 px-2 text-left font-semibold">Descrição</th>
                            <th className="py-1.5 px-2 text-center font-semibold w-10">Qtd</th>
                            <th className="py-1.5 px-2 text-right font-semibold w-20">
                              Valor Unit.
                            </th>
                            <th className="py-1.5 px-2 text-right font-semibold w-24">
                              Valor Total
                            </th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-100">
                          {itens.map((it, idx) => {
                            const sub = computeItemSubtotal(it);
                            return (
                              <tr key={it.id}>
                                <td className="py-2 px-2 font-code text-slate-400 align-top">
                                  {String(idx + 1).padStart(2, '0')}
                                </td>
                                <td className="py-2 px-2 align-top">
                                  <div className="font-semibold text-slate-900">
                                    {it.nome || `Item ${idx + 1}`}
                                  </div>
                                  {it.descricao && (
                                    <div className="text-[9px] text-slate-500 mt-0.5 leading-snug">
                                      {it.descricao}
                                    </div>
                                  )}
                                  {it.descontoValor > 0 && (
                                    <div className="text-[9px] text-teal-700 font-medium mt-0.5">
                                      Desconto:{' '}
                                      {it.descontoTipo === 'pct'
                                        ? `${it.descontoValor}%`
                                        : formatCurrency(it.descontoValor)}
                                    </div>
                                  )}
                                </td>
                                <td className="py-2 px-2 text-center text-slate-700 tabular-nums align-top">
                                  {it.quantidade}
                                </td>
                                <td className="py-2 px-2 text-right text-slate-700 tabular-nums align-top whitespace-nowrap">
                                  {formatCurrency(it.precoUnit)}
                                </td>
                                <td className="py-2 px-2 text-right font-bold text-slate-900 tabular-nums align-top whitespace-nowrap">
                                  {formatCurrency(sub)}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>

                      {/* Totais */}
                      <div className="pt-2 flex flex-col items-end gap-1 text-[10px] tabular-nums">
                        {(totals.descontoGeral > 0 ||
                          (freteValor > 0 && incluirFreteNoTotal)) && (
                          <div className="flex justify-between w-52 text-slate-500">
                            <span>Subtotal</span>
                            <span className="font-medium text-slate-700">
                              {formatCurrency(totals.subtotalItens)}
                            </span>
                          </div>
                        )}
                        {totals.descontoGeral > 0 && (
                          <div className="flex justify-between w-52 text-teal-700">
                            <span>Desconto</span>
                            <span className="font-semibold">
                              - {formatCurrency(totals.descontoGeral)}
                            </span>
                          </div>
                        )}
                        {freteValor > 0 && (
                          <div className="flex justify-between w-52 text-slate-500">
                            <span>{incluirFreteNoTotal ? 'Frete' : 'Frete (informativo)'}</span>
                            <span className="font-medium text-slate-700">
                              {formatCurrency(freteValor)}
                            </span>
                          </div>
                        )}

                        <div
                          className="mt-1.5 w-60 rounded-r-md px-3 py-2 flex items-center justify-between border-l-[3px]"
                          style={{
                            backgroundColor: palette.accentSoft,
                            borderLeftColor: palette.accent,
                          }}
                        >
                          <span className="text-[9px] font-bold uppercase tracking-wider text-slate-600">
                            Total
                          </span>
                          <span
                            className="text-base font-bold tabular-nums"
                            style={{ color: palette.totalText }}
                          >
                            {formatCurrency(totals.totalFinal)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Entrega & Condições */}
                    <div className="space-y-1.5">
                      <div
                        className="text-[10px] font-bold tracking-wider uppercase pb-1 border-b"
                        style={{
                          color: palette.headingText,
                          borderColor: palette.accentBorder,
                        }}
                      >
                        Entrega & Condições
                      </div>
                      <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 pt-1 text-[10px]">
                        <div>
                          <div className="text-[9px] uppercase text-slate-400 font-semibold">
                            Envio
                          </div>
                          <div className="font-medium text-slate-800">{formaEnvio}</div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400 font-semibold">
                            Previsão
                          </div>
                          <div className="font-medium text-slate-800">
                            {previsaoEntrega || 'A combinar'}
                          </div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400 font-semibold">
                            Validade
                          </div>
                          <div className="font-medium text-slate-800">{validadeDias} dias</div>
                        </div>
                        <div>
                          <div className="text-[9px] uppercase text-slate-400 font-semibold">
                            Pagamento
                          </div>
                          <div className="font-medium text-slate-800">
                            {getChannelSpec(canal).nomeCurto}
                          </div>
                        </div>
                      </div>
                    </div>

                    {/* Considerações */}
                    {consideracoes.trim() && (
                      <div className="space-y-1">
                        <div
                          className="text-[10px] font-bold tracking-wider uppercase pb-1 border-b border-slate-200"
                          style={{ color: palette.headingText }}
                        >
                          Considerações Gerais
                        </div>
                        <p className="text-[10px] text-slate-600 whitespace-pre-line leading-relaxed pt-1">
                          {consideracoes}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Rodapé da folha */}
                  <div className="pt-4 border-t border-slate-200 flex items-end justify-between gap-4 text-[10px]">
                    <div>
                      <div className="font-semibold text-slate-800">
                        Obrigado pela preferência.
                      </div>
                      <div className="text-[9px] text-slate-500">
                        Estamos à disposição para ajustes e dúvidas sobre esta proposta.
                      </div>
                    </div>
                    <div className="text-right shrink-0">
                      <div className="font-semibold text-slate-800">
                        {issuer.nome || 'Maves Studio 3D'}
                      </div>
                      <div className="text-[9px] text-slate-500">
                        {[issuer.telefone, issuer.email].filter(Boolean).join(' · ') ||
                          'Impressão 3D Profissional'}
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* RODAPÉ DO MODAL */}
        <div className="px-5 py-3 border-t border-[var(--border-subtle)] bg-[var(--bg-surface)] flex flex-wrap items-center justify-between gap-3 shrink-0">
          <div className="text-[11px] text-slate-500 dark:text-slate-400 inline-flex items-center gap-1.5">
            <Download className="w-3.5 h-3.5" />
            <span>Você pode baixar o PDF/Imagem antes ou depois de salvar o orçamento.</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={handleSaveQuote}
              className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{initialQuote ? 'Salvar Alterações' : 'Salvar Orçamento'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
