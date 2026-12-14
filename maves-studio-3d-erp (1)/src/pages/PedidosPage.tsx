import React, { useMemo, useState } from 'react';
import {
  ArrowRight,
  Calculator,
  CheckCircle2,
  Clock,
  Cpu,
  FileCode2,
  Inbox,
  Package,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { KpiCard } from '../components/KpiCard';
import { useErp } from '../services/storage';
import { OrigemArquivo, PedidoInbox, PedidoStatus } from '../types/erp';

const ORIGEM_LABELS: Record<string, string> = {
  pronto: 'Arquivo Pronto (STL)',
  meshy_ia: 'Gerar via Meshy IA',
  cad_onshape: 'Projetar CAD (Onshape)',
  tinkercad: 'Modelar no Tinkercad',
  reversa: 'Engenharia Reversa',
};

const STATUS_LABELS: Record<string, string> = {
  pendente: 'Pendente de Cálculo',
  em_estudo: 'Em Estudo / Modelando',
  orcado: 'Já Orçado',
};

export const PedidosPage: React.FC = () => {
  const {
    data,
    addPedido,
    updatePedidoStatus,
    deletePedido,
    sendPedidoToCalculator,
    notify,
  } = useErp();

  const [cliente, setCliente] = useState('');
  const [produto, setProduto] = useState('');
  const [origemArquivo, setOrigemArquivo] = useState<OrigemArquivo>('pronto');
  const [qtd, setQtd] = useState<number>(1);
  const [obs, setObs] = useState('');

  const [filtroOrigem, setFiltroOrigem] = useState('todos');
  const [filtroStatus, setFiltroStatus] = useState('todos');
  const [busca, setBusca] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<PedidoInbox | null>(null);

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if (!cliente.trim() || !produto.trim()) {
      notify('Preencha o nome do cliente e o produto.', 'warning');
      return;
    }
    addPedido({
      cliente: cliente.trim(),
      produto: produto.trim(),
      origemArquivo,
      qtd: Math.max(1, Number(qtd) || 1),
      obs: obs.trim(),
    });
    setCliente('');
    setProduto('');
    setOrigemArquivo('pronto');
    setQtd(1);
    setObs('');
  };

  const pedidosFiltrados = useMemo(() => {
    const q = busca.trim().toLowerCase();
    return data.listaPedidos.filter((p) => {
      if (filtroOrigem !== 'todos' && p.origemArquivo !== filtroOrigem) return false;
      const st = p.status || 'pendente';
      if (filtroStatus !== 'todos' && st !== filtroStatus) return false;
      if (
        q &&
        !(
          p.produto?.toLowerCase().includes(q) ||
          p.cliente?.toLowerCase().includes(q) ||
          p.obs?.toLowerCase().includes(q)
        )
      ) {
        return false;
      }
      return true;
    });
  }, [data.listaPedidos, filtroOrigem, filtroStatus, busca]);

  const kpis = useMemo(() => {
    const total = data.listaPedidos.length;
    const pendentes = data.listaPedidos.filter((p) => !p.status || p.status === 'pendente').length;
    const prontos = data.listaPedidos.filter((p) => p.origemArquivo === 'pronto').length;
    const modelagem = data.listaPedidos.filter((p) => p.origemArquivo !== 'pronto').length;
    return { total, pendentes, prontos, modelagem };
  }, [data.listaPedidos]);

  return (
    <div className="space-y-6">
      <header className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Package className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Controle de Pedidos
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Inbox de triagem inicial: registre solicitações de clientes para modelar, fatiar e orçar.
          </p>
        </div>
      </header>

      {/* KPIS */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Total no Inbox"
          value={kpis.total}
          subtext="Solicitações registradas"
          icon={Inbox}
        />
        <KpiCard
          label="Pendentes de Cálculo"
          value={kpis.pendentes}
          subtext="Aguardando precificação"
          icon={Clock}
          tone={kpis.pendentes > 0 ? 'warning' : 'default'}
        />
        <KpiCard
          label="Arquivos Prontos (STL)"
          value={kpis.prontos}
          subtext="MakerWorld / Printables / STL"
          icon={CheckCircle2}
          tone="success"
        />
        <KpiCard
          label="Modelagem / CAD"
          value={kpis.modelagem}
          subtext="Meshy IA / Onshape / Tinkercad"
          icon={Cpu}
          tone="brand"
        />
      </div>

      {/* FORMULÁRIO DE TRIAGEM */}
      <form onSubmit={handleCreate} className="surface-card rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] pb-3">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-slate-100">
            Nova Solicitação de Cliente
          </h2>
          <span className="text-xs text-slate-400">Campos com * são obrigatórios</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-3.5">
          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Nome do Cliente *
            </label>
            <input
              type="text"
              value={cliente}
              onChange={(e) => setCliente(e.target.value)}
              placeholder="Ex: Aline Igreja"
              className="input-field w-full rounded-xl px-3 py-2 text-xs"
              required
            />
          </div>

          <div className="lg:col-span-4">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Produto Solicitado *
            </label>
            <input
              type="text"
              value={produto}
              onChange={(e) => setProduto(e.target.value)}
              placeholder="Ex: Mini Jesus 4 cm"
              className="input-field w-full rounded-xl px-3 py-2 text-xs"
              required
            />
          </div>

          <div className="lg:col-span-3">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Origem do Arquivo *
            </label>
            <select
              value={origemArquivo}
              onChange={(e) => setOrigemArquivo(e.target.value as OrigemArquivo)}
              className="input-field w-full rounded-xl px-3 py-2 text-xs"
            >
              <option value="pronto">Arquivo Pronto (STL)</option>
              <option value="meshy_ia">Gerar via Meshy IA</option>
              <option value="cad_onshape">Projetar CAD (Onshape)</option>
              <option value="tinkercad">Modelar no Tinkercad</option>
              <option value="reversa">Engenharia Reversa</option>
            </select>
          </div>

          <div className="lg:col-span-2">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Qtd Estimada
            </label>
            <input
              type="number"
              min={1}
              value={qtd}
              onChange={(e) => setQtd(Math.max(1, parseInt(e.target.value, 10) || 1))}
              className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums text-center"
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-3.5 items-end">
          <div className="sm:col-span-9">
            <label className="block text-xs font-medium text-slate-600 dark:text-slate-300 mb-1">
              Observações, Link de Referência ou Detalhes
            </label>
            <input
              type="text"
              value={obs}
              onChange={(e) => setObs(e.target.value)}
              placeholder="Ex: Quer em PETG Branco, enviou medidas pelo WhatsApp"
              className="input-field w-full rounded-xl px-3 py-2 text-xs"
            />
          </div>
          <div className="sm:col-span-3">
            <button
              type="submit"
              className="btn-brand w-full py-2 px-4 rounded-xl text-xs font-semibold inline-flex items-center justify-center gap-1.5 cursor-pointer"
            >
              <Plus className="w-4 h-4" />
              <span>Cadastrar Pedido</span>
            </button>
          </div>
        </div>
      </form>

      {/* FILTROS */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-sm">
          <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={busca}
            onChange={(e) => setBusca(e.target.value)}
            placeholder="Buscar cliente, produto ou observação..."
            className="input-field w-full rounded-xl pl-9 pr-3 py-2 text-xs"
          />
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={filtroOrigem}
            onChange={(e) => setFiltroOrigem(e.target.value)}
            className="input-field rounded-xl px-3 py-2 text-xs"
            aria-label="Filtrar por origem"
          >
            <option value="todos">Todas as Origens</option>
            <option value="pronto">Arquivo Pronto (STL)</option>
            <option value="meshy_ia">Gerar via Meshy IA</option>
            <option value="cad_onshape">Projetar CAD (Onshape)</option>
            <option value="tinkercad">Modelar no Tinkercad</option>
            <option value="reversa">Engenharia Reversa</option>
          </select>

          <select
            value={filtroStatus}
            onChange={(e) => setFiltroStatus(e.target.value)}
            className="input-field rounded-xl px-3 py-2 text-xs"
            aria-label="Filtrar por status"
          >
            <option value="todos">Todos os Status</option>
            <option value="pendente">Pendente de Cálculo</option>
            <option value="em_estudo">Em Estudo / Modelando</option>
            <option value="orcado">Já Orçado</option>
          </select>
        </div>
      </div>

      {/* LISTA DE PEDIDOS */}
      {pedidosFiltrados.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-2">
          <FileCode2 className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
            Nenhum pedido encontrado
          </h3>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Cadastre uma nova solicitação acima ou ajuste os filtros.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {pedidosFiltrados.map((p) => {
            const st = (p.status || 'pendente') as PedidoStatus;
            const statusColor =
              st === 'orcado'
                ? 'text-emerald-600 dark:text-emerald-400'
                : st === 'em_estudo'
                ? 'text-sky-600 dark:text-sky-400'
                : 'text-amber-600 dark:text-amber-400';

            return (
              <div
                key={p.id}
                className="surface-card rounded-2xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
              >
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-slate-500 dark:text-slate-400">
                    <span className="font-medium text-slate-700 dark:text-slate-200">
                      {ORIGEM_LABELS[p.origemArquivo] || p.origemArquivo}
                    </span>
                    <span>·</span>
                    <span className="tabular-nums">{p.data}</span>
                    <span>·</span>
                    <span className={`font-medium ${statusColor}`}>
                      {STATUS_LABELS[st] || st}
                    </span>
                  </div>

                  <h3 className="text-base font-semibold text-slate-900 dark:text-slate-50">
                    {p.produto}
                  </h3>

                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-600 dark:text-slate-300">
                    <span>
                      Cliente: <strong className="text-slate-900 dark:text-slate-100">{p.cliente}</strong>
                    </span>
                    <span className="text-slate-300 dark:text-slate-700">·</span>
                    <span className="tabular-nums">
                      Quantidade: <strong>{p.qtd || 1} un</strong>
                    </span>
                  </div>

                  {p.obs && (
                    <p className="text-xs text-slate-500 dark:text-slate-400 pt-1">
                      Obs: {p.obs}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-2 shrink-0">
                  <select
                    value={st}
                    onChange={(e) => updatePedidoStatus(p.id, e.target.value as PedidoStatus)}
                    className="input-field rounded-lg px-2.5 py-2 text-xs"
                    aria-label="Alterar status do pedido"
                  >
                    <option value="pendente">Pendente</option>
                    <option value="em_estudo">Em Estudo</option>
                    <option value="orcado">Já Orçado</option>
                  </select>

                  <button
                    type="button"
                    onClick={() => sendPedidoToCalculator(p.id)}
                    className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer"
                  >
                    <Calculator className="w-3.5 h-3.5" />
                    <span>Enviar para Calculadora</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>

                  <button
                    type="button"
                    onClick={() => setDeleteTarget(p)}
                    className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer"
                    title="Excluir pedido"
                    aria-label="Excluir pedido"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir solicitação?"
        description={
          deleteTarget
            ? `Remover o pedido "${deleteTarget.produto}" do cliente ${deleteTarget.cliente}?`
            : ''
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteTarget) deletePedido(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
