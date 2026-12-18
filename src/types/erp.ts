export type OrigemArquivo =
  | 'pronto'
  | 'meshy_ia'
  | 'cad_onshape'
  | 'tinkercad'
  | 'reversa';

export type PedidoStatus = 'pendente' | 'em_estudo' | 'orcado';

export interface PedidoInbox {
  id: string;
  cliente: string;
  produto: string;
  origemArquivo: OrigemArquivo | string;
  qtd: number;
  obs: string;
  data: string;
  status: PedidoStatus | string;
  [key: string]: unknown;
}

export interface FilamentoEstoque {
  id: string;
  material: string;
  cor: string;
  corHex: string;
  precoKg: number;
  pesoTotalG: number;
  pesoAtualG: number;
  marca: string;
  [key: string]: unknown;
}

export interface MaterialDireto {
  id: string;
  nome: string;
  categoria: string;
  custoUnitario: number;
  qtdTotal?: number;
  qtdAtual?: number;
  estoqueMinimo?: number;
  unidade?: string;
  [key: string]: unknown;
}

export interface FilamentoUsado {
  filamentoId: string;
  nome: string;
  corHex: string;
  massaG: number;
  precoKg: number;
  custo?: number;
}

export interface MaterialUsado {
  materialId?: string;
  nome: string;
  qtd: number;
  custoUnitario?: number;
}

export type CanalVenda = 'pix' | 'shopee' | 'ml_classico' | 'ml_premium' | 'cartao';
export type ImpressoraId = 'k1c' | 'hi' | 'kobra_x' | string;

export interface ImpressoraConfig {
  id: string;
  nome: string;
  potenciaW: number;
  valorMaquina: number;
  vidaUtilH: number;
  depreciacaoHora: number;
  observacao?: string;
  [key: string]: unknown;
}

export type ProposalThemeId = 'navy' | 'slate' | 'sage';

export interface ProposalItem {
  id: string;
  nome: string;
  descricao: string;
  quantidade: number;
  precoUnit: number;
  custoUnit: number;
  descontoTipo: 'valor' | 'pct';
  descontoValor: number;
  modeloId?: string | null;
}

export interface ProposalDetails {
  clienteTelefone?: string;
  clienteEmail?: string;
  itens?: ProposalItem[];
  formaEnvio?: string;
  previsaoEntrega?: string;
  validadeDias?: number;
  freteValor?: number;
  incluirFreteNoTotal?: boolean;
  descontoGeralTipo?: 'valor' | 'pct';
  descontoGeralValor?: number;
  consideracoes?: string;
  temaCor?: ProposalThemeId;
}

export interface ModeloConfig {
  nomePeca: string;
  quantidade: number;
  horas: number;
  minutos: number;
  impressora: ImpressoraId | string;
  perda: number;
  tarifa: number;
  acabamentoMin: number;
  valorHora: number;
  tipoPintura: string;
  taxaPintura: number;
  canal: CanalVenda | string;
  margem: number;
  filamentos: FilamentoUsado[];
  materiais: MaterialUsado[];
}

export interface ComboItem {
  id: string;
  modeloId: string | null;
  nomeModelo: string;
  nomePeca: string;
  quantidade: number;
  config: ModeloConfig;
}

export type OrcamentoStatus = 'aberto' | 'aprovado' | 'em_producao' | 'concluido';

export interface Orcamento {
  id: string;
  codigoORC: string;
  data: string;
  nomePeca: string;
  cliente: string;
  quantidade: number;
  filamentosUsados: FilamentoUsado[];
  impressora: string;
  canal: CanalVenda | string;
  massaUnitG: number;
  massaTotalG: number;
  tempoUnitH: number;
  tempoTotalH: number;
  custoTotal: number;
  custoUnit: number;
  precoSugeridoTotal: number;
  precoSugeridoUnit: number;
  precoRealTotal: number;
  precoRealUnit: number;
  materiaisUsados: MaterialUsado[];
  status: OrcamentoStatus | string;
  opGeradaId: string | null;
  isCombo?: boolean;
  itensCombo?: ComboItem[];
  proposta?: ProposalDetails;
  [key: string]: unknown;
}

