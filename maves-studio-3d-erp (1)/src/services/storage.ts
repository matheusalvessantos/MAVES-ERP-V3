import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from 'react';
import {
  ActiveTab,
  CalcDraft,
  CloudSnapshot,
  ComboItem,
  ErpDataState,
  FaturamentoItem,
  FilamentoEstoque,
  HistoricoFalha,
  ImpressoraConfig,
  KanbanStatus,
  MaterialDireto,
  Orcamento,
  OrcamentoStatus,
  OrdemProducao,
  PedidoInbox,
  PedidoStatus,
  ProdutoModelo,
  SyncStatus,
} from '../types/erp';
import {
  createManualSnapshot,
  isCloudReadyForWrites,
  saveMainDocument,
  subscribeToMainDocument,
} from './firebase';
import {
  applyBrandColorToDocument,
  loadSavedBrandColor,
  saveBrandColor,
} from './brandTheme';
import { extractYearMonth } from './financeEngine';
import { calculateChannelFee, DEFAULT_IMPRESSORAS, getPrinterSpec } from './pricingEngine';

// Chaves exatas do localStorage (compatibilidade total com o ERP atual)
const LS_KEYS = {
  listaPedidos: 'maves_lista_pedidos_v1',
  estoque: 'maves_estoque_v2',
  materiaisDiretos: 'maves_materiais_diretos_v2',
  orcamentos: 'maves_orcamentos_v1',
  ordens: 'maves_ordens_v2',
  historicoFalhas: 'maves_falhas_v1',
  faturamento: 'maves_faturamento_v5',
  catalogoProdutos: 'maves_catalogo_produtos_v1',
  impressoras: 'maves_impressoras_v1',
  calcDraft: 'maves_calc_rascunho_v1',
  theme: 'maves_erp_theme',
};

export const DEFAULT_CALC_DRAFT: CalcDraft = {
  nome: '',
  cliente: '',
  qtd: 1,
  horas: 0,
  minutos: 0,
  impressora: 'k1c',
  perda: 5,
  tarifa: 0.92,
  acabamentoMin: 0,
  valorHora: 35,
  tipoPintura: '0',
  taxaPintura: 0,
  canal: 'pix',
  margem: 45,
  filamentos: [],
  materiais: [],
};

const EMPTY_STATE: ErpDataState = {
  listaPedidos: [],
  estoque: [],
  materiaisDiretos: [],
  orcamentos: [],
  ordens: [],
  faturamento: [],
  historicoFalhas: [],
  catalogoProdutos: [],
  atualizadoEm: '',
};

function readLocalJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function mirrorToLocalStorage(state: ErpDataState): void {
  try {
    localStorage.setItem(LS_KEYS.listaPedidos, JSON.stringify(state.listaPedidos));
    localStorage.setItem(LS_KEYS.estoque, JSON.stringify(state.estoque));
    localStorage.setItem(LS_KEYS.materiaisDiretos, JSON.stringify(state.materiaisDiretos));
    localStorage.setItem(LS_KEYS.orcamentos, JSON.stringify(state.orcamentos));
    localStorage.setItem(LS_KEYS.ordens, JSON.stringify(state.ordens));
    localStorage.setItem(LS_KEYS.faturamento, JSON.stringify(state.faturamento));
    localStorage.setItem(LS_KEYS.historicoFalhas, JSON.stringify(state.historicoFalhas));
    localStorage.setItem(LS_KEYS.catalogoProdutos, JSON.stringify(state.catalogoProdutos));
    if (state.impressoras && state.impressoras.length > 0) {
      localStorage.setItem(LS_KEYS.impressoras, JSON.stringify(state.impressoras));
    }
  } catch {
    // Ignore storage errors
  }
}

function loadInitialFromLocalStorage(): ErpDataState {
  const ordens = readLocalJson<OrdemProducao[]>(LS_KEYS.ordens, []).filter(
    (item) => item.id !== 'op-1' && item.id !== 'op-2'
  );
  const storedPrinters = readLocalJson<ImpressoraConfig[]>(LS_KEYS.impressoras, []);
  return {
    listaPedidos: readLocalJson<PedidoInbox[]>(LS_KEYS.listaPedidos, []),
    estoque: readLocalJson<FilamentoEstoque[]>(LS_KEYS.estoque, []),
    materiaisDiretos: readLocalJson<MaterialDireto[]>(LS_KEYS.materiaisDiretos, []),
    orcamentos: readLocalJson<Orcamento[]>(LS_KEYS.orcamentos, []),
    ordens,
    faturamento: readLocalJson<FaturamentoItem[]>(LS_KEYS.faturamento, []),
    historicoFalhas: readLocalJson<HistoricoFalha[]>(LS_KEYS.historicoFalhas, []),
    catalogoProdutos: readLocalJson<ProdutoModelo[]>(LS_KEYS.catalogoProdutos, []),
    impressoras: storedPrinters.length > 0 ? storedPrinters : DEFAULT_IMPRESSORAS,
    atualizadoEm: '',
  };
}

