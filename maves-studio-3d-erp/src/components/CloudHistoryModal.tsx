import React, { useCallback, useEffect, useState } from 'react';
import {
  Clock,
  Cloud,
  History,
  Plus,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  X,
} from 'lucide-react';
import { listCloudSnapshots } from '../services/firebase';
import { useErp } from '../services/storage';
import { CloudSnapshot } from '../types/erp';
import { ConfirmDialog } from './ConfirmDialog';

interface CloudHistoryModalProps {
  open: boolean;
  onClose: () => void;
}

export const CloudHistoryModal: React.FC<CloudHistoryModalProps> = ({ open, onClose }) => {
  const { createRestorePointNow, restoreFromSnapshot, syncStatus } = useErp();
  const [snapshots, setSnapshots] = useState<CloudSnapshot[]>([]);
  const [loading, setLoading] = useState(false);
  const [creating, setCreating] = useState(false);
  const [restoring, setRestoring] = useState(false);
  const [confirmSnap, setConfirmSnap] = useState<CloudSnapshot | null>(null);

  const loadSnapshots = useCallback(async () => {
    setLoading(true);
    try {
      const list = await listCloudSnapshots();
      setSnapshots(list);
    } catch {
      setSnapshots([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadSnapshots();
    }
  }, [open, loadSnapshots]);

  const handleCreateManual = async () => {
    setCreating(true);
    await createRestorePointNow();
    await loadSnapshots();
    setCreating(false);
  };

  const handleConfirmRestore = async () => {
    if (!confirmSnap) return;
    setRestoring(true);
    await restoreFromSnapshot(confirmSnap);
    setRestoring(false);
    setConfirmSnap(null);
    onClose();
  };

  if (!open) return null;

  return (
    <>
      <div
        className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 backdrop-blur-[2px] p-4"
        role="dialog"
        aria-modal="true"
      >
        <div className="surface-card rounded-2xl max-w-2xl w-full max-h-[85vh] flex flex-col shadow-2xl overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 dark:border-slate-800 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <div className="w-9 h-9 rounded-xl bg-[var(--brand-soft)] text-[var(--brand-primary)] flex items-center justify-center">
                <History className="w-4 h-4" />
              </div>
              <div>
                <h2 className="text-base font-semibold text-slate-900 dark:text-slate-100">
                  Histórico na Nuvem
                </h2>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Snapshots automáticos diários salvos no Firebase (últimas 10 versões mantidas).
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              className="p-1.5 rounded-lg text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              aria-label="Fechar"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="px-6 py-4 bg-slate-50 dark:bg-slate-900/50 border-b border-slate-200 dark:border-slate-800 flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2 text-xs text-slate-600 dark:text-slate-300">
              <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0" />
              <span>
                Backup automático ativo em{' '}
                <span className="font-code font-medium">maves_erp/snapshot_YYYY-MM-DD</span>
              </span>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadSnapshots()}
                disabled={loading}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-white dark:hover:bg-slate-800 inline-flex items-center gap-1.5 cursor-pointer"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
                <span>Atualizar</span>
              </button>
              <button
                type="button"
                onClick={handleCreateManual}
                disabled={creating || syncStatus === 'offline'}
                className="px-3 py-1.5 rounded-lg text-xs font-medium border border-[var(--brand-border)] bg-[var(--brand-soft)] text-[var(--brand-primary)] hover:opacity-90 inline-flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>{creating ? 'Criando...' : 'Criar Ponto de Restauração Agora'}</span>
              </button>
            </div>
          </div>

          <div className="flex-1 overflow-y-auto p-6 space-y-3">
            {loading ? (
              <div className="space-y-3">
                {[1, 2, 3].map((n) => (
                  <div
                    key={n}
                    className="h-20 rounded-xl bg-slate-100 dark:bg-slate-800/60 animate-pulse"
                  />
                ))}
              </div>
            ) : snapshots.length === 0 ? (
              <div className="text-center py-12 space-y-3">
                <Cloud className="w-10 h-10 text-slate-300 dark:text-slate-600 mx-auto" />
                <div className="space-y-1">
                  <p className="text-sm font-medium text-slate-700 dark:text-slate-200">
                    Nenhum snapshot na nuvem ainda
                  </p>
                  <p className="text-xs text-slate-500 dark:text-slate-400 max-w-sm mx-auto">
                    O primeiro snapshot automático será gravado silenciosamente na sua próxima
                    alteração do dia, ou clique no botão acima para criar um agora.
                  </p>
                </div>
              </div>
            ) : (
              snapshots.map((snap, idx) => (
                <div
                  key={snap.id}
                  className="rounded-xl border border-slate-200 dark:border-slate-800 p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:border-slate-300 dark:hover:border-slate-700 transition-colors"
                >
                  <div className="space-y-1.5 min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <Clock className="w-3.5 h-3.5 text-slate-400 shrink-0" />
                      <span className="text-sm font-semibold text-slate-900 dark:text-slate-100 tabular-nums">
                        {snap.dataBR}
                      </span>
                      <span className="text-xs text-slate-400">·</span>
                      <span className="text-xs text-slate-500 dark:text-slate-400">
                        {snap.tipo === 'manual' ? 'Ponto manual' : 'Automático diário'}
                      </span>
                      {idx === 0 && (
                        <>
                          <span className="text-xs text-slate-400">·</span>
                          <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                            Mais recente
                          </span>
                        </>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-slate-500 dark:text-slate-400 tabular-nums">
                      <span>{snap.contagem.pedidos} pedidos</span>
                      <span>·</span>
                      <span>{snap.contagem.orcamentos} orçamentos</span>
                      <span>·</span>
                      <span>{snap.contagem.ordens} ordens</span>
                      <span>·</span>
                      <span>{snap.contagem.estoque} filamentos</span>
                      <span>·</span>
                      <span>{snap.contagem.modelos} modelos</span>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setConfirmSnap(snap)}
                    disabled={restoring}
                    className="px-3.5 py-2 rounded-lg text-xs font-medium border border-slate-200 dark:border-slate-700 text-slate-700 dark:text-slate-200 hover:border-[var(--brand-primary)] hover:text-[var(--brand-primary)] inline-flex items-center justify-center gap-1.5 shrink-0 cursor-pointer transition-colors"
                  >
                    <RotateCcw className="w-3.5 h-3.5" />
                    <span>Restaurar</span>
                  </button>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      <ConfirmDialog
        open={Boolean(confirmSnap)}
        title="Restaurar versão anterior?"
        description={
          confirmSnap
            ? `Os dados atuais serão substituídos pela versão salva em ${confirmSnap.dataBR} (${confirmSnap.contagem.pedidos} pedidos, ${confirmSnap.contagem.orcamentos} orçamentos, ${confirmSnap.contagem.ordens} ordens). Deseja continuar?`
            : ''
        }
        confirmLabel={restoring ? 'Restaurando...' : 'Restaurar Versão'}
        onConfirm={() => void handleConfirmRestore()}
        onCancel={() => setConfirmSnap(null)}
      />
    </>
  );
};