export type KanbanStatus =
  | 'fila'
  | 'setup'
  | 'imprimindo'
  | 'pos_processo'
  | 'embalagem'
  | 'concluido';

export interface FalhaOP {
  data: string;
  gramas: number;
  horas: number;
  custo: number;
  motivo: string;
}

export interface OrdemProducao {
  id: string;
  orcamentoId: string | null;
  codigoOP: string;
  nomePeca: string;
  cliente: string;
  quantidade: number;
  impressora: string;
  canal: CanalVenda | string;
  custoTotal: number;
  filamentosUsados: FilamentoUsado[];
  carretelId: string;
  massaG: number;
  tempoH: number;
  valorTotal: number;
  materiaisUsados: MaterialUsado[];
  status: KanbanStatus | string;
  falhas?: FalhaOP[];
  mesConclusao?: string;
  dataConclusao?: string;
  data?: string;
  taxas?: number;
  custoReal?: number;
  lucroReal?: number;
  [key: string]: unknown;
}

export interface FaturamentoItem {
  id: string;
  opId?: string;
  codigoOP?: string;
  nomePeca?: string;
  cliente?: string;
  quantidade?: number;
  impressora?: string;
  canal?: CanalVenda | string;
  mes: string;
  data?: string;
  descricao: string;
  valorBruto: number;
  taxas: number;
  custos: number;
  lucro: number;
  filamentosUsados?: FilamentoUsado[];
  materiaisUsados?: MaterialUsado[];
  pedidosCount?: number;
  [key: string]: unknown;
}

export interface HistoricoFalha {
  id: string;
  opCodigo: string;
  nomePeca: string;
  impressora: string;
  material: string;
  gramas: number;
  horas: number;
  custo: number;
  motivo: string;
  data: string;
  [key: string]: unknown;
}

export interface ProdutoModelo {
  id: string;
  nomeModelo: string;
  criadoEm: string;
  vezesUsado: number;
  ultimoUso?: string;
  config: ModeloConfig;
  [key: string]: unknown;
}

export interface ErpDataState {
  listaPedidos: PedidoInbox[];
  estoque: FilamentoEstoque[];
  materiaisDiretos: MaterialDireto[];
  orcamentos: Orcamento[];
  ordens: OrdemProducao[];
  faturamento: FaturamentoItem[];
  historicoFalhas: HistoricoFalha[];
  catalogoProdutos: ProdutoModelo[];
  impressoras?: ImpressoraConfig[];
  atualizadoEm: string;
}

export interface CloudSnapshot {
  id: string;
  criadoEm: string;
  dataBR: string;
  tipo: 'automatico' | 'manual';
  contagem: {
    pedidos: number;
    orcamentos: number;
    ordens: number;
    faturamento: number;
    estoque: number;
    materiaisDiretos: number;
    modelos: number;
    falhas: number;
  };
  dados: ErpDataState;
}

export type SyncStatus = 'connecting' | 'synced' | 'saving' | 'offline';

export type ActiveTab =
  | 'dashboard'
  | 'calculadora'
  | 'orcamentos'
  | 'pedidos'
  | 'kanban'
  | 'financeiro'
  | 'analises'
  | 'estoque'
  | 'materiais'
  | 'modelos'
  | 'impressoras';

export interface CalcDraft {
  nome: string;
  cliente: string;
  qtd: number;
  horas: number;
  minutos: number;
  impressora: ImpressoraId | string;
  perda: number;
  tarifa: number;
  acabamentoMin: number;
  valorHora: number;
  tipoPintura: string;
  taxaPintura: number;
  canal: CanalVenda | string;
  margem: number;
  filamentos: { filamentoId: string; massaG: number }[];
  materiais: { materialId: string; nome: string; qtd: number; custoUnitario: number }[];
}

export type PeriodMode = 'total' | 'anual' | 'mensal' | 'personalizado';

export interface PeriodFilterState {
  mode: PeriodMode;
  year: number;
  month: number; // 1-12
  startDate: string; // YYYY-MM-DD
  endDate: string; // YYYY-MM-DD
}