function loadCalcDraft(): CalcDraft {
  try {
    const raw = localStorage.getItem(LS_KEYS.calcDraft);
    if (!raw) return { ...DEFAULT_CALC_DRAFT };
    const parsed = JSON.parse(raw);
    return {
      nome: parsed.nome ?? '',
      cliente: parsed.cliente ?? '',
      qtd: Math.max(1, Number(parsed.qtd) || 1),
      horas: Number(parsed.horas) || 0,
      minutos: Number(parsed.minutos) || 0,
      impressora: parsed.impressora || 'k1c',
      perda: parsed.perda !== undefined ? Number(parsed.perda) : 5,
      tarifa: parsed.tarifa !== undefined ? Number(parsed.tarifa) : 0.92,
      acabamentoMin: Number(parsed.acabamentoMin) || 0,
      valorHora: parsed.valorHora !== undefined ? Number(parsed.valorHora) : 35,
      tipoPintura: String(parsed.tipoPintura ?? '0'),
      taxaPintura: Number(parsed.taxaPintura) || 0,
      canal: parsed.canal || 'pix',
      margem: parsed.margem !== undefined ? Number(parsed.margem) : 45,
      filamentos: Array.isArray(parsed.filamentos) ? parsed.filamentos : [],
      materiais: Array.isArray(parsed.materiais) ? parsed.materiais : [],
    };
  } catch {
    return { ...DEFAULT_CALC_DRAFT };
  }
}

function normalizeOrdensConcluidas(ordens: OrdemProducao[]): OrdemProducao[] {
  return ordens.map((op) => {
    if (op.status !== 'concluido') return op;
    const valorTotal = Number(op.valorTotal) || 0;
    const canal = op.canal || 'pix';
    const taxas =
      op.taxas !== undefined ? op.taxas : calculateChannelFee(canal, valorTotal);
    const custoReal =
      op.custoReal !== undefined ? op.custoReal : op.custoTotal || valorTotal * 0.35;
    const lucroReal =
      op.lucroReal !== undefined ? op.lucroReal : valorTotal - taxas - custoReal;

    const dataConclusao = op.dataConclusao || op.data || new Date().toLocaleDateString('pt-BR');
    const mesConclusao =
      extractYearMonth(op.dataConclusao || op.data, op.mesConclusao) || op.mesConclusao || '';

    return {
      ...op,
      mesConclusao,
      dataConclusao,
      taxas,
      custoReal,
      lucroReal,
    };
  });
}

export interface ToastMessage {
  id: string;
  message: string;
  type: 'success' | 'error' | 'info' | 'warning';
}

export interface NewPedidoInput {
  cliente: string;
  produto: string;
  origemArquivo: PedidoInbox['origemArquivo'];
  qtd: number;
  obs: string;
}

export interface NewFilamentoInput {
  material: string;
  cor: string;
  corHex: string;
  precoKg: number;
  pesoTotalG: number;
  pesoAtualG: number;
  marca: string;
}

export interface NewMaterialDiretoInput {
  nome: string;
  categoria: string;
  custoUnitario: number;
  qtdTotal?: number;
  qtdAtual?: number;
  estoqueMinimo?: number;
  unidade?: string;
}

interface ErpContextValue {
  data: ErpDataState;
  syncStatus: SyncStatus;
  cloudLoaded: boolean;
  activeTab: ActiveTab;
  setActiveTab: (tab: ActiveTab) => void;
  theme: 'light' | 'dark';
  setTheme: (theme: 'light' | 'dark') => void;
  brandColor: string;
  setBrandColor: (hex: string) => void;
  calcDraft: CalcDraft;
  setCalcDraft: React.Dispatch<React.SetStateAction<CalcDraft>>;
  resetCalcDraft: () => void;
  comboItems: ComboItem[];
  setComboItems: React.Dispatch<React.SetStateAction<ComboItem[]>>;
  toasts: ToastMessage[];
  notify: (message: string, type?: ToastMessage['type']) => void;
  dismissToast: (id: string) => void;

  // Pedidos
  addPedido: (pedido: NewPedidoInput) => void;
  updatePedidoStatus: (id: string, status: PedidoStatus) => void;
  deletePedido: (id: string) => void;
  sendPedidoToCalculator: (id: string) => void;

  // Estoque de Filamentos
  addFilamento: (fil: NewFilamentoInput) => void;
  updateFilamento: (id: string, patch: Partial<FilamentoEstoque>) => void;
  deleteFilamento: (id: string) => void;

  // Materiais Diretos
  addMaterialDireto: (mat: NewMaterialDiretoInput) => void;
  updateMaterialDireto: (id: string, patch: Partial<MaterialDireto>) => void;
  deleteMaterialDireto: (id: string) => void;

  // Modelos Reutilizáveis
  saveModelo: (nomeModelo: string, config: ProdutoModelo['config']) => void;
  deleteModelo: (id: string) => void;
  loadModeloToCalculator: (id: string) => void;

  // Impressoras / Maquinários
  impressoras: ImpressoraConfig[];
  addImpressora: (input: {
    nome: string;
    potenciaW: number;
    valorMaquina: number;
    vidaUtilH: number;
    depreciacaoHora?: number;
    observacao?: string;
  }) => ImpressoraConfig;
  updateImpressora: (id: string, patch: Partial<ImpressoraConfig>) => void;
  deleteImpressora: (id: string) => void;

  // Orçamentos
  addOrcamento: (orc: Orcamento) => void;
  updateOrcamento: (id: string, patch: Partial<Orcamento>) => void;
  updateOrcamentoPrecoReal: (id: string, novoValorTotal: number) => void;
  updateOrcamentoStatus: (id: string, status: OrcamentoStatus) => void;
  deleteOrcamento: (id: string) => void;
  sendOrcamentoToKanban: (id: string) => OrdemProducao | null;

