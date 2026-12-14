import React, { useMemo, useState } from 'react';
import {
  Archive,
  Calculator,
  Copy,
  FilePlus2,
  FolderPlus,
  Layers,
  Plus,
  RotateCcw,
  Save,
  ShoppingBag,
  Trash2,
  X,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import {
  buildCalculatorWhatsAppText,
  calculateComboSummary,
  calculatePricing,
  formatCurrency,
  formatHoursToHM,
  getPrinterSpec,
  PAINTING_PRESETS,
  SALES_CHANNEL_LIST,
} from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { ComboItem, ModeloConfig, Orcamento } from '../types/erp';

const LOT_SHORTCUTS = [1, 5, 10, 20, 50];

export const CalculadoraPage: React.FC = () => {
  const {
    data,
    impressoras,
    addImpressora,
    calcDraft,
    setCalcDraft,
    resetCalcDraft,
    comboItems,
    setComboItems,
    addOrcamento,
    saveModelo,
    loadModeloToCalculator,
    setActiveTab,
    notify,
  } = useErp();

  const [selectedFilId, setSelectedFilId] = useState<string>('');
  const [addMassaG, setAddMassaG] = useState<number>(20);
  const [selectedMatId, setSelectedMatId] = useState<string>('');
  const [addMatQtd, setAddMatQtd] = useState<number>(1);

  // Modais leves para salvar modelo e finalizar combo (evitando window.prompt)
  const [showSaveModelModal, setShowSaveModelModal] = useState(false);
  const [modelNameInput, setModelNameInput] = useState('');
  const [showComboModal, setShowComboModal] = useState(false);
  const [comboClientInput, setComboClientInput] = useState('');
  const [showClearConfirm, setShowClearConfirm] = useState(false);

  // Modal rápido para cadastrar nova impressora direto na calculadora
  const [showAddPrinterModal, setShowAddPrinterModal] = useState(false);
  const [newPrinterNome, setNewPrinterNome] = useState('');
  const [newPrinterWatts, setNewPrinterWatts] = useState<number>(150);
  const [newPrinterValor, setNewPrinterValor] = useState<number>(0);
  const [newPrinterVida, setNewPrinterVida] = useState<number>(5000);

  const activeFilId = selectedFilId || data.estoque[0]?.id || '';
  const activeMatId = selectedMatId || data.materiaisDiretos[0]?.id || '';

  const result = useMemo(
    () =>
      calculatePricing({
        qtd: calcDraft.qtd,
        horas: calcDraft.horas,
        minutos: calcDraft.minutos,
        impressora: calcDraft.impressora,
        perda: calcDraft.perda,
        tarifa: calcDraft.tarifa,
        acabamentoMin: calcDraft.acabamentoMin,
        valorHora: calcDraft.valorHora,
        taxaPinturaUnit: calcDraft.taxaPintura,
        canal: calcDraft.canal,
        margem: calcDraft.margem,
        filamentos: calcDraft.filamentos,
        materiais: calcDraft.materiais,
        estoque: data.estoque,
        impressoras,
      }),
    [calcDraft, data.estoque, impressoras]
  );

  const comboSummary = useMemo(
    () => calculateComboSummary(comboItems, calcDraft.canal, calcDraft.margem, impressoras),
    [comboItems, calcDraft.canal, calcDraft.margem, impressoras]
  );

  const buildCurrentModelConfig = (): ModeloConfig => {
    const filamentosSnapshot = calcDraft.filamentos.map((f) => {
      const est = data.estoque.find((item) => item.id === f.filamentoId) || {
        material: 'PETG',
        cor: 'Cor',
        corHex: '#F97316',
        precoKg: 69.9,
      };
      return {
        filamentoId: f.filamentoId,
        nome: `${est.material} ${est.cor}`,
        corHex: est.corHex,
        massaG: f.massaG,
        precoKg: est.precoKg,
        custo: (f.massaG / 1000) * est.precoKg * (1 + calcDraft.perda / 100),
      };
    });

    return {
      nomePeca: calcDraft.nome,
      quantidade: calcDraft.qtd,
      horas: calcDraft.horas,
      minutos: calcDraft.minutos,
      impressora: calcDraft.impressora,
      perda: calcDraft.perda,
      tarifa: calcDraft.tarifa,
      acabamentoMin: calcDraft.acabamentoMin,
      valorHora: calcDraft.valorHora,
      tipoPintura: calcDraft.tipoPintura,
      taxaPintura: calcDraft.taxaPintura,
      canal: calcDraft.canal,
      margem: calcDraft.margem,
      filamentos: filamentosSnapshot,
      materiais: calcDraft.materiais.map((m) => ({ ...m })),
    };
  };

  const handleAddFilament = () => {
    if (!activeFilId || addMassaG <= 0) {
      notify('Selecione um filamento e informe uma massa válida.', 'warning');
      return;
    }
    setCalcDraft((prev) => {
      const exists = prev.filamentos.find((f) => f.filamentoId === activeFilId);
      if (exists) {
        return {
          ...prev,
          filamentos: prev.filamentos.map((f) =>
            f.filamentoId === activeFilId ? { ...f, massaG: f.massaG + addMassaG } : f
          ),
        };
      }
      return {
        ...prev,
        filamentos: [...prev.filamentos, { filamentoId: activeFilId, massaG: addMassaG }],
      };
    });
  };

  const handleUpdateFilamentMass = (filId: string, massaG: number) => {
    setCalcDraft((prev) => ({
      ...prev,
      filamentos: prev.filamentos.map((f) =>
        f.filamentoId === filId ? { ...f, massaG: Math.max(0, massaG) } : f
      ),
    }));
  };

  const handleRemoveFilament = (filId: string) => {
    setCalcDraft((prev) => ({
      ...prev,
      filamentos: prev.filamentos.filter((f) => f.filamentoId !== filId),
    }));
  };

  const handleAddMaterial = () => {
    const mat = data.materiaisDiretos.find((m) => m.id === activeMatId);
    if (!mat || addMatQtd <= 0) return;
    setCalcDraft((prev) => {
      const exists = prev.materiais.find((m) => m.materialId === mat.id);
      if (exists) {
        return {
          ...prev,
          materiais: prev.materiais.map((m) =>
            m.materialId === mat.id ? { ...m, qtd: m.qtd + addMatQtd } : m
          ),
        };
      }
      return {
        ...prev,
        materiais: [
          ...prev.materiais,
          {
            materialId: mat.id,
            nome: mat.nome,
            qtd: addMatQtd,
            custoUnitario: mat.custoUnitario,
          },
        ],
      };
    });
  };

  const handleRemoveMaterial = (matId: string) => {
    setCalcDraft((prev) => ({
      ...prev,
      materiais: prev.materiais.filter((m) => m.materialId !== matId),
    }));
  };

  const handleCopyWhatsApp = async () => {
    const text = buildCalculatorWhatsAppText({
      nome: calcDraft.nome,
      cliente: calcDraft.cliente,
      horas: calcDraft.horas,
      minutos: calcDraft.minutos,
      filamentos: calcDraft.filamentos,
      materiais: calcDraft.materiais,
      estoque: data.estoque,
      result,
    });
    try {
      await navigator.clipboard.writeText(text);
      notify('Proposta formatada copiada para o WhatsApp.');
    } catch {
      notify('Não foi possível acessar a área de transferência.', 'error');
    }
  };

  const handleSaveAsQuote = () => {
    if (calcDraft.filamentos.length === 0) {
      notify('Adicione pelo menos um filamento antes de salvar o orçamento.', 'warning');
      return;
    }
    const printer = getPrinterSpec(calcDraft.impressora, impressoras);
    const config = buildCurrentModelConfig();
    const novoOrc: Orcamento = {
      id: 'orc-' + Date.now(),
      codigoORC: `ORC-${new Date().getFullYear()}-${String(data.orcamentos.length + 1).padStart(
        3,
        '0'
      )}`,
      data: new Date().toLocaleDateString('pt-BR'),
      nomePeca: calcDraft.nome.trim() || 'Novo Projeto 3D',
      cliente: calcDraft.cliente.trim() || 'Cliente Particular',
      quantidade: result.qtd,
      filamentosUsados: config.filamentos,
      impressora: printer.nome,
      canal: calcDraft.canal,
      massaUnitG: result.massaUnit,
      massaTotalG: result.massaTotal,
      tempoUnitH: result.tempoUnitH,
      tempoTotalH: result.tempoTotalH,
      custoTotal: result.cBaseTotal,
      custoUnit: result.cBaseUnit,
      precoSugeridoTotal: result.precoSugeridoTotal,
      precoSugeridoUnit: result.precoSugeridoUnit,
      precoRealTotal: result.precoSugeridoTotal,
      precoRealUnit: result.precoSugeridoUnit,
      materiaisUsados: calcDraft.materiais.map((m) => ({
        nome: m.nome,
        qtd: m.qtd,
        custoUnitario: m.custoUnitario,
      })),
      status: 'aberto',
      opGeradaId: null,
    };
    addOrcamento(novoOrc);
    setActiveTab('orcamentos');
  };

  const handleOpenSaveModel = () => {
    if (calcDraft.filamentos.length === 0) {
      notify('Adicione ao menos um filamento para salvar o modelo.', 'warning');
      return;
    }
    setModelNameInput(calcDraft.nome.trim() || '');
    setShowSaveModelModal(true);
  };

  const handleConfirmSaveModel = (e: React.FormEvent) => {
    e.preventDefault();
    if (!modelNameInput.trim()) return;
    saveModelo(modelNameInput.trim(), buildCurrentModelConfig());
    setShowSaveModelModal(false);
    setModelNameInput('');
  };

  const handleAddCurrentToCombo = () => {
    if (calcDraft.filamentos.length === 0) {
      notify('Adicione filamentos antes de incluir o item no combo.', 'warning');
      return;
    }
    const config = buildCurrentModelConfig();
    const item: ComboItem = {
      id: 'combo-item-' + Date.now(),
      modeloId: null,
      nomeModelo: config.nomePeca || 'Item Personalizado',
      nomePeca: config.nomePeca || 'Item 3D',
      quantidade: config.quantidade,
      config,
    };
    setComboItems((prev) => [...prev, item]);
    notify(`"${item.nomePeca}" adicionado ao orçamento combo.`);
  };

  const handleConfirmSaveCombo = (e: React.FormEvent) => {
    e.preventDefault();
    if (comboItems.length === 0 || !comboClientInput.trim()) return;
    const nomesItens = comboItems.map((i) => `${i.quantidade}x ${i.nomePeca}`).join(' + ');
    const totalUn = Math.max(1, comboSummary.totalUnidades);

    const novoOrc: Orcamento = {
      id: 'orc-' + Date.now(),
      codigoORC: `ORC-${new Date().getFullYear()}-${String(data.orcamentos.length + 1).padStart(
        3,
        '0'
      )}`,
      data: new Date().toLocaleDateString('pt-BR'),
      nomePeca: `Combo: ${nomesItens}`,
      cliente: comboClientInput.trim(),
      quantidade: totalUn,
      isCombo: true,
      itensCombo: JSON.parse(JSON.stringify(comboItems)),
      filamentosUsados: [],
      impressora: 'Combo Multi-Item',
      canal: calcDraft.canal,
      massaTotalG: comboSummary.totalMassa,
      massaUnitG: comboSummary.totalMassa / totalUn,
      tempoTotalH: comboSummary.totalTempoH,
      tempoUnitH: comboSummary.totalTempoH / totalUn,
      custoTotal: comboSummary.totalCusto,
      custoUnit: comboSummary.totalCusto / totalUn,
      precoSugeridoTotal: comboSummary.precoSugeridoTotal,
      precoSugeridoUnit: comboSummary.precoSugeridoTotal / totalUn,
      precoRealTotal: comboSummary.precoSugeridoTotal,
      precoRealUnit: comboSummary.precoSugeridoTotal / totalUn,
      materiaisUsados: [],
      status: 'aberto',
      opGeradaId: null,
    };

    addOrcamento(novoOrc);
    setComboItems([]);
    setComboClientInput('');
    setShowComboModal(false);
    setActiveTab('orcamentos');
  };

  return (
    <div className="space-y-6">
      {/* HEADER */}
      <header className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Calculator className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Composição de Preços
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Calcule custos industriais reais com multi-filamento, desgaste de máquina, insumos e taxas de canal.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => setShowClearConfirm(true)}
            className="px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Zerar</span>
          </button>
          <button
            type="button"
            onClick={handleCopyWhatsApp}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border border-emerald-200 dark:border-emerald-900/60 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-700 dark:text-emerald-300 hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Copy className="w-3.5 h-3.5" />
            <span>Copiar WhatsApp</span>
          </button>
          <button
            type="button"
            onClick={handleSaveAsQuote}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            <span>Salvar em Orçamentos</span>
          </button>
        </div>
      </header>

      {/* BARRA RÁPIDA: MODELOS REUTILIZÁVEIS + COMBO */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
        <div className="lg:col-span-7 surface-card rounded-2xl p-4 flex flex-col sm:flex-row sm:items-center gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200 shrink-0">
            <Archive className="w-4 h-4 text-[var(--brand-primary)]" />
            <span>Modelos ({data.catalogoProdutos.length})</span>
          </div>
          <select
            value=""
            onChange={(e) => {
              if (e.target.value) loadModeloToCalculator(e.target.value);
            }}
            className="input-field flex-1 rounded-xl px-3 py-2 text-xs"
            aria-label="Carregar modelo salvo"
          >
            <option value="">Carregar modelo reutilizável...</option>
            {data.catalogoProdutos.map((m) => {
              const g = (m.config?.filamentos || []).reduce((a, f) => a + (f.massaG || 0), 0);
              return (
                <option key={m.id} value={m.id}>
                  {m.nomeModelo} ({m.config?.quantidade || 1} un · {g}g)
                </option>
              );
            })}
          </select>
          <button
            type="button"
            onClick={handleOpenSaveModel}
            className="px-3.5 py-2 rounded-xl text-xs font-medium border border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-primary)] hover:opacity-90 inline-flex items-center justify-center gap-1.5 whitespace-nowrap cursor-pointer"
          >
            <Save className="w-3.5 h-3.5" />
            <span>Salvar Modelo</span>
          </button>
        </div>

        <div className="lg:col-span-5 surface-card rounded-2xl p-4 flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex items-center gap-2 text-xs font-semibold text-slate-700 dark:text-slate-200">
            <ShoppingBag className="w-4 h-4 text-[var(--brand-primary)]" />
            <span>Combo ({comboItems.length})</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={handleAddCurrentToCombo}
              className="px-3 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
            >
              <FolderPlus className="w-3.5 h-3.5" />
              <span>Adicionar ao Combo</span>
            </button>
            <button
              type="button"
              disabled={comboItems.length === 0}
              onClick={() => {
                setComboClientInput(calcDraft.cliente || '');
                setShowComboModal(true);
              }}
              className="btn-brand px-3.5 py-2 rounded-xl text-xs font-semibold disabled:opacity-40 cursor-pointer"
            >
              Salvar Combo
            </button>
          </div>
        </div>
      </div>

      {/* CONTEÚDO PRINCIPAL 2 COLUNAS */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* COLUNA ESQUERDA: PARÂMETROS */}
        <div className="lg:col-span-7 space-y-5">
          {/* 1. IDENTIFICAÇÃO, LOTE E TEMPO */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                01. Lote e Tempo de Impressão
              </h2>
              <span className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                {formatHoursToHM(result.tempoUnitH)} / un
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nome da Peça / Projeto
                </label>
                <input
                  type="text"
                  value={calcDraft.nome}
                  onChange={(e) => setCalcDraft((p) => ({ ...p, nome: e.target.value }))}
                  placeholder="Ex: Mini Jesus 4 cm"
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Cliente / Origem
                </label>
                <input
                  type="text"
                  value={calcDraft.cliente}
                  onChange={(e) => setCalcDraft((p) => ({ ...p, cliente: e.target.value }))}
                  placeholder="Ex: Aline Igreja / Particular"
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
              <div className="sm:col-span-5">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Quantidade no Lote
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={1}
                    value={calcDraft.qtd}
                    onChange={(e) =>
                      setCalcDraft((p) => ({
                        ...p,
                        qtd: Math.max(1, parseInt(e.target.value, 10) || 1),
                      }))
                    }
                    className="input-field w-20 rounded-xl px-3 py-2 text-xs font-semibold tabular-nums text-center"
                  />
                  <div className="flex items-center gap-1 flex-wrap">
                    {LOT_SHORTCUTS.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => setCalcDraft((p) => ({ ...p, qtd: n }))}
                        className={`px-2 py-1.5 rounded-lg text-[11px] font-medium tabular-nums transition-colors cursor-pointer ${
                          calcDraft.qtd === n
                            ? 'bg-[var(--brand-primary)] text-white'
                            : 'bg-slate-100 dark:bg-slate-800 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700'
                        }`}
                      >
                        {n}x
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div className="sm:col-span-3">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tempo Total (Horas)
                </label>
                <input
                  type="number"
                  min={0}
                  value={calcDraft.horas}
                  onChange={(e) =>
                    setCalcDraft((p) => ({
                      ...p,
                      horas: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>

              <div className="sm:col-span-4">
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tempo Total (Minutos)
                </label>
                <input
                  type="number"
                  min={0}
                  max={59}
                  value={calcDraft.minutos}
                  onChange={(e) =>
                    setCalcDraft((p) => ({
                      ...p,
                      minutos: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>
          </section>

          {/* 2. FILAMENTOS & MÁQUINA */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                02. Impressora e Multi-Filamento
              </h2>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                {result.massaTotal.toFixed(0)}g · {formatCurrency(result.cMaterialTotal)}
              </span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Impressora
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      setNewPrinterNome('');
                      setNewPrinterWatts(150);
                      setNewPrinterValor(0);
                      setNewPrinterVida(5000);
                      setShowAddPrinterModal(true);
                    }}
                    className="text-[11px] font-semibold text-[var(--brand-primary)] hover:underline inline-flex items-center gap-0.5 cursor-pointer"
                  >
                    <Plus className="w-3 h-3" />
                    <span>Nova</span>
                  </button>
                </div>
                <select
                  value={calcDraft.impressora}
                  onChange={(e) => setCalcDraft((p) => ({ ...p, impressora: e.target.value }))}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                >
                  {impressoras.map((pr) => (
                    <option key={pr.id} value={pr.id}>
                      {pr.nome} ({pr.potenciaW}W · R$ {(pr.depreciacaoHora || 0).toFixed(2)}/h)
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Perda / Purga (%)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.5"
                  value={calcDraft.perda}
                  onChange={(e) =>
                    setCalcDraft((p) => ({ ...p, perda: Math.max(0, parseFloat(e.target.value) || 0) }))
                  }
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Tarifa CPFL (R$/kWh)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.01"
                  value={calcDraft.tarifa}
                  onChange={(e) =>
                    setCalcDraft((p) => ({ ...p, tarifa: Math.max(0, parseFloat(e.target.value) || 0) }))
                  }
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            {/* ADICIONAR FILAMENTO */}
            <div className="pt-1 flex flex-col sm:flex-row gap-2">
              <select
                value={activeFilId}
                onChange={(e) => setSelectedFilId(e.target.value)}
                className="input-field flex-1 rounded-xl px-3 py-2 text-xs"
                aria-label="Selecionar filamento do estoque"
              >
                {data.estoque.length === 0 ? (
                  <option value="">Cadastre filamentos no Inventário primeiro</option>
                ) : (
                  data.estoque.map((f) => (
                    <option key={f.id} value={f.id}>
                      {f.material} {f.cor} — {formatCurrency(f.precoKg)}/kg (Saldo: {f.pesoAtualG}g)
                    </option>
                  ))
                )}
              </select>
              <div className="flex items-center gap-2">
                <div className="relative w-24">
                  <input
                    type="number"
                    min={1}
                    value={addMassaG}
                    onChange={(e) => setAddMassaG(Math.max(1, parseFloat(e.target.value) || 0))}
                    className="input-field w-full rounded-xl pl-3 pr-7 py-2 text-xs tabular-nums"
                  />
                  <span className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-slate-400">
                    g
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleAddFilament}
                  disabled={data.estoque.length === 0}
                  className="btn-brand px-3.5 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar Cor</span>
                </button>
              </div>
            </div>

            {/* LISTA DE FILAMENTOS NO PROJETO */}
            {calcDraft.filamentos.length === 0 ? (
              <div className="py-4 px-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-xs text-slate-500 dark:text-slate-400 flex items-center gap-2">
                <Layers className="w-4 h-4 text-slate-400 shrink-0" />
                <span>Nenhum filamento adicionado ao cálculo ainda.</span>
              </div>
            ) : (
              <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                {calcDraft.filamentos.map((f) => {
                  const est = data.estoque.find((item) => item.id === f.filamentoId) || {
                    material: 'PETG',
                    cor: 'Filamento',
                    corHex: '#F97316',
                    precoKg: 69.9,
                  };
                  const itemCost =
                    (f.massaG / 1000) * est.precoKg * (1 + calcDraft.perda / 100);
                  return (
                    <div
                      key={f.filamentoId}
                      className="py-2.5 flex flex-wrap items-center justify-between gap-3 text-xs"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-4 h-4 rounded-full border border-slate-300 dark:border-slate-600 shrink-0"
                          style={{ backgroundColor: est.corHex }}
                        />
                        <span className="font-medium text-slate-800 dark:text-slate-100">
                          {est.material} {est.cor}
                        </span>
                        <span className="text-slate-400 tabular-nums">
                          {formatCurrency(est.precoKg)}/kg
                        </span>
                      </div>
                      <div className="flex items-center gap-3">
                        <div className="flex items-center gap-1">
                          <input
                            type="number"
                            min={0}
                            value={f.massaG}
                            onChange={(e) =>
                              handleUpdateFilamentMass(
                                f.filamentoId,
                                parseFloat(e.target.value) || 0
                              )
                            }
                            className="input-field w-20 rounded-lg px-2 py-1 text-xs text-center tabular-nums"
                          />
                          <span className="text-slate-400">g</span>
                        </div>
                        <span className="font-semibold text-emerald-600 dark:text-emerald-400 tabular-nums w-20 text-right">
                          {formatCurrency(itemCost)}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleRemoveFilament(f.filamentoId)}
                          className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                          aria-label="Remover filamento"
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* 3. MATERIAIS DIRETOS POR UNIDADE */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                03. Materiais Diretos (por unidade)
              </h2>
              <span className="text-xs font-medium text-slate-600 dark:text-slate-300 tabular-nums">
                Unit: {formatCurrency(result.cMatDiretosUnit)}
              </span>
            </div>

            <div className="flex flex-col sm:flex-row gap-2">
              <select
                value={activeMatId}
                onChange={(e) => setSelectedMatId(e.target.value)}
                className="input-field flex-1 rounded-xl px-3 py-2 text-xs"
                aria-label="Selecionar material direto"
              >
                {data.materiaisDiretos.length === 0 ? (
                  <option value="">Cadastre insumos em Inventário</option>
                ) : (
                  data.materiaisDiretos.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.nome} ({formatCurrency(m.custoUnitario)}/un)
                    </option>
                  ))
                )}
              </select>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={1}
                  value={addMatQtd}
                  onChange={(e) => setAddMatQtd(Math.max(1, parseInt(e.target.value, 10) || 1))}
                  className="input-field w-16 rounded-xl px-2 py-2 text-xs text-center tabular-nums"
                />
                <button
                  type="button"
                  onClick={handleAddMaterial}
                  disabled={data.materiaisDiretos.length === 0}
                  className="px-3.5 py-2 rounded-xl text-xs font-semibold border border-[var(--border-subtle)] text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] inline-flex items-center gap-1 whitespace-nowrap cursor-pointer disabled:opacity-40"
                >
                  <Plus className="w-3.5 h-3.5" />
                  <span>Adicionar</span>
                </button>
              </div>
            </div>

            {calcDraft.materiais.length > 0 && (
              <div className="divide-y divide-[var(--border-subtle)] border-t border-[var(--border-subtle)]">
                {calcDraft.materiais.map((m) => (
                  <div
                    key={m.materialId}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <span className="font-semibold text-[var(--brand-primary)] tabular-nums">
                        {m.qtd}x
                      </span>{' '}
                      <span className="text-slate-800 dark:text-slate-100">{m.nome}</span>
                      <span className="text-slate-400 ml-1.5 tabular-nums">
                        ({formatCurrency(m.custoUnitario)}/un)
                      </span>
                    </div>
                    <div className="flex items-center gap-3 shrink-0">
                      <span className="font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {formatCurrency(m.qtd * m.custoUnitario)}
                      </span>
                      <button
                        type="button"
                        onClick={() => handleRemoveMaterial(m.materialId)}
                        className="p-1 text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                        aria-label="Remover material"
                      >
                        <X className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>

          {/* 4. MÃO DE OBRA, PINTURA E CANAL */}
          <section className="surface-card rounded-2xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
              <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                04. Acabamento, Pintura e Canal de Venda
              </h2>
              <span className="text-xs text-slate-400">Fator de segurança: 1.07x</span>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Acabamento / Montagem por Peça (min)
                </label>
                <input
                  type="number"
                  min={0}
                  value={calcDraft.acabamentoMin}
                  onChange={(e) =>
                    setCalcDraft((p) => ({
                      ...p,
                      acabamentoMin: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Hora Técnica (R$/h)
                </label>
                <input
                  type="number"
                  min={0}
                  value={calcDraft.valorHora}
                  onChange={(e) =>
                    setCalcDraft((p) => ({
                      ...p,
                      valorHora: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Taxa de Pintura por Peça
                </label>
                <select
                  value={calcDraft.tipoPintura}
                  onChange={(e) => {
                    const val = e.target.value;
                    setCalcDraft((p) => ({
                      ...p,
                      tipoPintura: val,
                      taxaPintura: val === 'custom' ? p.taxaPintura : parseFloat(val) || 0,
                    }));
                  }}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                >
                  {PAINTING_PRESETS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Valor de Pintura (R$/un)
                </label>
                <input
                  type="number"
                  min={0}
                  step="0.10"
                  value={calcDraft.taxaPintura}
                  onChange={(e) =>
                    setCalcDraft((p) => ({
                      ...p,
                      tipoPintura: 'custom',
                      taxaPintura: Math.max(0, parseFloat(e.target.value) || 0),
                    }))
                  }
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-1">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Canal de Venda
                </label>
                <select
                  value={calcDraft.canal}
                  onChange={(e) => setCalcDraft((p) => ({ ...p, canal: e.target.value }))}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                >
                  {SALES_CHANNEL_LIST.map((ch) => (
                    <option key={ch.id} value={ch.id}>
                      {ch.nome}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="text-xs font-medium text-slate-600 dark:text-slate-300">
                    Margem Líquida Alvo
                  </label>
                  <div className="flex items-center gap-1">
                    <input
                      type="number"
                      min={5}
                      max={90}
                      value={calcDraft.margem}
                      onChange={(e) =>
                        setCalcDraft((p) => ({
                          ...p,
                          margem: Math.min(90, Math.max(0, parseFloat(e.target.value) || 0)),
                        }))
                      }
                      className="input-field w-14 rounded-lg px-2 py-0.5 text-xs font-semibold text-center tabular-nums"
                    />
                    <span className="text-xs font-semibold text-[var(--brand-primary)]">%</span>
                  </div>
                </div>
                <input
                  type="range"
                  min={5}
                  max={85}
                  value={calcDraft.margem}
                  onChange={(e) =>
                    setCalcDraft((p) => ({ ...p, margem: parseFloat(e.target.value) || 45 }))
                  }
                  className="w-full cursor-pointer mt-2"
                />
              </div>
            </div>
          </section>

          {/* ITENS DO COMBO ATUAL (SE HOUVER) */}
          {comboItems.length > 0 && (
            <section className="surface-card rounded-2xl p-5 space-y-3">
              <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
                <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
                  Itens no Orçamento Combo ({comboItems.length})
                </h2>
                <span className="text-xs font-semibold text-[var(--brand-primary)] tabular-nums">
                  Sugerido: {formatCurrency(comboSummary.precoSugeridoTotal)}
                </span>
              </div>
              <div className="divide-y divide-[var(--border-subtle)]">
                {comboItems.map((item) => (
                  <div
                    key={item.id}
                    className="py-2.5 flex items-center justify-between gap-3 text-xs"
                  >
                    <div className="min-w-0">
                      <div className="font-medium text-slate-800 dark:text-slate-100 truncate">
                        {item.nomePeca}
                      </div>
                      <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
                        {(item.config.filamentos || []).reduce((a, f) => a + (f.massaG || 0), 0)}g ·{' '}
                        {item.config.horas}h{item.config.minutos}m
                      </div>
                    </div>
                    <div className="flex items-center gap-2 shrink-0">
                      <input
                        type="number"
                        min={1}
                        value={item.quantidade}
                        onChange={(e) => {
                          const q = Math.max(1, parseInt(e.target.value, 10) || 1);
                          setComboItems((prev) =>
                            prev.map((i) => (i.id === item.id ? { ...i, quantidade: q } : i))
                          );
                        }}
                        className="input-field w-14 rounded-lg px-2 py-1 text-xs text-center tabular-nums"
                      />
                      <button
                        type="button"
                        onClick={() =>
                          setComboItems((prev) => prev.filter((i) => i.id !== item.id))
                        }
                        className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                        aria-label="Remover item do combo"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}
        </div>

        {/* COLUNA DIREITA: RESULTADO DA PRECIFICAÇÃO (STICKY) */}
        <div className="lg:col-span-5 lg:sticky lg:top-6 space-y-5">
          <div className="surface-card rounded-2xl p-6 space-y-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                Resultado da Precificação
              </span>
              <span className="text-xs font-medium text-[var(--brand-primary)] tabular-nums">
                {result.qtd} {result.qtd > 1 ? 'peças no lote' : 'peça'}
              </span>
            </div>

            {result.margemInviavel ? (
              <div className="p-3 rounded-xl bg-rose-50 dark:bg-rose-950/40 text-xs text-rose-600 dark:text-rose-400">
                A soma da taxa do canal com a margem alvo excede 95%. Reduza a margem desejada.
              </div>
            ) : (
              <div className="space-y-1">
                <div className="text-xs text-slate-500 dark:text-slate-400">
                  Preço Sugerido Total
                </div>
                <div className="text-3xl font-bold tracking-tight text-slate-900 dark:text-slate-50 tabular-nums">
                  {formatCurrency(result.precoSugeridoTotal)}
                </div>
                <div className="text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                  Preço unitário:{' '}
                  <strong className="text-[var(--brand-primary)] font-semibold">
                    {formatCurrency(result.precoSugeridoUnit)} / un
                  </strong>
                </div>
              </div>
            )}

            <div className="grid grid-cols-2 gap-3 pt-2 border-t border-[var(--border-subtle)]">
              <div className="p-3 rounded-xl bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900/50">
                <span className="text-[11px] text-emerald-700 dark:text-emerald-300 block">
                  Lucro Líquido do Lote
                </span>
                <span className="text-base font-bold text-emerald-700 dark:text-emerald-400 tabular-nums">
                  {formatCurrency(result.lucroTotal)}
                </span>
                <span className="text-[11px] text-emerald-600/80 dark:text-emerald-400/80 block tabular-nums">
                  {formatCurrency(result.lucroUnit)} / un
                </span>
              </div>

              <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/60 border border-[var(--border-subtle)]">
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block">
                  Custo Industrial (×1.07)
                </span>
                <span className="text-base font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatCurrency(result.cBaseTotal)}
                </span>
                <span className="text-[11px] text-slate-500 dark:text-slate-400 block tabular-nums">
                  {formatCurrency(result.cBaseUnit)} / un
                </span>
              </div>
            </div>

            {/* DETALHAMENTO DE CUSTOS */}
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)] text-xs">
              <div className="font-semibold text-slate-700 dark:text-slate-200 pb-1">
                Detalhamento de Custos (Lote)
              </div>
              <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
                <span>Filamentos ({result.massaTotal.toFixed(0)}g)</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(result.cMaterialTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
                <span>Materiais Diretos (Insumos)</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(result.cMatDiretosTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
                <span>Energia Elétrica ({result.tempoTotalH.toFixed(1)}h)</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(result.cEnergiaTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
                <span>Depreciação e Manutenção</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(result.cDeprecTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 text-slate-600 dark:text-slate-300">
                <span>Mão de Obra + Pintura</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(result.cMOTotal)}
                </span>
              </div>
              <div className="flex justify-between py-1 text-slate-500 dark:text-slate-400">
                <span>Reserva de Segurança (7%)</span>
                <span className="font-medium tabular-nums">
                  {formatCurrency(result.cBaseTotal - result.cBaseSemSeguranca)}
                </span>
              </div>
              <div className="flex justify-between py-1.5 text-rose-600 dark:text-rose-400 border-t border-[var(--border-subtle)]">
                <span>Taxa do Canal / Marketplace</span>
                <span className="font-semibold tabular-nums">
                  - {formatCurrency(result.comissaoTotal)}
                </span>
              </div>
            </div>

            <button
              type="button"
              onClick={handleSaveAsQuote}
              className="btn-brand w-full py-2.5 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-2 cursor-pointer"
            >
              <FilePlus2 className="w-4 h-4" />
              <span>Salvar em Orçamentos (Definir Preço Real)</span>
            </button>
          </div>
        </div>
      </div>

      {/* MODAL SALVAR MODELO */}
      {showSaveModelModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmSaveModel}
            className="surface-card rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Salvar como Modelo Reutilizável
              </h3>
              <button
                type="button"
                onClick={() => setShowSaveModelModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Nome do Modelo
              </label>
              <input
                type="text"
                value={modelNameInput}
                onChange={(e) => setModelNameInput(e.target.value)}
                placeholder="Ex: Mini Jesus 4cm PETG Branco"
                autoFocus
                required
                className="input-field w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowSaveModelModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                Salvar Modelo
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL SALVAR COMBO */}
      {showComboModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleConfirmSaveCombo}
            className="surface-card rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Finalizar Orçamento Combo
              </h3>
              <button
                type="button"
                onClick={() => setShowComboModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-3 rounded-xl bg-slate-50 dark:bg-slate-900/50 text-xs space-y-1 tabular-nums">
              <div className="flex justify-between">
                <span className="text-slate-500">Itens no combo:</span>
                <strong className="text-slate-900 dark:text-slate-100">{comboItems.length}</strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Custo industrial total:</span>
                <strong className="text-slate-900 dark:text-slate-100">
                  {formatCurrency(comboSummary.totalCusto)}
                </strong>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Preço sugerido do combo:</span>
                <strong className="text-[var(--brand-primary)]">
                  {formatCurrency(comboSummary.precoSugeridoTotal)}
                </strong>
              </div>
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                Nome do Cliente *
              </label>
              <input
                type="text"
                value={comboClientInput}
                onChange={(e) => setComboClientInput(e.target.value)}
                placeholder="Ex: Mariana Decorações"
                autoFocus
                required
                className="input-field w-full rounded-xl px-3.5 py-2 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowComboModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button type="submit" className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer">
                Salvar Combo em Orçamentos
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL RÁPIDO: NOVA IMPRESSORA */}
      {showAddPrinterModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!newPrinterNome.trim()) return;
              const created = addImpressora({
                nome: newPrinterNome.trim(),
                potenciaW: newPrinterWatts,
                valorMaquina: newPrinterValor,
                vidaUtilH: newPrinterVida,
              });
              setCalcDraft((p) => ({ ...p, impressora: created.id }));
              setShowAddPrinterModal(false);
            }}
            className="surface-card rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                Cadastrar Impressora
              </h3>
              <button
                type="button"
                onClick={() => setShowAddPrinterModal(false)}
                className="p-1 text-slate-400 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Nome *
                </label>
                <input
                  type="text"
                  value={newPrinterNome}
                  onChange={(e) => setNewPrinterNome(e.target.value)}
                  placeholder="Ex: Bambu Lab A1"
                  required
                  autoFocus
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Potência (W)
                </label>
                <input
                  type="number"
                  min={1}
                  value={newPrinterWatts}
                  onChange={(e) => setNewPrinterWatts(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={newPrinterValor}
                  onChange={(e) => setNewPrinterValor(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
                  Vida Útil (h)
                </label>
                <input
                  type="number"
                  min={1}
                  value={newPrinterVida}
                  onChange={(e) => setNewPrinterVida(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>
            <div className="text-[11px] text-slate-500 dark:text-slate-400 tabular-nums">
              Desgaste automático:{' '}
              <strong className="text-slate-800 dark:text-slate-200">
                {formatCurrency(newPrinterVida > 0 ? newPrinterValor / newPrinterVida : 0)}/h
              </strong>
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setShowAddPrinterModal(false)}
                className="px-4 py-2 rounded-lg text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-brand px-4 py-2 rounded-lg text-xs font-semibold cursor-pointer"
              >
                Adicionar
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={showClearConfirm}
        title="Zerar calculadora?"
        description="Todos os campos, filamentos e materiais diretos selecionados neste rascunho serão limpos."
        confirmLabel="Zerar"
        destructive
        onConfirm={() => {
          resetCalcDraft();
          setShowClearConfirm(false);
          notify('Calculadora zerada.', 'info');
        }}
        onCancel={() => setShowClearConfirm(false)}
      />
    </div>
  );
};
