import React, { useState } from 'react';
import { Menu } from 'lucide-react';
import { AppearanceModal } from './components/AppearanceModal';
import { CloudHistoryModal } from './components/CloudHistoryModal';
import { LockScreen } from './components/LockScreen';
import { SecurityModal } from './components/SecurityModal';
import { Sidebar } from './components/Sidebar';
import { ToastContainer } from './components/ToastContainer';
import { AnalisesPage } from './pages/AnalisesPage';
import { CalculadoraPage } from './pages/CalculadoraPage';
import { DashboardPage } from './pages/DashboardPage';
import { EstoquePage } from './pages/EstoquePage';
import { FinanceiroPage } from './pages/FinanceiroPage';
import { ImpressorasPage } from './pages/ImpressorasPage';
import { KanbanPage } from './pages/KanbanPage';
import { MateriaisPage } from './pages/MateriaisPage';
import { ModelosPage } from './pages/ModelosPage';
import { OrcamentosPage } from './pages/OrcamentosPage';
import { PedidosPage } from './pages/PedidosPage';
import { isUserAuthenticated, lockSystem } from './services/auth';
import { MAVES_LOGO_URL } from './services/brandTheme';
import { ErpProvider, useErp } from './services/storage';

const ErpShell: React.FC = () => {
  const { activeTab } = useErp();

  const [authenticated, setAuthenticated] = useState<boolean>(() => isUserAuthenticated());
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [cloudHistoryOpen, setCloudHistoryOpen] = useState(false);
  const [securityOpen, setSecurityOpen] = useState(false);
  const [appearanceOpen, setAppearanceOpen] = useState(false);

  const handleLock = () => {
    lockSystem();
    setAuthenticated(false);
  };

  if (!authenticated) {
    return (
      <>
        <LockScreen onUnlocked={() => setAuthenticated(true)} />
        <ToastContainer />
      </>
    );
  }

  const renderActivePage = () => {
    switch (activeTab) {
      case 'dashboard':
        return <DashboardPage />;
      case 'calculadora':
        return <CalculadoraPage />;
      case 'orcamentos':
        return <OrcamentosPage />;
      case 'pedidos':
        return <PedidosPage />;
      case 'kanban':
        return <KanbanPage />;
      case 'financeiro':
        return <FinanceiroPage />;
      case 'analises':
        return <AnalisesPage />;
      case 'estoque':
        return <EstoquePage />;
      case 'materiais':
        return <MateriaisPage />;
      case 'impressoras':
        return <ImpressorasPage />;
      case 'modelos':
        return <ModelosPage />;
      default:
        return <DashboardPage />;
    }
  };

  return (
    <div className="min-h-screen flex flex-col lg:flex-row bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      {/* BARRA SUPERIOR MOBILE */}
      <div className="lg:hidden sticky top-0 z-30 h-14 px-4 bg-[var(--bg-surface)] border-b border-[var(--border-subtle)] flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={() => setMobileMenuOpen(true)}
            className="p-2 -ml-2 rounded-lg text-slate-600 dark:text-slate-300 hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer"
            aria-label="Abrir menu"
          >
            <Menu className="w-5 h-5" />
          </button>
          <img
            src={MAVES_LOGO_URL}
            alt="Maves Studio 3D"
            className="w-8 h-8 rounded-full object-cover ring-1 ring-slate-200/80 dark:ring-slate-700/80"
          />
          <span className="font-bold text-sm tracking-tight text-slate-900 dark:text-slate-50">
            Maves Studio 3D
          </span>
        </div>
      </div>

      {/* SIDEBAR */}
      <Sidebar
        collapsed={sidebarCollapsed}
        onToggleCollapse={() => setSidebarCollapsed((v) => !v)}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onOpenCloudHistory={() => setCloudHistoryOpen(true)}
        onOpenSecurity={() => setSecurityOpen(true)}
        onOpenAppearance={() => setAppearanceOpen(true)}
        onLockSystem={handleLock}
      />

      {/* CONTEÚDO PRINCIPAL */}
      <main className="flex-1 min-w-0 p-4 sm:p-6 lg:p-8">
        <div className="max-w-[1360px] mx-auto w-full">{renderActivePage()}</div>
      </main>

      {/* MODAIS DO SISTEMA */}
      <AppearanceModal
        open={appearanceOpen}
        onClose={() => setAppearanceOpen(false)}
      />
      <CloudHistoryModal
        open={cloudHistoryOpen}
        onClose={() => setCloudHistoryOpen(false)}
      />
      <SecurityModal
        open={securityOpen}
        onClose={() => setSecurityOpen(false)}
        onLockNow={handleLock}
      />
      <ToastContainer />
    </div>
  );
};

export default function App() {
  return (
    <ErpProvider>
      <ErpShell />
    </ErpProvider>
  );
}
