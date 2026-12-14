import React, { useState } from 'react';
import {
  ChevronDown,
  ChevronUp,
  Cpu,
  Info,
  Pencil,
  Plus,
  Printer,
  Trash2,
  X,
  Zap,
} from 'lucide-react';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { formatCurrency } from '../services/pricingEngine';
import { useErp } from '../services/storage';
import { ImpressoraConfig } from '../types/erp';

export const ImpressorasPage: React.FC = () => {
  const { impressoras, addImpressora, updateImpressora, deleteImpressora, notify } = useErp();

  const [infoOpen, setInfoOpen] = useState(true);
  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<ImpressoraConfig | null>(null);
  const [deleteTarget, setDeleteTarget] = useState<ImpressoraConfig | null>(null);

  const [nome, setNome] = useState('');
  const [potenciaW, setPotenciaW] = useState<number>(150);
  const [valorMaquina, setValorMaquina] = useState<number>(3000);
  const [vidaUtilH, setVidaUtilH] = useState<number>(5000);
  const [usarDepManual, setUsarDepManual] = useState(false);
  const [depManual, setDepManual] = useState<number>(0.6);
  const [observacao, setObservacao] = useState('');

  const depCalculada = vidaUtilH > 0 ? valorMaquina / vidaUtilH : 0;
  const depEfetiva = usarDepManual ? depManual : depCalculada;

  const openNewModal = () => {
    setEditing(null);
    setNome('');
    setPotenciaW(150);
    setValorMaquina(0);
    setVidaUtilH(5000);
    setUsarDepManual(false);
    setDepManual(0);
    setObservacao('');
    setModalOpen(true);
  };

  const openEditModal = (imp: ImpressoraConfig) => {
    setEditing(imp);
    setNome(imp.nome);
    setPotenciaW(Number(imp.potenciaW) || 150);
    const val = Number(imp.valorMaquina) || 0;
    const vida = Number(imp.vidaUtilH) || 5000;
    setValorMaquina(val);
    setVidaUtilH(vida);
    const autoDep = vida > 0 ? val / vida : 0;
    const savedDep = Number(imp.depreciacaoHora) || 0;
    const isCustom = Math.abs(savedDep - autoDep) > 0.01;
    setUsarDepManual(isCustom);
    setDepManual(savedDep);
    setObservacao(imp.observacao || '');
    setModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!nome.trim()) {
      notify('Informe o nome da impressora.', 'warning');
      return;
    }
    const payload = {
      nome: nome.trim(),
      potenciaW: Math.max(1, Number(potenciaW) || 150),
      valorMaquina: Math.max(0, Number(valorMaquina) || 0),
      vidaUtilH: Math.max(1, Number(vidaUtilH) || 5000),
      depreciacaoHora: Number(Math.max(0, depEfetiva).toFixed(4)),
      observacao: observacao.trim(),
    };

    if (editing) {
      updateImpressora(editing.id, payload);
    } else {
      addImpressora(payload);
    }
    setModalOpen(false);
  };

  return (
    <div className="space-y-6">
      <header className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <Printer className="w-5 h-5 text-[var(--brand-primary)]" />
            <h1 className="text-xl font-bold tracking-tight text-slate-900 dark:text-slate-50">
              Impressoras e Maquinários
            </h1>
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-1">
            Configure potência elétrica, valor de aquisição e vida útil para embutir energia e desgaste automaticamente na precificação.
          </p>
        </div>

        <button
          type="button"
          onClick={openNewModal}
          className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 whitespace-nowrap cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-4 h-4" />
          <span>Nova Impressora</span>
        </button>
      </header>

      {/* CARD EXPLICATIVO RECOLHÍVEL (BASEADO NA REFERÊNCIA) */}
      <section className="rounded-2xl border border-sky-200/80 dark:border-sky-900/50 bg-sky-50/60 dark:bg-sky-950/20 p-5 space-y-3">
        <button
          type="button"
          onClick={() => setInfoOpen((v) => !v)}
          className="w-full flex items-center justify-between gap-2 text-left cursor-pointer"
        >
          <span className="flex items-center gap-2 text-sm font-semibold text-slate-900 dark:text-slate-100">
            <Info className="w-4 h-4 text-sky-600 dark:text-sky-400 shrink-0" />
            <span>Sobre os Campos do Maquinário</span>
          </span>
          {infoOpen ? (
            <ChevronUp className="w-4 h-4 text-slate-400" />
          ) : (
            <ChevronDown className="w-4 h-4 text-slate-400" />
          )}
        </button>

        {infoOpen && (
          <div className="space-y-3 text-xs text-slate-600 dark:text-slate-300 leading-relaxed pt-1">
            <p>
              Esses 3 campos fazem com que cada peça precificada já saia com o custo da{' '}
              <strong className="text-slate-800 dark:text-slate-100">energia elétrica</strong> e do{' '}
              <strong className="text-slate-800 dark:text-slate-100">desgaste da máquina</strong>{' '}
              embutidos automaticamente.
            </p>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Potência (W)
                </div>
                <p>
                  Consumo médio da impressora (em FDM comuns fica entre 130W e 350W). Usado junto à tarifa CPFL (R$/kWh) para calcular a energia.
                </p>
              </div>
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Valor da Máquina (R$)
                </div>
                <p>
                  Quanto você investiu na impressora. Permite provisionar a reposição e manutenção de peças de desgaste (bicos, correias, hotend) em cada impressão.
                </p>
              </div>
              <div className="rounded-xl bg-white/80 dark:bg-slate-900/60 border border-slate-200/70 dark:border-slate-800 p-3">
                <div className="font-semibold text-slate-900 dark:text-slate-100 mb-1">
                  Vida Útil (h)
                </div>
                <p>
                  Horas totais estimadas de trabalho do equipamento (geralmente entre 3.000h e 20.000h). Fórmula: <strong>Valor ÷ Vida Útil = Custo/hora</strong>.
                </p>
              </div>
            </div>
          </div>
        )}
      </section>

      {/* LISTA DE IMPRESSORAS */}
      {impressoras.length === 0 ? (
        <div className="surface-card rounded-2xl p-12 text-center space-y-3">
          <Printer className="w-9 h-9 text-slate-300 dark:text-slate-600 mx-auto" />
          <div className="space-y-1">
            <h3 className="text-sm font-semibold text-slate-800 dark:text-slate-200">
              Nenhuma impressora cadastrada
            </h3>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Adicione suas impressoras 3D para usá-las na Composição de Preços.
            </p>
          </div>
          <button
            type="button"
            onClick={openNewModal}
            className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Cadastrar Primeira Impressora</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {impressoras.map((imp) => {
            const energiaHora = ((Number(imp.potenciaW) || 150) / 1000) * 0.92;
            const totalHora = energiaHora + (Number(imp.depreciacaoHora) || 0);
            return (
              <div key={imp.id} className="surface-card rounded-2xl p-5 flex flex-col justify-between gap-4">
                <div className="space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex items-center gap-3 min-w-0">
                      <div className="w-10 h-10 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-border)] flex items-center justify-center shrink-0">
                        <Printer className="w-5 h-5" />
                      </div>
                      <div className="min-w-0">
                        <h3 className="text-sm font-bold text-slate-900 dark:text-slate-50 truncate">
                          {imp.nome}
                        </h3>
                        <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
                          {imp.observacao || 'Impressora 3D FDM'}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => openEditModal(imp)}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-[var(--brand-primary)] hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                        title="Editar impressora"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(imp)}
                        disabled={impressoras.length <= 1}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-rose-50 dark:hover:bg-rose-950/40 cursor-pointer disabled:opacity-30 disabled:cursor-not-allowed"
                        title={
                          impressoras.length <= 1
                            ? 'Mantenha ao menos uma impressora cadastrada'
                            : 'Excluir impressora'
                        }
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-2 pt-1">
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border-subtle)] p-2.5">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Zap className="w-3 h-3" />
                        <span>Potência</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {imp.potenciaW} W
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border-subtle)] p-2.5">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400">
                        Valor
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {formatCurrency(imp.valorMaquina || 0)}
                      </div>
                    </div>
                    <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border-subtle)] p-2.5">
                      <div className="text-[10px] font-medium text-slate-500 dark:text-slate-400 flex items-center gap-1">
                        <Cpu className="w-3 h-3" />
                        <span>Vida Útil</span>
                      </div>
                      <div className="text-xs font-bold text-slate-900 dark:text-slate-100 tabular-nums mt-1">
                        {(imp.vidaUtilH || 0).toLocaleString('pt-BR')} h
                      </div>
                    </div>
                  </div>
                </div>

                <div className="pt-3 border-t border-[var(--border-subtle)] flex items-center justify-between text-xs tabular-nums">
                  <span className="text-slate-500 dark:text-slate-400">
                    Desgaste:{' '}
                    <strong className="text-slate-800 dark:text-slate-200">
                      {formatCurrency(imp.depreciacaoHora || 0)}/h
                    </strong>
                  </span>
                  <span className="text-[11px] font-semibold text-[var(--brand-primary)]">
                    Total aprox. {formatCurrency(totalHora)}/h
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* MODAL CADASTRO / EDIÇÃO */}
      {modalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
          role="dialog"
          aria-modal="true"
        >
          <form
            onSubmit={handleSubmit}
            className="surface-card rounded-2xl max-w-md w-full p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                {editing ? 'Editar Impressora' : 'Nova Impressora'}
              </h3>
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Nome *
                </label>
                <input
                  type="text"
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  placeholder="Ex: Bambu Lab A1"
                  required
                  autoFocus
                  className="input-field w-full rounded-xl px-3 py-2 text-xs"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Potência (W)
                </label>
                <input
                  type="number"
                  min={1}
                  value={potenciaW}
                  onChange={(e) => setPotenciaW(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Valor (R$)
                </label>
                <input
                  type="number"
                  step="0.01"
                  min={0}
                  value={valorMaquina}
                  onChange={(e) => setValorMaquina(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                  Vida Útil (h)
                </label>
                <input
                  type="number"
                  min={1}
                  value={vidaUtilH}
                  onChange={(e) => setVidaUtilH(parseFloat(e.target.value) || 0)}
                  className="input-field w-full rounded-xl px-3 py-2 text-xs tabular-nums"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1">
                Observação (opcional)
              </label>
              <input
                type="text"
                value={observacao}
                onChange={(e) => setObservacao(e.target.value)}
                placeholder="Ex: Bico 0.4mm, mesa 256×256mm"
                className="input-field w-full rounded-xl px-3 py-2 text-xs"
              />
            </div>

            {/* RESUMO DE DESGASTE / HORA */}
            <div className="rounded-xl bg-slate-50 dark:bg-slate-900/50 border border-[var(--border-subtle)] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="text-slate-500 dark:text-slate-400">
                  Desgaste calculado (Valor ÷ Vida útil):
                </span>
                <span className="font-bold text-slate-900 dark:text-slate-100 tabular-nums">
                  {formatCurrency(depCalculada)}/h
                </span>
              </div>

              <label className="flex items-center gap-2 text-[11px] text-slate-600 dark:text-slate-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={usarDepManual}
                  onChange={(e) => {
                    setUsarDepManual(e.target.checked);
                    if (e.target.checked && depManual === 0) {
                      setDepManual(Number(depCalculada.toFixed(2)));
                    }
                  }}
                  className="rounded accent-[var(--brand-primary)]"
                />
                <span>Definir custo de desgaste/hora manualmente</span>
              </label>

              {usarDepManual && (
                <div className="flex items-center gap-2 pt-1">
                  <span className="text-xs text-slate-500">R$</span>
                  <input
                    type="number"
                    step="0.05"
                    min={0}
                    value={depManual}
                    onChange={(e) => setDepManual(parseFloat(e.target.value) || 0)}
                    className="input-field flex-1 rounded-lg px-2.5 py-1.5 text-xs tabular-nums"
                  />
                  <span className="text-xs text-slate-500">/ hora</span>
                </div>
              )}
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setModalOpen(false)}
                className="px-4 py-2 rounded-xl text-xs font-medium border border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="submit"
                className="btn-brand px-4 py-2 rounded-xl text-xs font-semibold cursor-pointer"
              >
                {editing ? 'Salvar Alterações' : 'Adicionar'}
              </button>
            </div>
          </form>
        </div>
      )}

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        title="Excluir impressora?"
        description={
          deleteTarget
            ? `Remover "${deleteTarget.nome}" do cadastro de maquinários? Orçamentos e ordens antigos continuam preservados.`
            : ''
        }
        confirmLabel="Excluir"
        destructive
        onConfirm={() => {
          if (deleteTarget) deleteImpressora(deleteTarget.id);
          setDeleteTarget(null);
        }}
        onCancel={() => setDeleteTarget(null)}
      />
    </div>
  );
};
