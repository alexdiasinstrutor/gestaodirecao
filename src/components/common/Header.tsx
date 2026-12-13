import { LegalDocumentsAccess } from '../legal/LegalDocumentsAccess';
import React, { useState, useEffect, useRef } from 'react';
import {
  Car,
  Wifi,
  WifiOff,
  RefreshCw,
  Download,
  LogOut,
  UserCheck,
  Shield,
  GraduationCap,
  ChevronDown,
  QrCode,
  Key,
  ShieldCheck,
  Smartphone,
  Tablet,
  Monitor,
  LayoutGrid,
  Minimize2,
  BookOpen
} from 'lucide-react';
import { User, Organization } from '../../types';
import { db } from '../../lib/storage';
import { Logo } from './Logo';
import { SystemManualsModal } from './SystemManualsModal';
import { AuditProfileSwitchModal } from '../admin/AuditProfileSwitchModal';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';
import { usePWAInstall } from '../../hooks/usePWAInstall';
import { useInterfaceMode } from '../../hooks/useInterfaceMode';

interface HeaderProps {
  currentUser: User | null;
  currentOrg?: Organization;
  onLogout: () => void;
  onSwitchUser: (email: string) => void;
  onOpenLGPD: () => void;
  onOpenDossieAndAgents?: () => void;
  onOpenPixConfig?: () => void;
  onOpenEditProfile?: () => void;
  onOpenChangePassword?: () => void;
  onNavigate?: (tab: string) => void;
}