  // Kanban & Falhas
  moveOrdemStatus: (id: string, status: KanbanStatus) => void;
  concludeOrdem: (id: string, targetMes?: string) => void;
  deleteOrdem: (id: string) => void;
  registerFailureForOP: (
    opId: string,
    gramas: number,
    horas: number,
    motivo: string
  ) => void;
  registerFailureAvulso: (
    nomePeca: string,
    gramas: number,
    horas: number,
    motivo: string,
    filamentoId?: string
  ) => void;
  deleteFailure: (id: string) => void;

  // Financeiro
  updateMonthClosing: (
    mes: string,
    receita: number,
    taxas: number,
    custos: number,
    pedidosCount: number
  ) => void;
  resetMonthClosing: (mes: string) => void;

  // Snapshots na Nuvem
  createRestorePointNow: () => Promise<CloudSnapshot | null>;
  restoreFromSnapshot: (snapshot: CloudSnapshot) => Promise<boolean>;
}

const ErpContext = createContext<ErpContextValue | null>(null);

export const ErpProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [data, setData] = useState<ErpDataState>(() => loadInitialFromLocalStorage());
  const dataRef = useRef<ErpDataState>(data);
  dataRef.current = data;

  const [syncStatus, setSyncStatus] = useState<SyncStatus>('connecting');
  const [cloudLoaded, setCloudLoaded] = useState(false);
  const [activeTab, setActiveTab] = useState<ActiveTab>('dashboard');
  const [theme, setThemeState] = useState<'light' | 'dark'>(() => {
    try {
      return localStorage.getItem(LS_KEYS.theme) === 'dark' ? 'dark' : 'light';
    } catch {
      return 'light';
    }
  });
  const [brandColor, setBrandColorState] = useState<string>(() => loadSavedBrandColor());
  const [calcDraft, setCalcDraft] = useState<CalcDraft>(() => loadCalcDraft());
  const [comboItems, setComboItems] = useState<ComboItem[]>([]);
  const [toasts, setToasts] = useState<ToastMessage[]>([]);

  const notify = useCallback((message: string, type: ToastMessage['type'] = 'success') => {
    const id = `toast-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
    setToasts((prev) => [...prev.slice(-3), { id, message, type }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const dismissToast = useCallback((id: string) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  // Aplica classe .dark no <html>
  const setTheme = useCallback((next: 'light' | 'dark') => {
    setThemeState(next);
    try {
      localStorage.setItem(LS_KEYS.theme, next);
    } catch {
      // ignore
    }
  }, []);

  const setBrandColor = useCallback((hex: string) => {
    setBrandColorState(hex);
    saveBrandColor(hex);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') root.classList.add('dark');
    else root.classList.remove('dark');
    applyBrandColorToDocument(brandColor, theme);
  }, [theme, brandColor]);

  // Persiste rascunho da calculadora automaticamente
  useEffect(() => {
    try {
      localStorage.setItem(LS_KEYS.calcDraft, JSON.stringify(calcDraft));
    } catch {
      // ignore
    }
  }, [calcDraft]);

  // Escuta tempo real no Firestore (NUNCA escreve ao abrir)
  useEffect(() => {
    const unsub = subscribeToMainDocument(
      (cloudData, exists) => {
        setCloudLoaded(isCloudReadyForWrites());
        if (exists && cloudData) {
          setData((prev) => {
            const nextState: ErpDataState = {
              listaPedidos: Array.isArray(cloudData.listaPedidos)
                ? cloudData.listaPedidos
                : prev.listaPedidos,
              estoque: Array.isArray(cloudData.estoque) ? cloudData.estoque : prev.estoque,
              materiaisDiretos: Array.isArray(cloudData.materiaisDiretos)
                ? cloudData.materiaisDiretos
                : prev.materiaisDiretos,
              orcamentos: Array.isArray(cloudData.orcamentos)
                ? cloudData.orcamentos
                : prev.orcamentos,
              ordens: Array.isArray(cloudData.ordens)
                ? normalizeOrdensConcluidas(
                    cloudData.ordens.filter((item) => item.id !== 'op-1' && item.id !== 'op-2')
                  )
                : prev.ordens,
              faturamento: Array.isArray(cloudData.faturamento)
                ? cloudData.faturamento
                : prev.faturamento,
              historicoFalhas: Array.isArray(cloudData.historicoFalhas)
                ? cloudData.historicoFalhas
                : prev.historicoFalhas,
              catalogoProdutos: Array.isArray(cloudData.catalogoProdutos)
                ? cloudData.catalogoProdutos.filter(
                    (m) => m && typeof m === 'object' && m.nomeModelo && m.config
                  )
                : prev.catalogoProdutos,
              impressoras:
                Array.isArray(cloudData.impressoras) && cloudData.impressoras.length > 0
                  ? cloudData.impressoras
                  : prev.impressoras && prev.impressoras.length > 0
                  ? prev.impressoras
                  : DEFAULT_IMPRESSORAS,
              atualizadoEm: cloudData.atualizadoEm || prev.atualizadoEm || '',
            };
            mirrorToLocalStorage(nextState);
            return nextState;
          });
        }
      },
      (status) => {
        setSyncStatus(status);
      }
    );

    const handleOnline = () => setSyncStatus((s) => (s === 'offline' ? 'synced' : s));
    const handleOffline = () => setSyncStatus('offline');
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);

    return () => {
      unsub();
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
    };
  }, []);

  /**
   * Ponto único de mutação explícita do usuário:
   * atualiza estado React, espelha no localStorage e envia ao Firestore com trava.
   */
  const commitMutation = useCallback(
    (updater: (prev: ErpDataState) => ErpDataState) => {
      const nextRaw = updater(dataRef.current);
      const nextState: ErpDataState = {
        ...nextRaw,
        ordens: normalizeOrdensConcluidas(nextRaw.ordens),
        atualizadoEm: new Date().toISOString(),
      };
      dataRef.current = nextState;
      setData(nextState);
      mirrorToLocalStorage(nextState);

      if (isCloudReadyForWrites()) {
        void saveMainDocument(nextState, setSyncStatus);
      } else {
        notify(
          'Alteração salva localmente. Aguardando sincronização inicial com a nuvem.',
          'warning'
        );
      }
    },
    [notify]
  );

  const resetCalcDraft = useCallback(() => {
    setCalcDraft({ ...DEFAULT_CALC_DRAFT });
    try {
      localStorage.removeItem(LS_KEYS.calcDraft);
    } catch {
      // ignore
    }
  }, []);

  // ---------- PEDIDOS ----------
  const addPedido = useCallback(
    (input: NewPedidoInput) => {
      const novo: PedidoInbox = {
        ...input,
        id: 'ped-' + Date.now(),
        data: new Date().toLocaleDateString('pt-BR'),
        status: 'pendente',
      };
      commitMutation((prev) => ({
        ...prev,
        listaPedidos: [novo, ...prev.listaPedidos],
      }));
      notify('Solicitação cadastrada no controle de pedidos.');
    },
    [commitMutation, notify]
  );

  const updatePedidoStatus = useCallback(
    (id: string, status: PedidoStatus) => {
      commitMutation((prev) => ({
        ...prev,
        listaPedidos: prev.listaPedidos.map((p) => (p.id === id ? { ...p, status } : p)),
      }));
    },
    [commitMutation]
  );

  const deletePedido = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        listaPedidos: prev.listaPedidos.filter((p) => p.id !== id),
      }));
      notify('Solicitação removida.', 'info');
    },
    [commitMutation, notify]
  );

  const sendPedidoToCalculator = useCallback(
    (id: string) => {
      const p = dataRef.current.listaPedidos.find((item) => item.id === id);
      if (!p) return;
      setCalcDraft((prev) => ({
        ...prev,
        nome: p.produto || '',
        cliente: p.cliente || '',
        qtd: Math.max(1, Number(p.qtd) || 1),
      }));
      commitMutation((prev) => ({
        ...prev,
        listaPedidos: prev.listaPedidos.map((item) =>
          item.id === id ? { ...item, status: 'em_estudo' } : item
        ),
      }));
      setActiveTab('calculadora');
      notify(`Dados de "${p.produto}" carregados na calculadora.`);
    },
    [commitMutation, notify]
  );

  // ---------- FILAMENTOS ----------
  const addFilamento = useCallback(
    (input: NewFilamentoInput) => {
      const novo: FilamentoEstoque = {
        ...input,
        id: 'f-' + Date.now(),
      };
      commitMutation((prev) => ({
        ...prev,
        estoque: [...prev.estoque, novo],
      }));
      notify(`Filamento ${novo.material} ${novo.cor} cadastrado.`);
    },
    [commitMutation, notify]
  );

  const updateFilamento = useCallback(
    (id: string, patch: Partial<FilamentoEstoque>) => {
      commitMutation((prev) => ({
        ...prev,
        estoque: prev.estoque.map((f) => (f.id === id ? { ...f, ...patch } : f)),
      }));
      notify('Filamento atualizado.');
    },
    [commitMutation, notify]
  );

  const deleteFilamento = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        estoque: prev.estoque.filter((f) => f.id !== id),
      }));
      setCalcDraft((prev) => ({
        ...prev,
        filamentos: prev.filamentos.filter((f) => f.filamentoId !== id),
      }));
      notify('Filamento removido do estoque.', 'info');
    },
    [commitMutation, notify]
  );

  // ---------- MATERIAIS DIRETOS ----------
  const addMaterialDireto = useCallback(
    (input: NewMaterialDiretoInput) => {
      const novo: MaterialDireto = {
        ...input,
        id: 'm-' + Date.now(),
      };
      commitMutation((prev) => ({
        ...prev,
        materiaisDiretos: [...prev.materiaisDiretos, novo],
      }));
      notify(`Insumo "${novo.nome}" cadastrado.`);
    },
    [commitMutation, notify]
  );

  const updateMaterialDireto = useCallback(
    (id: string, patch: Partial<MaterialDireto>) => {
      commitMutation((prev) => ({
        ...prev,
        materiaisDiretos: prev.materiaisDiretos.map((m) =>
          m.id === id ? { ...m, ...patch } : m
        ),
      }));
      if (patch.custoUnitario !== undefined || patch.nome !== undefined) {
        setCalcDraft((prev) => ({
          ...prev,
          materiais: prev.materiais.map((m) =>
            m.materialId === id
              ? {
                  ...m,
                  nome: patch.nome ?? m.nome,
                  custoUnitario: patch.custoUnitario ?? m.custoUnitario,
                }
              : m
          ),
        }));
      }
      notify('Material direto atualizado.');
    },
    [commitMutation, notify]
  );

  const deleteMaterialDireto = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        materiaisDiretos: prev.materiaisDiretos.filter((m) => m.id !== id),
      }));
      setCalcDraft((prev) => ({
        ...prev,
        materiais: prev.materiais.filter((m) => m.materialId !== id),
      }));
      notify('Material direto removido.', 'info');
    },
    [commitMutation, notify]
  );

  // ---------- MODELOS REUTILIZÁVEIS ----------
  const saveModelo = useCallback(
    (nomeModelo: string, config: ProdutoModelo['config']) => {
      const trimmed = nomeModelo.trim();
      if (!trimmed) return;
      commitMutation((prev) => {
        const existing = prev.catalogoProdutos.find(
          (m) => m.nomeModelo && m.nomeModelo.toLowerCase() === trimmed.toLowerCase()
        );
        const modelo: ProdutoModelo = existing
          ? {
              ...existing,
              nomeModelo: trimmed,
              config,
            }
          : {
              id: 'modelo-' + Date.now(),
              nomeModelo: trimmed,
              criadoEm: new Date().toLocaleDateString('pt-BR'),
              vezesUsado: 0,
              config,
            };

        return {
          ...prev,
          catalogoProdutos: existing
            ? prev.catalogoProdutos.map((m) => (m.id === existing.id ? modelo : m))
            : [modelo, ...prev.catalogoProdutos],
        };
      });
      notify(`Modelo "${trimmed}" salvo no catálogo.`);
    },
    [commitMutation, notify]
  );

  const deleteModelo = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        catalogoProdutos: prev.catalogoProdutos.filter((m) => m.id !== id),
      }));
      notify('Modelo removido do catálogo.', 'info');
    },
    [commitMutation, notify]
  );

  const loadModeloToCalculator = useCallback(
    (id: string) => {
      const modelo = dataRef.current.catalogoProdutos.find((m) => m.id === id);
      if (!modelo || !modelo.config) return;
      const c = modelo.config;

      setCalcDraft({
        nome: c.nomePeca || modelo.nomeModelo,
        cliente: '',
        qtd: Math.max(1, Number(c.quantidade) || 1),
        horas: Number(c.horas) || 0,
        minutos: Number(c.minutos) || 0,
        impressora: c.impressora || 'k1c',
        perda: c.perda ?? 5,
        tarifa: c.tarifa ?? 0.92,
        acabamentoMin: Number(c.acabamentoMin) || 0,
        valorHora: c.valorHora ?? 35,
        tipoPintura: String(c.tipoPintura ?? '0'),
        taxaPintura: Number(c.taxaPintura) || 0,
        canal: c.canal || 'pix',
        margem: c.margem ?? 45,
        filamentos: (c.filamentos || []).map((f) => ({
          filamentoId: f.filamentoId,
          massaG: Number(f.massaG) || 0,
        })),
        materiais: (c.materiais || []).map((m) => ({
          materialId: m.materialId || `mat-${m.nome}`,
          nome: m.nome,
          qtd: Number(m.qtd) || 1,
          custoUnitario: Number(m.custoUnitario) || 0,
        })),
      });

      commitMutation((prev) => ({
        ...prev,
        catalogoProdutos: prev.catalogoProdutos.map((m) =>
          m.id === id
            ? {
                ...m,
                vezesUsado: (m.vezesUsado || 0) + 1,
                ultimoUso: new Date().toLocaleDateString('pt-BR'),
              }
            : m
        ),
      }));

      setActiveTab('calculadora');
      notify(`Modelo "${modelo.nomeModelo}" carregado na calculadora.`);
    },
    [commitMutation, notify]
  );

  // ---------- IMPRESSORAS / MAQUINÁRIOS ----------
  const impressoras =
    data.impressoras && data.impressoras.length > 0 ? data.impressoras : DEFAULT_IMPRESSORAS;

  const addImpressora = useCallback(
    (input: {
      nome: string;
      potenciaW: number;
      valorMaquina: number;
      vidaUtilH: number;
      depreciacaoHora?: number;
      observacao?: string;
    }): ImpressoraConfig => {
      const vida = Math.max(1, Number(input.vidaUtilH) || 5000);
      const valor = Math.max(0, Number(input.valorMaquina) || 0);
      const depCalc =
        typeof input.depreciacaoHora === 'number' && input.depreciacaoHora >= 0
          ? input.depreciacaoHora
          : Number((valor / vida).toFixed(4));
      const nova: ImpressoraConfig = {
        id: 'imp-' + Date.now(),
        nome: input.nome.trim(),
        potenciaW: Math.max(1, Number(input.potenciaW) || 150),
        valorMaquina: valor,
        vidaUtilH: vida,
        depreciacaoHora: depCalc,
        observacao: input.observacao?.trim() || '',
      };
      commitMutation((prev) => {
        const base =
          prev.impressoras && prev.impressoras.length > 0
            ? prev.impressoras
            : DEFAULT_IMPRESSORAS;
        return {
          ...prev,
          impressoras: [...base, nova],
        };
      });
      notify(`Impressora "${nova.nome}" cadastrada.`);
      return nova;
    },
    [commitMutation, notify]
  );

  const updateImpressora = useCallback(
    (id: string, patch: Partial<ImpressoraConfig>) => {
      commitMutation((prev) => {
        const base =
          prev.impressoras && prev.impressoras.length > 0
            ? prev.impressoras
            : DEFAULT_IMPRESSORAS;
        return {
          ...prev,
          impressoras: base.map((imp) => (imp.id === id ? { ...imp, ...patch } : imp)),
        };
      });
      notify('Impressora atualizada.');
    },
    [commitMutation, notify]
  );

  const deleteImpressora = useCallback(
    (id: string) => {
      commitMutation((prev) => {
        const base =
          prev.impressoras && prev.impressoras.length > 0
            ? prev.impressoras
            : DEFAULT_IMPRESSORAS;
        return {
          ...prev,
          impressoras: base.filter((imp) => imp.id !== id),
        };
      });
      notify('Impressora removida.', 'info');
    },
    [commitMutation, notify]
  );

  // ---------- ORÇAMENTOS ----------
  const addOrcamento = useCallback(
    (orc: Orcamento) => {
      commitMutation((prev) => ({
        ...prev,
        orcamentos: [orc, ...prev.orcamentos],
      }));
      notify(`Orçamento ${orc.codigoORC} salvo.`);
    },
    [commitMutation, notify]
  );

  const updateOrcamento = useCallback(
    (id: string, patch: Partial<Orcamento>) => {
      commitMutation((prev) => ({
        ...prev,
        orcamentos: prev.orcamentos.map((o) => (o.id === id ? { ...o, ...patch } : o)),
      }));
      notify('Orçamento atualizado.');
    },
    [commitMutation, notify]
  );

  const updateOrcamentoPrecoReal = useCallback(
    (id: string, novoValorTotal: number) => {
      if (!Number.isFinite(novoValorTotal) || novoValorTotal < 0) return;
      commitMutation((prev) => {
        let linkedOpId: string | null = null;
        const orcamentos = prev.orcamentos.map((o) => {
          if (o.id !== id) return o;
          linkedOpId = o.opGeradaId;
          const qtd = Math.max(1, o.quantidade || 1);
          return {
            ...o,
            precoRealTotal: novoValorTotal,
            precoRealUnit: novoValorTotal / qtd,
          };
        });

        const ordens = linkedOpId
          ? prev.ordens.map((op) =>
              op.id === linkedOpId ? { ...op, valorTotal: novoValorTotal } : op
            )
          : prev.ordens;

        return { ...prev, orcamentos, ordens };
      });
    },
    [commitMutation]
  );

  const updateOrcamentoStatus = useCallback(
    (id: string, status: OrcamentoStatus) => {
      commitMutation((prev) => ({
        ...prev,
        orcamentos: prev.orcamentos.map((o) => (o.id === id ? { ...o, status } : o)),
      }));
    },
    [commitMutation]
  );

  const deleteOrcamento = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        orcamentos: prev.orcamentos.filter((o) => o.id !== id),
      }));
      notify('Orçamento excluído.', 'info');
    },
    [commitMutation, notify]
  );

  const sendOrcamentoToKanban = useCallback(
    (id: string): OrdemProducao | null => {
      const orc = dataRef.current.orcamentos.find((o) => o.id === id);
      if (!orc) return null;
      const qtd = Math.max(1, orc.quantidade || 1);
      const precoRealTotal =
        typeof orc.precoRealTotal === 'number' ? orc.precoRealTotal : orc.precoSugeridoTotal;

      const novaOP: OrdemProducao = {
        id: 'op-' + Date.now(),
        orcamentoId: orc.id,
        codigoOP: `OP-${new Date().getFullYear()}-${String(
          dataRef.current.ordens.length + 1
        ).padStart(3, '0')}`,
        nomePeca: orc.nomePeca,
        cliente: orc.cliente,
        quantidade: qtd,
        impressora: orc.impressora,
        canal: orc.canal || 'pix',
        custoTotal: orc.custoTotal || 0,
        filamentosUsados: orc.filamentosUsados || [],
        carretelId:
          orc.filamentosUsados && orc.filamentosUsados[0]
            ? orc.filamentosUsados[0].filamentoId
            : dataRef.current.estoque[0]?.id || '',
        massaG: orc.massaTotalG || 0,
        tempoH: orc.tempoTotalH || 0,
        valorTotal: precoRealTotal,
        materiaisUsados: (orc.materiaisUsados || []).map((m) => ({
          ...m,
          qtd: (m.qtd || 1) * qtd,
        })),
        status: 'fila',
      };

      commitMutation((prev) => ({
        ...prev,
        ordens: [novaOP, ...prev.ordens],
        orcamentos: prev.orcamentos.map((o) =>
          o.id === id ? { ...o, status: 'em_producao', opGeradaId: novaOP.id } : o
        ),
      }));

      notify(`${novaOP.codigoOP} enviada para o Chão de Fábrica.`);
      return novaOP;
    },
    [commitMutation, notify]
  );

  // ---------- KANBAN & FALHAS ----------
  const moveOrdemStatus = useCallback(
    (id: string, status: KanbanStatus) => {
      commitMutation((prev) => ({
        ...prev,
        ordens: prev.ordens.map((o) => (o.id === id ? { ...o, status } : o)),
      }));
    },
    [commitMutation]
  );

  const concludeOrdem = useCallback(
    (id: string, targetMes?: string) => {
      const op = dataRef.current.ordens.find((o) => o.id === id);
      if (!op) return;

      const now = new Date();
      const mesAtual =
        targetMes || `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
      const dataHoje = now.toLocaleDateString('pt-BR');
      const canal = op.canal || 'pix';
      const taxaCanal = calculateChannelFee(canal, op.valorTotal);
      const custoReal = op.custoTotal || op.valorTotal * 0.35;
      const lucroReal = op.valorTotal - taxaCanal - custoReal;

      commitMutation((prev) => {
        // Debita filamentos do estoque
        let nextEstoque = [...prev.estoque];
        if (op.filamentosUsados && op.filamentosUsados.length > 0) {
          for (const fU of op.filamentosUsados) {
            nextEstoque = nextEstoque.map((c) =>
              c.id === fU.filamentoId
                ? { ...c, pesoAtualG: Math.max(0, c.pesoAtualG - Math.round(fU.massaG || 0)) }
                : c
            );
          }
        } else if (op.carretelId) {
          nextEstoque = nextEstoque.map((c) =>
            c.id === op.carretelId
              ? { ...c, pesoAtualG: Math.max(0, c.pesoAtualG - Math.round(op.massaG || 0)) }
              : c
          );
        }

        // Debita insumos diretos do estoque (quando o insumo possui quantidade controlada)
        let nextMateriais = [...prev.materiaisDiretos];
        if (op.materiaisUsados && op.materiaisUsados.length > 0) {
          for (const mU of op.materiaisUsados) {
            const qtdUsada = Math.max(0, Number(mU.qtd) || 0);
            if (qtdUsada <= 0) continue;
            nextMateriais = nextMateriais.map((mat) => {
              const matchesId = Boolean(mU.materialId && mat.id === mU.materialId);
              const matchesName =
                !mU.materialId &&
                Boolean(mU.nome) &&
                mat.nome?.trim().toLowerCase() === mU.nome.trim().toLowerCase();
              if (!matchesId && !matchesName) return mat;
              if (typeof mat.qtdAtual !== 'number') return mat;
              return {
                ...mat,
                qtdAtual: Math.max(0, Number((mat.qtdAtual - qtdUsada).toFixed(2))),
              };
            });
          }
        }

        const nextOrdens = prev.ordens.map((item) =>
          item.id === id
            ? {
                ...item,
                status: 'concluido',
                mesConclusao: mesAtual,
                dataConclusao: dataHoje,
                taxas: taxaCanal,
                custoReal,
                lucroReal,
              }
            : item
        );

        const novoFat: FaturamentoItem = {
          id: 'fat-' + Date.now(),
          opId: op.id,
          codigoOP: op.codigoOP,
          nomePeca: op.nomePeca,
          cliente: op.cliente,
          quantidade: op.quantidade || 1,
          impressora: op.impressora,
          canal,
          mes: mesAtual,
          data: dataHoje,
          descricao: `${op.codigoOP} - ${op.nomePeca} (${op.quantidade || 1} un)`,
          valorBruto: op.valorTotal,
          taxas: taxaCanal,
          custos: custoReal,
          lucro: lucroReal,
          filamentosUsados: op.filamentosUsados || [],
          materiaisUsados: op.materiaisUsados || [],
          pedidosCount: 1,
        };

        const nextOrcamentos = op.orcamentoId
          ? prev.orcamentos.map((o) =>
              o.id === op.orcamentoId ? { ...o, status: 'concluido' } : o
            )
          : prev.orcamentos;

        return {
          ...prev,
          estoque: nextEstoque,
          materiaisDiretos: nextMateriais,
          ordens: nextOrdens,
          faturamento: [novoFat, ...prev.faturamento],
          orcamentos: nextOrcamentos,
        };
      });

      notify(`${op.codigoOP} concluída, estoque debitado e lançada no financeiro.`);
    },
    [commitMutation, notify]
  );

  const deleteOrdem = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        ordens: prev.ordens.filter((o) => o.id !== id),
        faturamento: prev.faturamento.filter((f) => f.opId !== id),
      }));
      notify('Ordem de produção removida.', 'info');
    },
    [commitMutation, notify]
  );

  const registerFailureForOP = useCallback(
    (opId: string, gramas: number, horas: number, motivo: string) => {
      const op = dataRef.current.ordens.find((o) => o.id === opId);
      if (!op || gramas <= 0) return;

      const printer = getPrinterSpec(op.impressora || 'k1c', dataRef.current.impressoras);
      const carretel = dataRef.current.estoque.find((c) => c.id === op.carretelId);
      const precoKg = carretel ? carretel.precoKg : 79.9;
      const custoFilamento = (gramas / 1000) * precoKg;
      const custoEnergiaDeprec =
        ((printer.potenciaW / 1000) * 0.92 + printer.depreciacaoHora) * horas;
      const custoPrejuizo = custoFilamento + custoEnergiaDeprec;
      const dataHoje = new Date().toLocaleDateString('pt-BR');

      const novaFalhaHistorico: HistoricoFalha = {
        id: 'falha-' + Date.now(),
        opCodigo: op.codigoOP,
        nomePeca: op.nomePeca,
        impressora: op.impressora,
        material: carretel ? `${carretel.material} ${carretel.cor}` : 'PETG / PLA',
        gramas,
        horas,
        custo: custoPrejuizo,
        motivo: motivo.trim() || 'Falha de impressão',
        data: dataHoje,
      };

      commitMutation((prev) => ({
        ...prev,
        estoque: op.carretelId
          ? prev.estoque.map((c) =>
              c.id === op.carretelId
                ? { ...c, pesoAtualG: Math.max(0, c.pesoAtualG - Math.round(gramas)) }
                : c
            )
          : prev.estoque,
        ordens: prev.ordens.map((item) =>
          item.id === opId
            ? {
                ...item,
                falhas: [
                  ...(item.falhas || []),
                  {
                    data: dataHoje,
                    gramas,
                    horas,
                    custo: custoPrejuizo,
                    motivo: novaFalhaHistorico.motivo,
                  },
                ],
              }
            : item
        ),
        historicoFalhas: [novaFalhaHistorico, ...prev.historicoFalhas],
      }));

      notify(`Falha registrada na ${op.codigoOP} e gramas debitadas do estoque.`, 'warning');
    },
    [commitMutation, notify]
  );

  const registerFailureAvulso = useCallback(
    (
      nomePeca: string,
      gramas: number,
      horas: number,
      motivo: string,
      filamentoId?: string
    ) => {
      if (!nomePeca.trim() || gramas <= 0) return;
      const carretel = filamentoId
        ? dataRef.current.estoque.find((c) => c.id === filamentoId)
        : undefined;
      const precoKg = carretel ? carretel.precoKg : 79.9;
      const custoPrejuizo = (gramas / 1000) * precoKg + horas * 1.5;

      const novaFalha: HistoricoFalha = {
        id: 'falha-' + Date.now(),
        opCodigo: 'AVULSO',
        nomePeca: nomePeca.trim(),
        impressora: 'Oficina 3D',
        material: carretel ? `${carretel.material} ${carretel.cor}` : 'PETG / PLA',
        gramas,
        horas,
        custo: custoPrejuizo,
        motivo: motivo.trim() || 'Refugo avulso',
        data: new Date().toLocaleDateString('pt-BR'),
      };

      commitMutation((prev) => ({
        ...prev,
        estoque: carretel
          ? prev.estoque.map((c) =>
              c.id === carretel.id
                ? { ...c, pesoAtualG: Math.max(0, c.pesoAtualG - Math.round(gramas)) }
                : c
            )
          : prev.estoque,
        historicoFalhas: [novaFalha, ...prev.historicoFalhas],
      }));

      notify('Refugo avulso registrado.', 'warning');
    },
    [commitMutation, notify]
  );

  const deleteFailure = useCallback(
    (id: string) => {
      commitMutation((prev) => ({
        ...prev,
        historicoFalhas: prev.historicoFalhas.filter((f) => f.id !== id),
      }));
      notify('Registro de falha removido.', 'info');
    },
    [commitMutation, notify]
  );

  // ---------- FINANCEIRO ----------
  const updateMonthClosing = useCallback(
    (mes: string, receita: number, taxas: number, custos: number, pedidosCount: number) => {
      commitMutation((prev) => {
        const remaining = prev.faturamento.filter(
          (i) => extractYearMonth(i.data, i.mes) !== mes
        );
        if (receita > 0 || taxas > 0 || custos > 0) {
          remaining.unshift({
            id: `manual-${mes}`,
            mes,
            data: `15/${mes.split('-')[1]}/${mes.split('-')[0]}`,
            descricao: `Fechamento Manual (${mes})`,
            valorBruto: receita,
            taxas,
            custos,
            lucro: receita - taxas - custos,
            pedidosCount,
            canal: 'pix',
          });
        }
        return { ...prev, faturamento: remaining };
      });
      notify('Fechamento mensal atualizado.');
    },
    [commitMutation, notify]
  );

  const resetMonthClosing = useCallback(
    (mes: string) => {
      commitMutation((prev) => ({
        ...prev,
        faturamento:
          mes === 'todos'
            ? []
            : prev.faturamento.filter((i) => extractYearMonth(i.data, i.mes) !== mes),
      }));
      notify('Lançamentos do período zerados.', 'info');
    },
    [commitMutation, notify]
  );

  // ---------- SNAPSHOTS ----------
  const createRestorePointNow = useCallback(async (): Promise<CloudSnapshot | null> => {
    try {
      const snap = await createManualSnapshot(dataRef.current);
      if (snap) {
        notify('Ponto de restauração criado na nuvem.');
      } else {
        notify('Aguarde a sincronização inicial com a nuvem para criar snapshots.', 'warning');
      }
      return snap;
    } catch {
      notify('Não foi possível criar o snapshot agora.', 'error');
      return null;
    }
  }, [notify]);

  const restoreFromSnapshot = useCallback(
    async (snapshot: CloudSnapshot): Promise<boolean> => {
      if (!snapshot?.dados) return false;
      const restored: ErpDataState = {
        ...EMPTY_STATE,
        ...snapshot.dados,
        atualizadoEm: new Date().toISOString(),
      };
      dataRef.current = restored;
      setData(restored);
      mirrorToLocalStorage(restored);
      const ok = await saveMainDocument(restored, setSyncStatus);
      if (ok) {
        notify(`Versão de ${snapshot.dataBR} restaurada com sucesso.`);
      } else {
        notify('Restaurado localmente, mas houve erro ao sincronizar na nuvem.', 'warning');
      }
      return ok;
    },
    [notify]
  );

  return React.createElement(
    ErpContext.Provider,
    {
      value: {
        data,
        syncStatus,
        cloudLoaded,
        activeTab,
        setActiveTab,
        theme,
        setTheme,
        brandColor,
        setBrandColor,
        calcDraft,
        setCalcDraft,
        resetCalcDraft,
        comboItems,
        setComboItems,
        toasts,
        notify,
        dismissToast,
        addPedido,
        updatePedidoStatus,
        deletePedido,
        sendPedidoToCalculator,
        addFilamento,
        updateFilamento,
        deleteFilamento,
        addMaterialDireto,
        updateMaterialDireto,
        deleteMaterialDireto,
        saveModelo,
        deleteModelo,
        loadModeloToCalculator,
        impressoras,
        addImpressora,
        updateImpressora,
        deleteImpressora,
        addOrcamento,
        updateOrcamento,
        updateOrcamentoPrecoReal,
        updateOrcamentoStatus,
        deleteOrcamento,
        sendOrcamentoToKanban,
        moveOrdemStatus,
        concludeOrdem,
        deleteOrdem,
        registerFailureForOP,
        registerFailureAvulso,
        deleteFailure,
        updateMonthClosing,
        resetMonthClosing,
        createRestorePointNow,
        restoreFromSnapshot,
      },
    },
    children
  );
};

export function useErp(): ErpContextValue {
  const ctx = useContext(ErpContext);
  if (!ctx) throw new Error('useErp deve ser usado dentro de ErpProvider');
  return ctx;
}
