import React, { useState } from 'react';
import {
  Archive,
  BarChart3,
  Briefcase,
  Calculator,
  ChevronDown,
  ChevronRight,
  Cloud,
  CloudOff,
  FileText,
  FolderKanban,
  History,
  KeyRound,
  Layers,
  LayoutGrid,
  Lock,
  Moon,
  Package,
  Palette,
  PanelLeftClose,
  PanelLeftOpen,
  Printer,
  RefreshCw,
  Settings,
  Sun,
  Wallet,
  Wrench,
  X,
} from 'lucide-react';
import { MAVES_LOGO_URL } from '../services/brandTheme';
import { useErp } from '../services/storage';
import { ActiveTab } from '../types/erp';

interface SidebarProps {
  collapsed: boolean;
  onToggleCollapse: () => void;
  mobileOpen: boolean;
  onCloseMobile: () => void;
  onOpenCloudHistory: () => void;
  onOpenSecurity: () => void;
  onOpenAppearance: () => void;
  onLockSystem: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  collapsed,
  onToggleCollapse,
  mobileOpen,
  onCloseMobile,
  onOpenCloudHistory,
  onOpenSecurity,
  onOpenAppearance,
  onLockSystem,
}) => {
  const { activeTab, setActiveTab, data, impressoras, theme, setTheme, syncStatus } = useErp();

  const [openGroups, setOpenGroups] = useState({
    gestao: true,
    inventario: true,
    sistema: false,
  });

  const toggleGroup = (key: keyof typeof openGroups) => {
    setOpenGroups((prev) => ({ ...prev, [key]: !prev[key] }));
  };

  const pendingOrdersCount = data.listaPedidos.filter(
    (p) => !p.status || p.status === 'pendente'
  ).length;
  const openQuotesCount = data.orcamentos.filter(
    (o) => !o.status || o.status === 'aberto'
  ).length;
  const activeOpsCount = data.ordens.filter((o) => o.status !== 'concluido').length;

  const navigate = (tab: ActiveTab) => {
    setActiveTab(tab);
    onCloseMobile();
  };

  const quickCards: {
    id: ActiveTab;
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    count?: number;
  }[] = [
    { id: 'dashboard', label: 'Dashboard', icon: LayoutGrid },
    { id: 'calculadora', label: 'Composição de Preços', icon: Calculator },
    { id: 'orcamentos', label: 'Orçamentos', icon: FileText, count: openQuotesCount },
    { id: 'pedidos', label: 'Controle de Pedidos', icon: Package, count: pendingOrdersCount },
  ];

  const syncLabel =
    syncStatus === 'saving'
      ? 'Salvando...'
      : syncStatus === 'offline'
      ? 'Offline'
      : syncStatus === 'connecting'
      ? 'Conectando...'
      : 'Sincronizado';

  const SyncIcon =
    syncStatus === 'saving' || syncStatus === 'connecting'
      ? RefreshCw
      : syncStatus === 'offline'
      ? CloudOff
      : Cloud;

  const syncColor =
    syncStatus === 'offline'
      ? 'text-amber-600 dark:text-amber-400'
      : syncStatus === 'saving' || syncStatus === 'connecting'
      ? 'text-[var(--brand-primary)]'
      : 'text-emerald-600 dark:text-emerald-400';

  const renderNavContent = (isCollapsed: boolean) => (
    <div className="flex flex-col h-full justify-between bg-[var(--bg-surface)] border-r border-[var(--border-subtle)] select-none">
      {/* TOPO */}
      <div className="flex flex-col min-h-0 flex-1">
        <div
          className={`h-16 px-4 flex items-center border-b border-[var(--border-subtle)] shrink-0 ${
            isCollapsed ? 'justify-center' : 'justify-between'
          }`}
        >
          {!isCollapsed && (
            <button
              type="button"
              onClick={() => navigate('dashboard')}
              className="flex items-center gap-2.5 min-w-0 cursor-pointer"
            >
              <img
                src={MAVES_LOGO_URL}
                alt="Maves Studio 3D"
                className="w-9 h-9 rounded-full object-cover shrink-0 ring-1 ring-slate-200/80 dark:ring-slate-700/80 shadow-xs"
              />
              <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-slate-50 truncate">
                Maves Studio 3D
              </span>
            </button>
          )}

          {isCollapsed ? (
            <button
              type="button"
              onClick={onToggleCollapse}
              className="w-9 h-9 rounded-full overflow-hidden flex items-center justify-center ring-1 ring-slate-200/80 dark:ring-slate-700/80 shadow-xs cursor-pointer"
              title="Expandir menu"
            >
              <img
                src={MAVES_LOGO_URL}
                alt="Maves Studio 3D"
                className="w-full h-full object-cover"
              />
            </button>
          ) : (
            <div className="flex items-center gap-1">
              <button
                type="button"
                onClick={onToggleCollapse}
                className="hidden lg:flex p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Recolher menu"
              >
                <PanelLeftClose className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onCloseMobile}
                className="lg:hidden p-1.5 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 cursor-pointer"
                aria-label="Fechar menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          )}
        </div>

        {/* CONTEÚDO ROLÁVEL */}
        <div className="flex-1 overflow-y-auto px-3 py-4 space-y-5">
          {isCollapsed && (
            <div className="flex justify-center pb-1">
              <button
                type="button"
                onClick={onToggleCollapse}
                className="p-2 rounded-lg text-slate-400 hover:text-slate-700 dark:hover:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
                title="Expandir sidebar"
              >
                <PanelLeftOpen className="w-4 h-4" />
              </button>
            </div>
          )}

          {/* GRADE 2x2 ACESSO RÁPIDO */}
          {isCollapsed ? (
            <div className="flex flex-col items-center gap-1.5">
              {quickCards.map((card) => {
                const Icon = card.icon;
                const active = activeTab === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => navigate(card.id)}
                    title={card.label}
                    className={`relative w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)] border border-[var(--brand-border)]'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    {card.count !== undefined && card.count > 0 && (
                      <span className="absolute -top-1 -right-1 min-w-[16px] h-4 px-1 rounded-full bg-[var(--brand-primary)] text-white text-[10px] font-semibold flex items-center justify-center tabular-nums">
                        {card.count}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2">
              {quickCards.map((card) => {
                const Icon = card.icon;
                const active = activeTab === card.id;
                return (
                  <button
                    key={card.id}
                    type="button"
                    onClick={() => navigate(card.id)}
                    className={`relative p-3 rounded-xl border text-center flex flex-col items-center justify-center gap-1.5 min-h-[76px] transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--brand-soft)] border-[var(--brand-border)] text-[var(--brand-primary)]'
                        : 'bg-[var(--bg-surface)] border-[var(--border-subtle)] text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800/70'
                    }`}
                  >
                    {card.count !== undefined && card.count > 0 && (
                      <span
                        className={`absolute top-1.5 right-2 text-[10px] font-semibold tabular-nums ${
                          active
                            ? 'text-[var(--brand-primary)]'
                            : 'text-slate-400 dark:text-slate-500'
                        }`}
                      >
                        {card.count}
                      </span>
                    )}
                    <Icon
                      className={`w-4 h-4 shrink-0 ${
                        active ? 'text-[var(--brand-primary)]' : 'text-slate-500 dark:text-slate-400'
                      }`}
                    />
                    <span className="text-[11px] font-medium leading-tight">{card.label}</span>
                  </button>
                );
              })}
            </div>
          )}

          {/* GRUPOS SANFONA */}
          {isCollapsed ? (
            <div className="pt-3 border-t border-[var(--border-subtle)] flex flex-col items-center gap-1.5">
              {[
                { id: 'kanban' as ActiveTab, label: 'Chão de Fábrica', icon: FolderKanban },
                { id: 'financeiro' as ActiveTab, label: 'Financeiro', icon: Wallet },
                { id: 'analises' as ActiveTab, label: 'Análises', icon: BarChart3 },
                { id: 'estoque' as ActiveTab, label: 'Filamentos', icon: Layers },
                { id: 'materiais' as ActiveTab, label: 'Insumos Diretos', icon: Wrench },
                { id: 'impressoras' as ActiveTab, label: 'Impressoras', icon: Printer },
                { id: 'modelos' as ActiveTab, label: 'Modelos Salvos', icon: Archive },
              ].map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => navigate(item.id)}
                    title={item.label}
                    className={`w-10 h-10 rounded-xl flex items-center justify-center transition-colors cursor-pointer ${
                      active
                        ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)]'
                        : 'text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 hover:text-slate-900 dark:hover:text-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                  </button>
                );
              })}
              <button
                type="button"
                onClick={onOpenAppearance}
                title="Aparência / Cores"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <Palette className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenCloudHistory}
                title="Histórico na Nuvem"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <History className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={onOpenSecurity}
                title="Segurança / Senha"
                className="w-10 h-10 rounded-xl flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
              >
                <KeyRound className="w-4 h-4" />
              </button>
            </div>
          ) : (
            <div className="space-y-2 pt-2 border-t border-[var(--border-subtle)]">
              {/* GRUPO: GESTÃO */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('gestao')}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Briefcase className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    <span>Gestão</span>
                  </span>
                  {openGroups.gestao ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
                {openGroups.gestao && (
                  <div className="mt-1 pl-3 space-y-0.5">
                    {[
                      {
                        id: 'kanban' as ActiveTab,
                        label: 'Chão de Fábrica',
                        icon: FolderKanban,
                        count: activeOpsCount,
                      },
                      { id: 'financeiro' as ActiveTab, label: 'Financeiro', icon: Wallet },
                      { id: 'analises' as ActiveTab, label: 'Análises', icon: BarChart3 },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)] font-semibold'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          {item.count !== undefined && item.count > 0 ? (
                            <span className="text-[11px] tabular-nums opacity-75">
                              {item.count}
                            </span>
                          ) : active ? (
                            <ChevronRight className="w-3.5 h-3.5 shrink-0" />
                          ) : null}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* GRUPO: INVENTÁRIO */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('inventario')}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Layers className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    <span>Inventário</span>
                  </span>
                  {openGroups.inventario ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
                {openGroups.inventario && (
                  <div className="mt-1 pl-3 space-y-0.5">
                    {[
                      {
                        id: 'estoque' as ActiveTab,
                        label: 'Filamentos',
                        icon: Layers,
                        count: data.estoque.length,
                      },
                      {
                        id: 'materiais' as ActiveTab,
                        label: 'Insumos Diretos',
                        icon: Wrench,
                        count: data.materiaisDiretos.length,
                      },
                      {
                        id: 'impressoras' as ActiveTab,
                        label: 'Impressoras',
                        icon: Printer,
                        count: impressoras.length,
                      },
                      {
                        id: 'modelos' as ActiveTab,
                        label: 'Modelos Salvos',
                        icon: Archive,
                        count: data.catalogoProdutos.length,
                      },
                    ].map((item) => {
                      const Icon = item.icon;
                      const active = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          type="button"
                          onClick={() => navigate(item.id)}
                          className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                            active
                              ? 'bg-[var(--brand-soft)] text-[var(--brand-primary)] font-semibold'
                              : 'text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100'
                          }`}
                        >
                          <span className="flex items-center gap-2.5 truncate">
                            <Icon className="w-3.5 h-3.5 shrink-0" />
                            <span className="truncate">{item.label}</span>
                          </span>
                          <span className="text-[11px] tabular-nums opacity-70">{item.count}</span>
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              {/* GRUPO: SISTEMA */}
              <div>
                <button
                  type="button"
                  onClick={() => toggleGroup('sistema')}
                  className="w-full flex items-center justify-between px-2.5 py-2 rounded-lg text-xs font-semibold text-slate-700 dark:text-slate-200 hover:bg-slate-100 dark:hover:bg-slate-800/70 cursor-pointer"
                >
                  <span className="flex items-center gap-2.5">
                    <Settings className="w-4 h-4 text-slate-500 dark:text-slate-400" />
                    <span>Sistema</span>
                  </span>
                  {openGroups.sistema ? (
                    <ChevronDown className="w-3.5 h-3.5 text-slate-400" />
                  ) : (
                    <ChevronRight className="w-3.5 h-3.5 text-slate-400" />
                  )}
                </button>
                {openGroups.sistema && (
                  <div className="mt-1 pl-3 space-y-0.5">
                    <button
                      type="button"
                      onClick={() => {
                        onOpenAppearance();
                        onCloseMobile();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <Palette className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Aparência / Cores</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenCloudHistory();
                        onCloseMobile();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <History className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Histórico na Nuvem</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onOpenSecurity();
                        onCloseMobile();
                      }}
                      className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium text-slate-600 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800/70 hover:text-slate-900 dark:hover:text-slate-100 cursor-pointer"
                    >
                      <KeyRound className="w-3.5 h-3.5 shrink-0" />
                      <span className="truncate">Segurança / Senha</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>
      </div>

      {/* RODAPÉ */}
      <div className="p-3 border-t border-[var(--border-subtle)] space-y-2.5 shrink-0">
        {isCollapsed ? (
          <div className="flex flex-col items-center gap-2">
            <button
              type="button"
              onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')}
              title={theme === 'light' ? 'Mudar para modo escuro' : 'Mudar para modo claro'}
              className="w-9 h-9 rounded-lg flex items-center justify-center text-slate-500 dark:text-slate-400 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            >
              {theme === 'light' ? <Moon className="w-4 h-4" /> : <Sun className="w-4 h-4" />}
            </button>
            <button
              type="button"
              onClick={onLockSystem}
              title={`Bloquear sistema (${syncLabel})`}
              className="w-9 h-9 rounded-full bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center justify-center cursor-pointer"
            >
              M
            </button>
          </div>
        ) : (
          <>
            {/* SWITCH CLARO / ESCURO */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-slate-100 dark:bg-slate-800/80">
              <button
                type="button"
                onClick={() => setTheme('light')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  theme === 'light'
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200'
                }`}
              >
                <Sun className="w-3.5 h-3.5" />
                <span>Claro</span>
              </button>
              <button
                type="button"
                onClick={() => setTheme('dark')}
                className={`flex items-center justify-center gap-1.5 py-1.5 rounded-lg text-xs font-medium transition-colors cursor-pointer ${
                  theme === 'dark'
                    ? 'bg-slate-900 text-slate-100 shadow-xs'
                    : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Moon className="w-3.5 h-3.5" />
                <span>Escuro</span>
              </button>
            </div>

            {/* CARD USUÁRIO + SYNC STATUS + BLOQUEAR */}
            <div className="rounded-xl border border-[var(--border-subtle)] bg-slate-50/70 dark:bg-slate-900/50 p-2.5 flex items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <div className="w-8 h-8 rounded-full bg-[var(--brand-primary)] text-white text-xs font-bold flex items-center justify-center shrink-0">
                  M
                </div>
                <div className="min-w-0">
                  <div className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
                    Maves Studio
                  </div>
                  <button
                    type="button"
                    onClick={onOpenCloudHistory}
                    className={`flex items-center gap-1 text-[11px] font-medium cursor-pointer hover:underline ${syncColor}`}
                    title="Abrir histórico na nuvem"
                  >
                    <SyncIcon
                      className={`w-3 h-3 shrink-0 ${
                        syncStatus === 'saving' || syncStatus === 'connecting'
                          ? 'animate-spin'
                          : ''
                      }`}
                    />
                    <span className="truncate">{syncLabel}</span>
                  </button>
                </div>
              </div>
              <button
                type="button"
                onClick={onLockSystem}
                className="p-1.5 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-200/60 dark:hover:bg-slate-800 cursor-pointer shrink-0"
                title="Bloquear sistema"
                aria-label="Bloquear sistema"
              >
                <Lock className="w-4 h-4" />
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sidebar */}
      <aside
        className={`hidden lg:block shrink-0 h-screen sticky top-0 transition-[width] duration-200 ${
          collapsed ? 'w-[72px]' : 'w-[256px]'
        }`}
      >
        {renderNavContent(collapsed)}
      </aside>

      {/* Mobile Drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-950/50 backdrop-blur-[2px]"
            onClick={onCloseMobile}
          />
          <aside className="relative z-10 w-[272px] max-w-[85vw] h-full shadow-2xl">
            {renderNavContent(false)}
          </aside>
        </div>
      )}
    </>
  );
};