export const Header: React.FC<HeaderProps> = ({
  currentUser,
  currentOrg,
  onLogout,
  onSwitchUser,
  onOpenLGPD,
  onOpenDossieAndAgents,
  onOpenPixConfig,
  onOpenEditProfile,
  onOpenChangePassword,
  onNavigate
}) => {
  const { isOnline, isSyncing, pendingCount, lastSyncTime, syncError, triggerSync } = useOnlineStatus();
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const {
    deviceType,
    deviceLabel,
    isSimplified,
    toggleViewMode,
    setViewMode
  } = useInterfaceMode();
  const [showIOSModal, setShowIOSModal] = useState<boolean>(false);
  const [showSwitchMenu, setShowSwitchMenu] = useState<boolean>(false);
  const [showManualsModal, setShowManualsModal] = useState<boolean>(false);
  const [showAuditProfileModal, setShowAuditProfileModal] = useState<boolean>(false);
  const menuRef = useRef<HTMLDivElement>(null);

  const DeviceIcon =
    deviceType === 'MOBILE'
      ? Smartphone
      : deviceType === 'TABLET'
      ? Tablet
      : Monitor;

  // Fecha o menu de perfil automaticamente ao clicar fora ou pressionar ESC
  useEffect(() => {
    if (!showSwitchMenu) return;

    const handleClickOutside = (event: MouseEvent | TouchEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setShowSwitchMenu(false);
      }
    };

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setShowSwitchMenu(false);
      }
    };

    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    document.addEventListener('keydown', handleKeyDown);

    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [showSwitchMenu]);

  const getRoleLabel = (role?: string) => {
    switch (role) {
      case 'SUPER_ADMIN':
        return { label: 'Admin Master', color: 'bg-purple-100 text-purple-800 border-purple-200' };
      case 'ADMIN_ORG':
      case 'INSTRUTOR':
        return { label: 'Instrutor / CFC', color: 'bg-blue-100 text-blue-800 border-blue-200' };
      case 'ALUNO':
        return { label: 'Área do Aluno', color: 'bg-emerald-100 text-emerald-800 border-emerald-200' };
      default:
        return { label: 'Visitante', color: 'bg-slate-100 text-slate-700 border-slate-200' };
    }
  };

  const roleInfo = getRoleLabel(currentUser?.papel);

  return (
    <header className="sticky top-0 z-40 bg-slate-900 border-b border-slate-800 text-white shadow-md">
      <LegalDocumentsAccess />
      <div className="max-w-[1600px] mx-auto px-3 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-14 sm:h-16">
          {/* Logo & App Title - Gestão AD (Auto Direção) */}
          <div className="flex items-center gap-2 sm:gap-3.5 min-w-0 flex-1">
            <Logo theme="dark" size="sm" showSubtitle={false} className="header-brand shrink-0" />
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5 sm:gap-2">
                <span className="hidden md:inline-block text-xs font-semibold tracking-wider uppercase px-2 py-0.5 rounded bg-sky-500/10 text-sky-300 border border-sky-400/20 shrink-0">
                  Auto Direção
                </span>
                {currentOrg?.nome && currentOrg.nome !== 'Gestão AD (Auto Direção)' && (
                  <span className="text-xs text-slate-400 font-medium truncate max-w-[200px] lg:max-w-xs">
                    · {currentOrg.nome}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Right Header Actions */}
          <div className="flex items-center gap-1 sm:gap-2 shrink-0">
            {/* Interface Mode Detector & Toggle (Mobile Simplificado vs Modo Normal Completo) */}
            <button
              type="button"
              onClick={toggleViewMode}
              aria-label={isSimplified ? 'Ativar visualização completa' : 'Ativar visualização essencial'}
              className={`hidden sm:flex items-center gap-1 px-2 py-1.5 rounded-lg text-xs sm:text-xs font-bold transition-all cursor-pointer border shrink-0 ${
                isSimplified
                  ? 'bg-sky-600/90 hover:bg-sky-500 border-sky-400/50 text-white shadow-xs'
                  : 'bg-slate-800/90 hover:bg-slate-700 border-slate-700 text-slate-200'
              }`}
              title={
                isSimplified
                  ? `Interface detectada: ${deviceLabel}. Atualmente no Modo Simplificado (Essencial). Clique para ativar o Modo Normal com todos os menus.`
                  : `Interface detectada: ${deviceLabel}. Atualmente no Modo Normal (Completo). Clique para ativar o Modo Mobile Simplificado.`
              }
            >
              <DeviceIcon className="w-3.5 h-3.5 text-sky-300 shrink-0" />
              <span className="hidden lg:inline text-xs text-slate-300 font-normal">
                {deviceLabel}:
              </span>
              <span className="hidden sm:inline">{isSimplified ? 'Ver modo completo' : 'Ver modo essencial'}</span>
            </button>

            {/* Dossiê & Agentes de Segurança Button - EXCLUSIVO DO ADMINISTRADOR MASTER */}
            {onOpenDossieAndAgents && (currentUser?.papel === 'SUPER_ADMIN' || currentUser?.email === 'cassiordcosta@gmail.com') && (
              <button
                type="button"
                onClick={onOpenDossieAndAgents}
                className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 bg-emerald-950/80 hover:bg-emerald-900 border border-emerald-500/40 text-emerald-300 rounded-lg text-xs font-bold transition-all cursor-pointer shadow-xs shrink-0"
                title="Dossiê Técnico e Agentes de Segurança (Acesso Exclusivo do Administrador)"
              >
                <Shield className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span className="hidden sm:inline text-xs sm:text-xs">Dossiê</span>
                <span className="hidden xl:inline text-xs sm:text-xs">& Validação</span>
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              </button>
            )}

            {/* Online / Offline Sync Badge */}
            <div className="flex items-center shrink-0">
              {isOnline ? (
                <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-emerald-950/60 border border-emerald-600/40 text-emerald-300 text-xs sm:text-xs">
                  <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                  <span className="hidden md:inline font-medium">Online</span>
                  <button
                    type="button"
                    onClick={() => {
                      void triggerSync();
                    }}
                    disabled={isSyncing}
                    className={`ml-0.5 px-1.5 py-0.5 rounded text-xs font-mono flex items-center gap-1 cursor-pointer transition-colors ${
                      syncError
                        ? 'bg-amber-700/70 hover:bg-amber-600 text-amber-100'
                        : pendingCount > 0
                        ? 'bg-emerald-700/80 hover:bg-emerald-600 text-white'
                        : 'bg-emerald-800/50 hover:bg-emerald-700/70 text-emerald-200'
                    }`}
                    title={
                      syncError
                        ? `Erro parcial ao sincronizar: ${syncError}. Clique para tentar novamente.`
                        : lastSyncTime
                        ? `Último sincronismo às ${lastSyncTime}. Clique para sincronizar agora.`
                        : 'Sincronizar dados com a nuvem agora'
                    }
                  >
                    <RefreshCw className={`w-3 h-3 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span className="hidden sm:inline">
                      {isSyncing ? 'Sincronizando...' : pendingCount > 0 ? 'Sync' : 'Sincronizar'}
                    </span>
                    {pendingCount > 0 && !isSyncing && <span>({pendingCount})</span>}
                  </button>
                </div>
              ) : (
                <div className="flex items-center gap-1 px-1.5 py-1 rounded-lg bg-amber-950/70 border border-amber-600/50 text-amber-300 text-xs sm:text-xs font-medium">
                  <WifiOff className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="hidden sm:inline">Offline</span>
                  {pendingCount > 0 && (
                    <span className="px-1 py-0.5 rounded bg-amber-800 text-xs font-mono">
                      {pendingCount}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* PWA Install Button */}
            {!isInstalled && isInstallable && (
              <button
                onClick={install}
                className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 bg-blue-600 hover:bg-blue-500 text-white rounded-lg text-xs font-semibold shadow-xs transition-colors cursor-pointer touch-target"
                title="Instalar aplicativo no Android / Computador"
              >
                <Download className="w-3.5 h-3.5" />
                Instalar App
              </button>
            )}

            {!isInstalled && isIOS && (
              <button
                onClick={() => setShowIOSModal(true)}
                className="hidden sm:flex items-center gap-1.5 px-2.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 rounded-lg text-xs font-medium transition-colors"
              >
                <Download className="w-3.5 h-3.5" />
                Instalar no iOS
              </button>
            )}

            {/* System Manuals Button (Profile-scoped: Aluno=1, Instrutor=1, Master=3) */}
            {currentUser && (
              <button
                type="button"
                onClick={() => setShowManualsModal(true)}
                className="flex items-center gap-1 px-2 py-1.5 sm:px-2.5 sm:py-1.5 rounded-lg bg-sky-950/75 hover:bg-sky-900 border border-sky-500/40 text-sky-200 hover:text-white text-xs font-bold transition-colors cursor-pointer shrink-0"
                title={
                  currentUser.papel === 'SUPER_ADMIN'
                    ? 'Manuais Oficiais do Sistema (Aluno, Instrutor e Administrador)'
                    : currentUser.papel === 'ALUNO'
                    ? 'Manual Oficial do Aluno (PDF 300 DPI)'
                    : 'Manual Oficial do Instrutor / CFC (PDF 300 DPI)'
                }
                aria-label="Manuais do Sistema"
              >
                <BookOpen className="w-3.5 h-3.5 text-sky-300 shrink-0" />
                <span className="hidden md:inline">
                  {currentUser.papel === 'SUPER_ADMIN' ? 'Manuais' : 'Manual'}
                </span>
              </button>
            )}

            {/* LGPD & Compliance Button */}
            <button
              onClick={onOpenLGPD}
              className="p-1.5 sm:p-2 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors cursor-pointer"
              title="LGPD e Proteção de Dados"
              aria-label="LGPD e Proteção de Dados"
            >
              <Shield className="w-4 h-4" />
            </button>

            {/* User Profile & Quick Switch Menu */}
            {currentUser && (
              <div ref={menuRef} className="relative">
                <button
                  onClick={() => setShowSwitchMenu(!showSwitchMenu)}
                  className="flex items-center gap-2 pl-2 pr-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-left transition-colors cursor-pointer"
                >
                  <div className="w-7 h-7 rounded-full bg-blue-600 text-white flex items-center justify-center font-bold text-xs uppercase">
                    {currentUser.nome.charAt(0)}
                  </div>
                  <div className="hidden md:block">
                    <p className="text-xs font-semibold text-white leading-tight truncate max-w-[120px]">
                      {currentUser.nome.split(' ')[0]}
                    </p>
                    <span className="text-xs text-slate-400 font-medium block leading-tight">
                      {roleInfo.label}
                    </span>
                  </div>
                  <ChevronDown className={`w-3.5 h-3.5 text-slate-400 transition-transform duration-150 ${showSwitchMenu ? 'rotate-180' : ''}`} />
                </button>

                {/* Invisible click-away backdrop */}
                {showSwitchMenu && (
                  <div
                    className="fixed inset-0 z-40 bg-transparent cursor-default"
                    onClick={() => setShowSwitchMenu(false)}
                    aria-hidden="true"
                  />
                )}

                {/* Dropdown Menu */}
                {showSwitchMenu && (
                  <div data-ui-popover role="region" aria-label="Opções do perfil" className="absolute right-0 mt-2 w-64 max-w-[calc(100vw-1.5rem)] max-h-[calc(100dvh-5rem)] overflow-y-auto bg-white rounded-xl shadow-xl border border-slate-200 py-2 text-slate-800 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
                    <div className="px-4 py-2 border-b border-slate-100">
                      <p className="text-xs text-slate-500 font-medium">Conectado como</p>
                      <p className="text-sm font-bold text-slate-900 truncate">{currentUser.nome}</p>
                      <p className="text-xs text-slate-500 font-mono truncate">{currentUser.email}</p>
                      <div className="mt-1 flex items-center gap-1.5 flex-wrap">
                        <span className={`text-xs font-semibold px-2 py-0.5 rounded-md border ${roleInfo.color}`}>
                          {roleInfo.label}
                        </span>
                        <span className="text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-700 border border-slate-200 flex items-center gap-1">
                          <DeviceIcon className="w-3 h-3 text-blue-600" />
                          {deviceLabel}
                        </span>
                      </div>
                    </div>

                    {/* Alternador de Modo de Visualização (Simplificado vs Completo) */}
                    <div className="px-2 py-1.5 border-b border-slate-100">
                      <p className="px-2 py-0.5 text-xs font-bold uppercase tracking-wider text-slate-400">
                        Modo de Tela ({deviceLabel})
                      </p>
                      <div className="grid grid-cols-2 gap-1 mt-1">
                        <button
                          type="button"
                          onClick={() => {
                            setViewMode('SIMPLIFIED');
                            setShowSwitchMenu(false);
                          }}
                          className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors border ${
                            isSimplified
                              ? 'bg-sky-600 text-white border-sky-600 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <Minimize2 className="w-3 h-3 shrink-0" />
                          <span>Simplificado</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setViewMode('FULL');
                            setShowSwitchMenu(false);
                          }}
                          className={`px-2 py-1.5 rounded-lg text-xs font-bold flex items-center justify-center gap-1 cursor-pointer transition-colors border ${
                            !isSimplified
                              ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                              : 'bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100'
                          }`}
                        >
                          <LayoutGrid className="w-3 h-3 shrink-0" />
                          <span>Modo Normal</span>
                        </button>
                      </div>
                    </div>

                    {/* Manuais Oficiais do Sistema (acesso por perfil) */}
                    <div className="px-2 py-1.5 border-b border-slate-100">
                      <button
                        type="button"
                        onClick={() => {
                          setShowSwitchMenu(false);
                          setShowManualsModal(true);
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-sky-50 text-sky-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                      >
                        <BookOpen className="w-3.5 h-3.5 text-sky-600" />
                        <span>
                          {currentUser.papel === 'SUPER_ADMIN'
                            ? 'Manuais do Sistema (3 Perfis)'
                            : currentUser.papel === 'ALUNO'
                            ? 'Manual do Aluno (PDF)'
                            : 'Manual do Instrutor (PDF)'}
                        </span>
                      </button>
                    </div>

                    {/* Atalho Master: Equipe Master & Troca de Senha */}
                    {currentUser.papel === 'SUPER_ADMIN' && onNavigate && (
                      <div className="px-2 py-1.5 border-b border-slate-100">
                        <button
                          onClick={() => {
                            setShowSwitchMenu(false);
                            onNavigate('ADMIN');
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-purple-50 text-purple-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <ShieldCheck className="w-3.5 h-3.5 text-purple-600" />
                          <span>Equipe Master & Senhas</span>
                        </button>
                      </div>
                    )}

                    {/* Meus Dados & Registro DETRAN (Instrutor / Gestor CFC) */}
                    {onOpenEditProfile && (currentUser.papel === 'INSTRUTOR' || currentUser.papel === 'ADMIN_ORG') && (
                      <div className="px-2 py-1.5 border-b border-slate-100">
                        <button
                          onClick={() => {
                            setShowSwitchMenu(false);
                            onOpenEditProfile();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-blue-50 text-blue-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <UserCheck className="w-3.5 h-3.5 text-blue-600" />
                          <span>Meus Dados & Registro DETRAN</span>
                        </button>
                      </div>
                    )}

                    {/* PIX Quick Action for Instructors and Admins */}
                    {onOpenPixConfig && currentUser.papel !== 'ALUNO' && (
                      <div className="px-2 py-1.5 border-b border-slate-100">
                        <button
                          onClick={() => {
                            setShowSwitchMenu(false);
                            onOpenPixConfig();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-emerald-50 text-emerald-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <QrCode className="w-3.5 h-3.5 text-emerald-600" />
                          <span>Configurar Chave PIX</span>
                        </button>
                      </div>
                    )}

                    {/* Alterar Minha Senha (todos os perfis logados: Instrutor, Aluno, Admin) */}
                    {onOpenChangePassword && (
                      <div className="px-2 py-1.5 border-b border-slate-100">
                        <button
                          type="button"
                          onClick={() => {
                            setShowSwitchMenu(false);
                            onOpenChangePassword();
                          }}
                          className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-blue-50 text-blue-700 font-semibold flex items-center gap-2 cursor-pointer transition-colors"
                        >
                          <Key className="w-3.5 h-3.5 text-blue-600" />
                          <span>Alterar Minha Senha</span>
                        </button>
                      </div>
                    )}

                    {/* Auditar Perfil (Master) — Botão dedicado que abre a modal de busca por tipo e nome */}
                    {currentUser.papel === 'SUPER_ADMIN' && (
                      <div className="px-2 py-1.5 border-b border-slate-100">
                        <p className="px-2 py-1 text-xs font-semibold uppercase tracking-wider text-slate-400">
                          Auditar Perfil (Master)
                        </p>
                        <button
                          type="button"
                          onClick={() => {
                            setShowSwitchMenu(false);
                            setShowAuditProfileModal(true);
                          }}
                          className="w-full text-left px-2.5 py-2 rounded-lg text-xs bg-purple-50 hover:bg-purple-100 text-purple-800 font-bold flex items-center justify-between gap-2 transition-colors cursor-pointer"
                        >
                          <span className="flex items-center gap-2">
                            <UserCheck className="w-3.5 h-3.5 text-purple-600 shrink-0" />
                            <span>Acessar Perfil</span>
                          </span>
                          <span className="text-[10px] font-extrabold px-1.5 py-0.5 rounded bg-purple-600 text-white">
                            Buscar
                          </span>
                        </button>
                      </div>
                    )}

                    <div className="px-2 pt-1">
                      <button
                        onClick={() => {
                          setShowSwitchMenu(false);
                          onLogout();
                        }}
                        className="w-full text-left px-2.5 py-1.5 rounded-lg text-xs hover:bg-red-50 text-red-600 font-semibold flex items-center gap-2 cursor-pointer"
                      >
                        <LogOut className="w-3.5 h-3.5" />
                        <span>Sair do Sistema</span>
                      </button>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* System Manuals Modal (RBAC por perfil) */}
      <SystemManualsModal
        isOpen={showManualsModal}
        onClose={() => setShowManualsModal(false)}
        role={currentUser?.papel}
      />

      {/* Audit Profile Modal (Exclusivo Master: escolher tipo, digitar nome e acessar perfil) */}
      {currentUser?.papel === 'SUPER_ADMIN' && (
        <AuditProfileSwitchModal
          isOpen={showAuditProfileModal}
          onClose={() => setShowAuditProfileModal(false)}
          currentUserId={currentUser.id}
          onSelectProfile={(email) => onSwitchUser(email)}
        />
      )}

      {/* iOS Install Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm p-4">
          <div className="bg-white text-slate-900 rounded-2xl max-w-sm w-full p-6 shadow-2xl">
            <h3 className="text-lg font-bold text-slate-900">Como instalar no iPhone/iPad</h3>
            <div className="mt-3 text-xs text-slate-600 space-y-2">
              <p>1. Toque no botão de <strong>Compartilhar</strong> (ícone com quadrado e seta para cima) na barra do Safari.</p>
              <p>2. Role a lista e selecione <strong>Adicionar à Tela de Início</strong>.</p>
              <p>3. Toque em <strong>Adicionar</strong> no canto superior direito.</p>
            </div>
            <button
              onClick={() => setShowIOSModal(false)}
              className="mt-5 w-full bg-slate-900 text-white text-xs font-semibold py-2.5 rounded-xl hover:bg-slate-800"
            >
              Entendi
            </button>
          </div>
        </div>
      )}
    </header>
  );
};
