import { DataUpdateBar } from './components/common/DataUpdateBar';
import React, { Suspense, useState, useEffect, useCallback } from 'react';
import {
  LayoutDashboard,
  DollarSign,
  Users,
  Calendar,
  MessageSquare,
  FileText,
  Shield,
  WifiOff,
  RefreshCw,
  LogOut,
  HeartPulse,
  Smartphone,
  Tablet,
  Monitor,
  LayoutGrid,
  Minimize2,
  MapPin,
  Car,
  Navigation,
  ChevronsLeft,
  ChevronsRight,
  Plus,
  ChevronUp,
  Wallet,
  Receipt
} from 'lucide-react';

const AccountingStandaloneApp = React.lazy(() => import('./accounting/AccountingStandaloneApp'));
import {
  db,
  initDatabase,
  syncFromSupabase,
  syncPublicBootstrapFromSupabase,
  SUPABASE_SYNCED_EVENT
} from './lib/storage';
import { authService } from './lib/authService';
import { isSupabaseEnabled, supabase } from './lib/supabaseClient';
import { User, Organization, SaaSPlanType } from './types';
import { Header } from './components/common/Header';
import { InAppTurboAssistant } from './components/common/InAppTurboAssistant';
import { PartnerNetworkView } from './components/instructor/PartnerNetworkView';
import { getPartnerByUserId, PARTNER_DATA_UPDATED_EVENT } from './lib/partnerCommissions';
import { TwoFactorModal } from './components/common/TwoFactorModal';
import { AuditLogViewer } from './components/common/AuditLogViewer';
import { LoginScreen } from './components/auth/LoginScreen';
import { PublicLandingPage } from './components/public/PublicLandingPage';
import { InstructorLocatorMapModal } from './components/auth/InstructorLocatorMapModal';
import { InstructorRegisterModal } from './components/auth/InstructorRegisterModal';
import { StudentInviteModal } from './components/auth/StudentInviteModal';
import { StudentSelfRegisterModal } from './components/auth/StudentSelfRegisterModal';
import { InstructorDashboard } from './components/instructor/InstructorDashboard';
import { InstructorGeoDemandView } from './components/instructor/InstructorGeoDemandView';
import { VehiclesView } from './components/instructor/VehiclesView';
import { FinanceView } from './components/instructor/FinanceView';
import { FinancialHealthView } from './components/instructor/FinancialHealthView';
import { PersonalWealthView } from './components/instructor/PersonalWealthView';
import { StudentsView } from './components/instructor/StudentsView';
import { ScheduleView } from './components/instructor/ScheduleView';
import { WhatsAppRemindersView } from './components/instructor/WhatsAppRemindersView';
import { ReportsView } from './components/instructor/ReportsView';
import { StudentPortal } from './components/student/StudentPortal';
import { AdminMasterPanel } from './components/admin/AdminMasterPanel';
import { SecurityAgentsModal } from './components/common/SecurityAgentsModal';
import { PixConfigModal } from './components/common/PixConfigModal';
import { InstructorEditModal } from './components/common/InstructorEditModal';
import { ResetPasswordFromLinkModal } from './components/auth/ResetPasswordFromLinkModal';
import { ChangeMyPasswordModal } from './components/common/ChangeMyPasswordModal';
import { SmartScrollNav } from './components/common/SmartScrollNav';
import { LessonCheckinView } from './components/common/LessonCheckinView';
import { useOnlineStatus } from './hooks/useOnlineStatus';
import { useInterfaceMode } from './hooks/useInterfaceMode';
import { canAccessModule } from './lib/saasPlans';

export default function App() {
  // Inicializa o usuário a partir da sessão ativa no localStorage (válida por 60 minutos)
  const [currentUser, setCurrentUser] = useState<User | null>(() => {
    initDatabase();
    return db.getCurrentUser();
  });

  const [currentOrg, setCurrentOrg] = useState<Organization>(() => {
    const user = db.getCurrentUser();
    const org = user ? db.getOrganization(user.organizacaoId) : undefined;
    return (
      org ||
      db.getOrganizations()[0] || {
        id: user?.organizacaoId || 'org_direcao_certa_01',
        nome: 'Auto Direção - Gestão de Aulas',
        tipo: 'INSTRUTOR_AUTONOMO',
        cnpjCpf: '00.000.000/0001-00',
        telefone: '(31) 98796-9608',
        email: 'contato@gestaodirecao.com.br',
        cidade: 'Betim',
        estado: 'MG',
        status: 'ATIVO',
        plano: 'MASTER',
        criadoEm: new Date().toISOString()
      }
    );
  });

  // Active navigation tab for Instructors / Admin
  const [activeTab, setActiveTab] = useState<string>(() => {
    const user = db.getCurrentUser();
    if (user && user.papel === 'SUPER_ADMIN') {
      return 'ADMIN';
    }
    return 'DASHBOARD';
  });

  const MASTER_IMPERSONATOR_KEY = 'agd_master_impersonator_email';
  const [masterImpersonatorEmail, setMasterImpersonatorEmail] = useState<string | null>(() => {
    try {
      return sessionStorage.getItem(MASTER_IMPERSONATOR_KEY);
    } catch {
      return null;
    }
  });

  // 2FA pending state
  const [pending2FAUser, setPending2FAUser] = useState<User | null>(null);
  const [partnerFlagVersion, setPartnerFlagVersion] = useState(0);
  const [jwtSessionExpired, setJwtSessionExpired] = useState<boolean>(false);
  const [isSidebarCollapsed, setIsSidebarCollapsed] = useState<boolean>(() => {
    try {
      return localStorage.getItem('agd_sidebar_collapsed') === '1';
    } catch {
      return false;
    }
  });
  const [showAllSidebarItems, setShowAllSidebarItems] = useState<boolean>(false);
  const [viewportMetrics, setViewportMetrics] = useState<{ width: number; height: number }>(() => ({
    width: typeof window !== 'undefined' ? window.innerWidth : 1280,
    height: typeof window !== 'undefined' ? window.innerHeight : 900,
  }));

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const onResize = () => {
      setViewportMetrics({ width: window.innerWidth, height: window.innerHeight });
    };
    window.addEventListener('resize', onResize);
    return () => window.removeEventListener('resize', onResize);
  }, []);

  const toggleSidebarCollapsed = useCallback(() => {
    setIsSidebarCollapsed((prev) => {
      const next = !prev;
      try {
        localStorage.setItem('agd_sidebar_collapsed', next ? '1' : '0');
      } catch {
        // fallback sem localStorage
      }
      return next;
    });
  }, []);

  useEffect(() => {
    const onPartnerUpdated = () => setPartnerFlagVersion((v) => v + 1);
    window.addEventListener(PARTNER_DATA_UPDATED_EVENT, onPartnerUpdated);
    return () => window.removeEventListener(PARTNER_DATA_UPDATED_EVENT, onPartnerUpdated);
  }, []);

  // Modals & Public Site Navigation
  // Padrão na raiz (/) do app: abre DIRETO no Login para não impactar instrutores já ativos.
  // O Site Institucional fica em endereço dedicado (/site, /divulgacao, ?site=1) ou em um
  // 2º projeto/domínio na Vercel configurado com VITE_DEFAULT_PUBLIC_VIEW=LANDING.
  const [publicView, setPublicView] = useState<'LANDING' | 'LOGIN'>(() => {
    if (typeof window === 'undefined') return 'LOGIN';
    const path = window.location.pathname.toLowerCase();
    const params = new URLSearchParams(window.location.search);
    const isStandalonePWA =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(display-mode: standalone)').matches;
    if (
      path.startsWith('/app') ||
      path.startsWith('/login') ||
      params.get('login') === '1' ||
      params.has('instrutor') ||
      params.has('convite') ||
      isStandalonePWA
    ) {
      return 'LOGIN';
    }
    if (
      path.startsWith('/site') ||
      path.startsWith('/divulgacao') ||
      params.get('site') === '1'
    ) {
      return 'LANDING';
    }
    return import.meta.env.VITE_DEFAULT_PUBLIC_VIEW === 'LANDING' ? 'LANDING' : 'LOGIN';
  });
  const [postLoginTargetTab, setPostLoginTargetTab] = useState<string | null>(null);
  const [isAccountingRoute, setIsAccountingRoute] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    return window.location.pathname.toLowerCase().startsWith('/contabil');
  });
  const [selectedRegisterPlanId, setSelectedRegisterPlanId] = useState<SaaSPlanType | undefined>(undefined);
  const [showPublicLocatorMap, setShowPublicLocatorMap] = useState<boolean>(false);
  const [showInstructorRegisterModal, setShowInstructorRegisterModal] = useState<boolean>(false);
  const [showStudentSelfRegisterModal, setShowStudentSelfRegisterModal] = useState<boolean>(false);
  const [showStudentInviteModal, setShowStudentInviteModal] = useState<boolean>(false);
  const [showLGPDModal, setShowLGPDModal] = useState<boolean>(false);
  const [showSecurityAgentsModal, setShowSecurityAgentsModal] = useState<boolean>(false);
  const [showPixConfigModal, setShowPixConfigModal] = useState<boolean>(false);
  const [showEditProfileModal, setShowEditProfileModal] = useState<boolean>(false);
  const [showChangeMyPasswordModal, setShowChangeMyPasswordModal] = useState<boolean>(false);
  const [passwordRecoverySession, setPasswordRecoverySession] = useState<{ open: boolean; email?: string }>({
    open: false
  });

  // Parâmetros de link de convite (Deep link / URL Query)
  const [inviteParams, setInviteParams] = useState<{
    instrutorId?: string;
    cupom?: string;
    convite?: string;
  } | null>(null);

  // Finaliza o login persistindo a sessão por 60 minutos
  const finalizeLogin = useCallback((user: User) => {
    db.setCurrentUser(user);
    setCurrentUser(user);
    const org = db.getOrganization(user.organizacaoId);
    if (org) setCurrentOrg(org);
    setPending2FAUser(null);
    if (user.papel === 'SUPER_ADMIN') {
      setActiveTab(postLoginTargetTab || 'ADMIN');
    } else if (postLoginTargetTab && user.papel !== 'ALUNO') {
      setActiveTab(postLoginTargetTab);
    } else {
      setActiveTab('DASHBOARD');
    }
    setPostLoginTargetTab(null);
    setPublicView('LOGIN');
    setJwtSessionExpired(false);
  }, []);

  // Encerra a sessão e limpa credenciais ativas
  const handleLogout = useCallback(() => {
    try {
      sessionStorage.removeItem(MASTER_IMPERSONATOR_KEY);
    } catch {
      // fallback sem sessionStorage
    }
    setMasterImpersonatorEmail(null);
    db.setCurrentUser(null);
    setCurrentUser(null);
    setPending2FAUser(null);
    setJwtSessionExpired(false);
    authService.signOut().catch(() => {});
  }, []);

  // Verifica se a sessão JWT do Supabase está ativa quando há usuário autenticado em cache local
  useEffect(() => {
    if (!currentUser || !isSupabaseEnabled()) {
      setJwtSessionExpired(false);
      return;
    }
    let active = true;
    authService
      .getSessionSummary()
      .then((summary) => {
        if (active) {
          setJwtSessionExpired(!summary.authenticated);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [currentUser?.id]);

  // Initialize storage & seeds on mount, then hydrate from Supabase apenas quando houver sessão ativa
  useEffect(() => {
    initDatabase();
    const activeAtMount = db.getCurrentUser();
    if (!activeAtMount) {
      syncPublicBootstrapFromSupabase().catch(() => {});
      return;
    }
    syncFromSupabase({ skipIfRecentMs: 5000 }).then(() => {
      // Atualiza os dados locais a partir do Supabase sem deslogar o usuário ativo
      const activeUser = db.getCurrentUser();
      if (activeUser) {
        const freshUser = db.getUserById(activeUser.id) || activeUser;
        setCurrentUser(freshUser);
        const org = db.getOrganization(freshUser.organizacaoId);
        if (org) setCurrentOrg(org);
      } else {
        setCurrentOrg(db.getOrganizations()[0]);
      }
    });
  }, []);

  // Sincronização em tempo real com o Supabase ao retornar foco ou alternar visibilidade quando autenticado
  useEffect(() => {
    let lastSync = 0;
    const triggerSync = () => {
      if (!db.getCurrentUser()) return;
      const now = Date.now();
      if (now - lastSync < 10000) return; // throttle 10 segundos
      lastSync = now;
      syncFromSupabase({ skipIfRecentMs: 10000 }).then(() => {
        const activeUser = db.getCurrentUser();
        if (activeUser) {
          const freshUser = db.getUserById(activeUser.id) || activeUser;
          setCurrentUser(freshUser);
        }
      }).catch(console.error);
    };

    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        triggerSync();
      }
    };

    window.addEventListener('focus', triggerSync);
    document.addEventListener('visibilitychange', handleVisibility);

    return () => {
      window.removeEventListener('focus', triggerSync);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, []);

  // Sincronização em background ao navegar entre abas do sistema (reaproveita singleflight)
  useEffect(() => {
    if (currentUser) {
      syncFromSupabase({ skipIfRecentMs: 8000 }).catch(() => {});
    }
  }, [activeTab, currentUser?.id]);

  // Reidrata usuário/organização assim que uma sincronização em background concluir
  useEffect(() => {
    const onSynced = () => {
      const active = db.getCurrentUser();
      if (!active) return;
      const freshUser = db.getUserById(active.id) || active;
      setCurrentUser(freshUser);
      const freshOrg = db.getOrganization(freshUser.organizacaoId);
      if (freshOrg) setCurrentOrg(freshOrg);
    };
    window.addEventListener(SUPABASE_SYNCED_EVENT, onSynced);
    return () => window.removeEventListener(SUPABASE_SYNCED_EVENT, onSynced);
  }, []);

  // Monitoramento de expiração de sessão (mínimo 60min) e renovação por atividade do usuário
  useEffect(() => {
    if (!currentUser) return;

    // Renova a sessão enquanto o usuário estiver interagindo (throttle de 60 segundos)
    let lastActivity = Date.now();
    const handleActivity = () => {
      const now = Date.now();
      if (now - lastActivity > 60 * 1000) {
        lastActivity = now;
        db.refreshSession();
      }
    };

    window.addEventListener('mousemove', handleActivity, { passive: true });
    window.addEventListener('keydown', handleActivity, { passive: true });
    window.addEventListener('click', handleActivity, { passive: true });
    window.addEventListener('touchstart', handleActivity, { passive: true });
    window.addEventListener('scroll', handleActivity, { passive: true });

    // Verificação de expiração periódica a cada 30 segundos
    const checkInterval = setInterval(() => {
      const active = db.getCurrentUser();
      if (!active) {
        // Sessão expirou (> 60 minutos sem nenhuma atividade)
        handleLogout();
      }
    }, 30 * 1000);

    return () => {
      window.removeEventListener('mousemove', handleActivity);
      window.removeEventListener('keydown', handleActivity);
      window.removeEventListener('click', handleActivity);
      window.removeEventListener('touchstart', handleActivity);
      window.removeEventListener('scroll', handleActivity);
      clearInterval(checkInterval);
    };
  }, [currentUser, handleLogout]);

  // Escuta evento PASSWORD_RECOVERY do Supabase Auth quando usuário clica no link de redefinição do e-mail
  useEffect(() => {
    if (!isSupabaseEnabled() || !supabase) return;
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      const hash = window.location.hash || '';
      if (params.get('recovery') === '1' || hash.includes('type=recovery')) {
        supabase.auth.getSession().then(({ data }) => {
          if (data?.session) {
            setPasswordRecoverySession({ open: true, email: data.session.user?.email });
          }
        }).catch(() => {});
      }
    }
    const { data: listener } = supabase.auth.onAuthStateChange((event, session) => {
      if (event === 'PASSWORD_RECOVERY') {
        setPasswordRecoverySession({ open: true, email: session?.user?.email });
      }
    });
    return () => {
      listener?.subscription?.unsubscribe();
    };
  }, []);

  // Detecção de Link de Convite na URL ao iniciar
  useEffect(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      const convite = params.get('convite');
      const instrutorId =
        params.get('instrutorId') ||
        params.get('inst') ||
        params.get('ref') ||
        params.get('codigo') ||
        params.get('instrutor') ||
        convite;
      const cupom = params.get('cupom') || params.get('desconto') || params.get('cupomDesconto');

      if (convite || instrutorId || cupom) {
        setInviteParams({
          convite: convite || undefined,
          instrutorId: instrutorId || undefined,
          cupom: cupom || undefined
        });
        setShowStudentSelfRegisterModal(true);
      }
    } catch (e) {
      console.warn('Erro ao ler query params da URL:', e);
    }
  }, []);

  const { isOnline, isSyncing, pendingCount, triggerSync } = useOnlineStatus();
  const {
    deviceType,
    deviceLabel,
    isSimplified,
    setViewMode,
    toggleViewMode
  } = useInterfaceMode();

  // Handle Login attempt (triggers strict 2FA)
  const handleLoginAttempt = (user: User) => {
    if (user.twoFactorAtivo) {
      setPending2FAUser(user);
    } else {
      finalizeLogin(user);
    }
  };

  const handleSwitchUser = (email: string) => {
    const targetUser = db.getUserByEmail(email);
    if (!targetUser) return;
    if (currentUser?.papel === 'SUPER_ADMIN' && targetUser.papel !== 'SUPER_ADMIN') {
      try {
        sessionStorage.setItem(MASTER_IMPERSONATOR_KEY, currentUser.email);
      } catch {
        // fallback sem sessionStorage
      }
      setMasterImpersonatorEmail(currentUser.email);
    } else if (targetUser.papel === 'SUPER_ADMIN') {
      try {
        sessionStorage.removeItem(MASTER_IMPERSONATOR_KEY);
      } catch {
        // fallback sem sessionStorage
      }
      setMasterImpersonatorEmail(null);
    }
    finalizeLogin(targetUser);
  };

  const handleReturnToMaster = () => {
    const masterUser =
      (masterImpersonatorEmail ? db.getUserByEmail(masterImpersonatorEmail) : undefined) ||
      db.getUsers().find((u) => u.papel === 'SUPER_ADMIN');
    try {
      sessionStorage.removeItem(MASTER_IMPERSONATOR_KEY);
    } catch {
      // fallback sem sessionStorage
    }
    setMasterImpersonatorEmail(null);
    if (masterUser) {
      finalizeLogin(masterUser);
      setActiveTab('ADMIN');
    }
  };

  // If no user is logged in, show Public Landing Page or Login Screen
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-slate-950">
        {publicView === 'LANDING' ? (
          <PublicLandingPage
            onOpenLogin={() => {
              setPostLoginTargetTab(null);
              setPublicView('LOGIN');
              if (typeof window !== 'undefined') window.history.replaceState({}, '', '/login');
            }}
            onOpenFindStudentLogin={() => {
              setPostLoginTargetTab('GEO_DEMAND');
              setPublicView('LOGIN');
              if (typeof window !== 'undefined') window.history.replaceState({}, '', '/login');
            }}
            onOpenFindInstructorMap={() => setShowPublicLocatorMap(true)}
            onOpenStudentRegister={() => setShowStudentSelfRegisterModal(true)}
            onOpenInstructorRegister={(planId) => {
              setSelectedRegisterPlanId(planId);
              setShowInstructorRegisterModal(true);
            }}
          />
        ) : (
          <LoginScreen
            onLoginAttempt={handleLoginAttempt}
            onBackToSite={() => {
              setPostLoginTargetTab(null);
              setPublicView('LANDING');
              if (typeof window !== 'undefined') window.history.replaceState({}, '', '/site');
            }}
            postLoginHint={
              postLoginTargetTab === 'GEO_DEMAND'
                ? 'Faça login com sua conta de Instrutor para abrir diretamente o Mapa & Notificações com os alunos procurando aulas na sua região e categorias.'
                : undefined
            }
            onOpenInstructorRegister={() => {
              setSelectedRegisterPlanId(undefined);
              setShowInstructorRegisterModal(true);
            }}
            onOpenStudentRegister={(instructorId) => {
              if (instructorId) {
                setInviteParams((prev) => ({ ...prev, instrutorId: instructorId }));
              }
              setShowStudentSelfRegisterModal(true);
            }}
          />
        )}

        {/* Mapa Público: Ache um Instrutor + Demanda Reversa (reutilizado diretamente do app) */}
        {showPublicLocatorMap && (
          <InstructorLocatorMapModal
            onClose={() => setShowPublicLocatorMap(false)}
            onSelectInstructor={(instructor) => {
              setShowPublicLocatorMap(false);
              setInviteParams((prev) => ({ ...prev, instrutorId: instructor.id }));
              setShowStudentSelfRegisterModal(true);
            }}
          />
        )}

        {/* 2FA Verification Modal */}
        {pending2FAUser && (
          <TwoFactorModal
            user={pending2FAUser}
            onSuccess={() => finalizeLogin(pending2FAUser)}
            onCancel={() => setPending2FAUser(null)}
          />
        )}

        {/* Self-registration Modals */}
        {showInstructorRegisterModal && (
          <InstructorRegisterModal
            initialPlanId={selectedRegisterPlanId}
            onClose={() => {
              setShowInstructorRegisterModal(false);
              setSelectedRegisterPlanId(undefined);
            }}
            onRegistered={(user) => {
              setShowInstructorRegisterModal(false);
              setSelectedRegisterPlanId(undefined);
              finalizeLogin(user);
            }}
          />
        )}

        {showStudentSelfRegisterModal && (
          <StudentSelfRegisterModal
            defaultInstructorId={inviteParams?.instrutorId}
            defaultCouponCode={inviteParams?.cupom}
            onClose={() => {
              setShowStudentSelfRegisterModal(false);
              setInviteParams(null);
            }}
            onRegistered={(student, user) => {
              setShowStudentSelfRegisterModal(false);
              setInviteParams(null);
              finalizeLogin(user);
            }}
          />
        )}

        {passwordRecoverySession.open && (
          <ResetPasswordFromLinkModal
            recoveryEmail={passwordRecoverySession.email}
            onClose={() => setPasswordRecoverySession({ open: false })}
            onCompleted={() => {
              setPasswordRecoverySession({ open: false });
              setPublicView('LOGIN');
            }}
          />
        )}
      </div>
    );
  }

  const isStudent = currentUser.papel === 'ALUNO';
  const isSuperAdmin = currentUser.papel === 'SUPER_ADMIN';
  const canAccessAccounting = isSuperAdmin || canAccessModule(currentOrg, 'ACCOUNTING_NFSE', currentUser);

  if (isAccountingRoute && currentOrg) {
    if (!canAccessAccounting && !isStudent) {
      return (
        <div className="min-h-screen bg-slate-100 flex items-center justify-center p-4">
          <div className="max-w-md w-full bg-white rounded-2xl border border-slate-200 p-6 text-center space-y-4 shadow-sm">
            <Shield className="w-10 h-10 text-amber-600 mx-auto" />
            <h2 className="text-lg font-bold text-slate-900">Módulo Contábil & NFS-e (Contratação Adicional)</h2>
            <p className="text-sm text-slate-600">
              Este módulo é um serviço adicional contratado à parte e ainda não está habilitado para a sua organização.
            </p>
            <button
              type="button"
              onClick={() => {
                if (typeof window !== 'undefined') window.history.pushState({}, '', '/');
                setIsAccountingRoute(false);
              }}
              className="px-4 py-2 rounded-lg bg-slate-900 text-white text-sm font-semibold cursor-pointer"
            >
              Voltar ao Sistema Principal
            </button>
          </div>
        </div>
      );
    }
    return (
      <Suspense
        fallback={
          <div className="min-h-screen bg-slate-900 text-white flex items-center justify-center text-sm font-semibold">
            Carregando Módulo Contábil & NFS-e...
          </div>
        }
      >
        <AccountingStandaloneApp
          currentUser={currentUser}
          currentOrg={currentOrg}
          onBackToMainApp={() => {
            if (typeof window !== 'undefined') window.history.pushState({}, '', '/');
            setIsAccountingRoute(false);
          }}
        />
      </Suspense>
    );
  }

  const DeviceIcon =
    deviceType === 'MOBILE'
      ? Smartphone
      : deviceType === 'TABLET'
      ? Tablet
      : Monitor;

  // Definição dos itens de navegação com flag essential para Modo Mobile Simplificado
  const isPartnerUser = Boolean(
    partnerFlagVersion >= 0 && currentUser && getPartnerByUserId(currentUser.id)?.ativo
  );
  const allNavItems = [
    { id: 'DASHBOARD', label: 'Painel Geral', shortLabel: 'Início', icon: LayoutDashboard, moduleId: 'DASHBOARD', essential: true },
    { id: 'SCHEDULE', label: 'Agenda & Horários', shortLabel: 'Agenda', icon: Calendar, moduleId: 'SCHEDULE', essential: true },
    { id: 'STUDENTS', label: 'Alunos & Progresso', shortLabel: 'Alunos', icon: Users, moduleId: 'STUDENTS', essential: true },
    { id: 'LESSON_CHECKIN', label: 'Check-in & Rota GPS', shortLabel: 'Check-in', icon: Navigation, moduleId: 'LESSON_CHECKIN_GPS', essential: true },
    { id: 'VEHICLES', label: 'Meus Veículos', shortLabel: 'Veículos', icon: Car, moduleId: 'VEHICLES', essential: true },
    { id: 'GEO_DEMAND', label: 'Mapa & Notificações', shortLabel: 'Mapa/Avisos', icon: MapPin, moduleId: 'DASHBOARD', essential: true },
    ...(isPartnerUser ? [{ id: 'PARTNER_NETWORK', label: 'Parceiro & Comissões', shortLabel: 'Parceiro', icon: Shield, moduleId: 'DASHBOARD', essential: true }] : []),
    { id: 'WHATSAPP', label: 'Cobrança & PIX', shortLabel: 'Cobrar/PIX', icon: MessageSquare, moduleId: 'WHATSAPP', essential: true },
    { id: 'FINANCE', label: 'Finanças & DRE', shortLabel: 'Finanças', icon: DollarSign, moduleId: 'FINANCE_RECEIVABLES', essential: false },
    { id: 'FINANCIAL_HEALTH', label: 'Saúde Financeira', shortLabel: 'Saúde', icon: HeartPulse, moduleId: 'FINANCIAL_HEALTH', essential: false },
    { id: 'PERSONAL_WEALTH', label: 'Gestão Pessoal & IRPF', shortLabel: 'Vida Pessoal', icon: Wallet, moduleId: 'PERSONAL_WEALTH', essential: false },
    { id: 'ACCOUNTING_NFSE', label: 'Contábil & NFS-e', shortLabel: 'NFS-e', icon: Receipt, moduleId: 'ACCOUNTING_NFSE', essential: false },
    { id: 'REPORTS', label: 'Relatórios Automáticos', shortLabel: 'Relatórios', icon: FileText, moduleId: 'REPORTS', essential: false },
    ...(isSuperAdmin ? [{ id: 'ADMIN', label: 'Console Master', shortLabel: 'Master', icon: Shield, moduleId: 'ADMIN', essential: true }] : [])
  ].filter((item) => item.id === 'ADMIN' || item.id === 'PARTNER_NETWORK' || canAccessModule(currentOrg, item.moduleId, currentUser));

  const visibleNavItems = isSimplified
    ? allNavItems.filter((item) => item.essential || item.id === activeTab)
    : allNavItems;

  return (
    <div className="min-h-screen bg-slate-100 flex flex-col text-slate-900 pb-24 md:pb-6 print:pb-0 print:bg-white overflow-x-hidden">
      {/* Top Header */}
      <div className="no-print">
        <Header
          currentUser={currentUser}
          currentOrg={currentOrg}
          onLogout={handleLogout}
          onSwitchUser={handleSwitchUser}
          onOpenLGPD={() => setShowLGPDModal(true)}
          onOpenDossieAndAgents={() => setShowSecurityAgentsModal(true)}
          onOpenPixConfig={() => setShowPixConfigModal(true)}
          onOpenEditProfile={() => setShowEditProfileModal(true)}
          onOpenChangePassword={() => setShowChangeMyPasswordModal(true)}
          onNavigate={(tab) => setActiveTab(tab)}
        />
      </div>

      {/* Banner de retorno rápido quando o Master está visualizando outro perfil */}
      {masterImpersonatorEmail && currentUser.papel !== 'SUPER_ADMIN' && (
        <div className="no-print bg-purple-950 text-white px-3 sm:px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 text-purple-300 shrink-0" />
            <span>
              Modo Visualização Master ativo: navegando como{' '}
              <strong>{currentUser.nome}</strong> ({currentUser.papel})
            </span>
          </div>
          <button
            type="button"
            onClick={handleReturnToMaster}
            className="px-3 py-1 rounded-lg bg-white text-purple-900 hover:bg-purple-50 font-extrabold text-xs cursor-pointer shrink-0 shadow-xs"
          >
            Voltar ao Painel Master
          </button>
        </div>
      )}

      {/* Expired Supabase JWT Session Alert Banner */}
      {jwtSessionExpired && (
        <div className="no-print bg-rose-600 text-white px-3 sm:px-4 py-2.5 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shadow-sm">
          <div className="flex items-center gap-2">
            <Shield className="w-4 h-4 shrink-0" />
            <span>
              Sua sessão de segurança com o banco expirou. Faça login novamente para carregar seus registros e agendar aulas.
            </span>
          </div>
          <button
            type="button"
            onClick={handleLogout}
            className="px-3 py-1 rounded-lg bg-white text-rose-700 hover:bg-rose-50 font-extrabold text-xs cursor-pointer shrink-0 shadow-xs"
          >
            Fazer Login Novamente
          </button>
        </div>
      )}

      {/* Offline / Sync Alert Banner */}
      {!isOnline && (
        <div className="no-print bg-amber-500 text-amber-950 px-3 sm:px-4 py-2 text-xs font-semibold flex flex-wrap items-center justify-between gap-2 shadow-xs">
          <div className="flex items-center gap-2">
            <WifiOff className="w-4 h-4 shrink-0" />
            <span>
              Modo Offline ativo. Dados salvos localmente e sincronizados automaticamente ao reconectar.
            </span>
          </div>
          {pendingCount > 0 && (
            <span className="bg-amber-600 text-white px-2 py-0.5 rounded text-xs font-mono shrink-0">
              {pendingCount} na fila
            </span>
          )}
        </div>
      )}

      {/* Main Container */}
      <main className="max-w-[1600px] mx-auto px-4 sm:px-6 lg:px-8 py-5 sm:py-7 flex-1 w-full print:p-0 print:m-0 print:max-w-none">
        <DataUpdateBar user={currentUser} />

        <div className={!isStudent ? `workspace-layout ${isSidebarCollapsed ? 'workspace-sidebar-collapsed' : ''}` : ""}>
        {/* Navigation Bar for Instructors and Admins - Always accessible in Full Mode or on Tablet/Desktop */}
        {!isStudent && !isSidebarCollapsed && (() => {
          const isDesktopSidebar = viewportMetrics.width >= 1024;
          // Cada item ocupa ~54px (48px + 6px gap) + ~170px de cabeçalho/margens do topo
          const maxItemsFitOnScreen = Math.max(5, Math.floor((viewportMetrics.height - 190) / 54));
          const exceedsViewportHeight = isDesktopSidebar && visibleNavItems.length > maxItemsFitOnScreen;
          const shouldTruncate = exceedsViewportHeight && !showAllSidebarItems;

          let renderedNavItems = visibleNavItems;
          let hiddenItemsCount = 0;
          if (shouldTruncate) {
            const cut = Math.max(4, maxItemsFitOnScreen - 1);
            const slice = visibleNavItems.slice(0, cut);
            const activeItem = visibleNavItems.find((i) => i.id === activeTab);
            if (activeItem && !slice.some((i) => i.id === activeItem.id)) {
              slice[slice.length - 1] = activeItem;
            }
            renderedNavItems = slice;
            hiddenItemsCount = Math.max(0, visibleNavItems.length - renderedNavItems.length);
          }

          return (
            <aside className={`workspace-sidebar no-print ${isSimplified ? 'hidden md:block' : 'block'}`}>
              <div className="px-3 pt-3 pb-2.5 flex items-center justify-between gap-2 border-b border-slate-100 mb-2">
                <div className="min-w-0">
                  <p className="text-[10px] font-bold tracking-[0.14em] uppercase text-slate-400">
                    Seu espaço de trabalho
                  </p>
                  <p className="mt-0.5 text-sm font-semibold text-slate-800">Navegação</p>
                </div>
                <button
                  type="button"
                  onClick={toggleSidebarCollapsed}
                  title="Recolher menu lateral"
                  aria-label="Recolher menu lateral"
                  aria-expanded={true}
                  className="w-9 h-9 inline-flex items-center justify-center rounded-xl text-slate-700 hover:text-blue-700 bg-slate-100 hover:bg-blue-50 border border-slate-200 hover:border-blue-300 shadow-2xs transition-all cursor-pointer shrink-0"
                >
                  <ChevronsLeft className="w-5 h-5 shrink-0" strokeWidth={2.4} />
                </button>
              </div>
              <SmartScrollNav
                ariaLabel="Menu de Navegação Principal"
                className="workspace-nav"
              >
                {renderedNavItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = activeTab === item.id;
                  const isPersonalWealth = item.id === 'PERSONAL_WEALTH';
                  return (
                    <button
                      key={item.id}
                      onClick={() => {
                        if (item.id === 'ACCOUNTING_NFSE') {
                          if (typeof window !== 'undefined') window.history.pushState({}, '', '/contabil');
                          setIsAccountingRoute(true);
                        } else {
                          setActiveTab(item.id);
                        }
                      }}
                      aria-current={isActive ? 'page' : undefined}
                      className={`workspace-nav-item ${
                        isPersonalWealth
                          ? isActive
                            ? 'workspace-nav-personal-active'
                            : 'workspace-nav-personal'
                          : isActive
                            ? 'workspace-nav-active'
                            : 'text-slate-600 hover:text-slate-900 hover:bg-slate-100'
                      }`}
                    >
                      <Icon
                        className={`w-3.5 h-3.5 xl:w-4 xl:h-4 shrink-0 ${
                          isPersonalWealth
                            ? isActive
                              ? 'text-emerald-50'
                              : 'text-emerald-600'
                            : isActive
                              ? 'text-blue-400'
                              : 'text-slate-500'
                        }`}
                      />
                      <span>{item.label}</span>
                      {isPersonalWealth && (
                        <span
                          aria-hidden="true"
                          className={`ml-auto w-2 h-2 rounded-full shrink-0 ${
                            isActive ? 'bg-emerald-200 ring-2 ring-white/40' : 'bg-emerald-500 ring-2 ring-emerald-200'
                          }`}
                        />
                      )}
                    </button>
                  );
                })}

                {shouldTruncate && hiddenItemsCount > 0 && (
                  <button
                    type="button"
                    onClick={() => setShowAllSidebarItems(true)}
                    className="workspace-nav-item justify-center bg-slate-50 hover:bg-blue-50 text-blue-700 border border-dashed border-blue-200 hover:border-blue-400 font-bold"
                  >
                    <Plus className="w-4 h-4 shrink-0 text-blue-600" strokeWidth={2.5} />
                    <span>+ itens ({hiddenItemsCount})</span>
                  </button>
                )}

                {exceedsViewportHeight && showAllSidebarItems && (
                  <button
                    type="button"
                    onClick={() => setShowAllSidebarItems(false)}
                    className="workspace-nav-item justify-center bg-slate-50 hover:bg-slate-100 text-slate-600 border border-slate-200 font-semibold"
                  >
                    <ChevronUp className="w-4 h-4 shrink-0 text-slate-500" />
                    <span>Menos itens</span>
                  </button>
                )}

                {isSimplified && (
                  <button
                    type="button"
                    onClick={() => setViewMode('FULL')}
                    className="flex items-center gap-1.5 px-3 py-2 rounded-xl text-xs font-bold bg-sky-50 text-sky-700 hover:bg-sky-100 border border-sky-200 transition-all whitespace-nowrap cursor-pointer touch-target shrink-0 ml-auto"
                  >
                    <LayoutGrid className="w-3.5 h-3.5 text-sky-600" />
                    <span>+ Todos os Menus (Modo Normal)</span>
                  </button>
                )}
              </SmartScrollNav>
            </aside>
          );
        })()}

        <section className="workspace-content min-w-0">
        {!isStudent && isSidebarCollapsed && (
          <div className="no-print mb-4 flex items-center gap-3">
            <button
              type="button"
              onClick={toggleSidebarCollapsed}
              title="Expandir menu lateral"
              aria-label="Expandir menu lateral"
              aria-expanded={false}
              className="w-10 h-10 inline-flex items-center justify-center rounded-xl bg-slate-900 hover:bg-blue-700 text-white border border-slate-800 hover:border-blue-600 shadow-sm transition-all cursor-pointer shrink-0"
            >
              <ChevronsRight className="w-5 h-5 shrink-0" strokeWidth={2.5} />
            </button>
            <span className="text-xs font-semibold text-slate-500 truncate">
              {visibleNavItems.find((i) => i.id === activeTab)?.label || 'Navegação'}
            </span>
          </div>
        )}
        {/* Content based on Role & Active Tab */}
        {isStudent ? (
          <StudentPortal
            currentUser={currentUser}
            currentOrg={currentOrg!}
            isSimplified={isSimplified}
            onSwitchToFullMode={() => setViewMode('FULL')}
          />
        ) : (
          <>
            {activeTab === 'DASHBOARD' && (
              <InstructorDashboard
                currentUser={currentUser}
                currentOrg={currentOrg!}
                onNavigate={(tab) => setActiveTab(tab)}
                onOpenInvite={() => setShowStudentInviteModal(true)}
                onOpenNewStudent={() => setShowStudentSelfRegisterModal(true)}
                onOpenPixConfig={() => setShowPixConfigModal(true)}
                isSimplified={isSimplified}
                onSwitchToFullMode={() => setViewMode('FULL')}
              />
            )}

            {activeTab === 'FINANCE' && (
              <FinanceView
                currentOrg={currentOrg!}
                currentUser={currentUser}
                onNavigateToFinancialHealth={() => setActiveTab('FINANCIAL_HEALTH')}
              />
            )}

            {activeTab === 'FINANCIAL_HEALTH' && (
              <FinancialHealthView
                currentOrg={currentOrg!}
                currentUser={currentUser}
                onNavigateToFinanceTab={() => setActiveTab('FINANCE')}
                onNavigateTab={(tab) => setActiveTab(tab)}
              />
            )}

            {activeTab === 'PERSONAL_WEALTH' && (
              <PersonalWealthView currentOrg={currentOrg!} currentUser={currentUser} />
            )}

            {activeTab === 'STUDENTS' && (
              <StudentsView
                currentOrg={currentOrg!}
                currentUser={currentUser}
                onOpenNewStudent={() => setShowStudentSelfRegisterModal(true)}
                onOpenInvite={() => setShowStudentInviteModal(true)}
              />
            )}

            {activeTab === 'SCHEDULE' && (
              <ScheduleView currentOrg={currentOrg!} currentUser={currentUser} />
            )}

            {activeTab === 'VEHICLES' && (
              <VehiclesView currentOrg={currentOrg!} currentUser={currentUser} />
            )}

            {activeTab === 'GEO_DEMAND' && (
              <InstructorGeoDemandView currentOrg={currentOrg!} currentUser={currentUser} />
            )}

            {activeTab === 'PARTNER_NETWORK' && (
              <PartnerNetworkView currentUser={currentUser} />
            )}

            {activeTab === 'WHATSAPP' && (
              <WhatsAppRemindersView currentOrg={currentOrg!} currentUser={currentUser} />
            )}

            {activeTab === 'REPORTS' && (
              <ReportsView currentOrg={currentOrg!} currentUser={currentUser} />
            )}

            {activeTab === 'LESSON_CHECKIN' && (
              <LessonCheckinView currentUser={currentUser} currentOrg={currentOrg!} />
            )}

            {activeTab === 'ADMIN' && (
              <AdminMasterPanel
                currentUser={currentUser}
                onSwitchUser={handleSwitchUser}
                onUserUpdated={(updated) => setCurrentUser(updated)}
                onOpenCheckinModule={() => setActiveTab('LESSON_CHECKIN')}
                isSimplified={isSimplified}
                onSwitchToFullMode={() => setViewMode('FULL')}
              />
            )}
          </>
        )}
        </section>
        </div>
      </main>

      {/* Mobile Bottom Navigation Bar (WCAG AA Touch Target compliant with overflow protection) */}
      {!isStudent && (
        <nav
          aria-label="Navegação Principal Móvel"
          className="no-print md:hidden fixed bottom-0 left-0 right-0 z-40 bg-white/95 backdrop-blur-md border-t border-slate-200 px-2 py-2 pb-safe flex items-center gap-2 shadow-lg overflow-x-auto no-scrollbar"
        >
          {visibleNavItems.map((item) => {
            const Icon = item.icon;
            const isActive = activeTab === item.id;
            const isPersonalWealth = item.id === 'PERSONAL_WEALTH';
            return (
              <button
                key={item.id}
                onClick={() => setActiveTab(item.id)}
                className={`flex-none min-w-[80px] flex flex-col items-center justify-center py-2 px-3 rounded-xl text-xs font-bold transition-all cursor-pointer shrink-0 ${
                  isPersonalWealth
                    ? isActive
                      ? 'bg-gradient-to-r from-emerald-600 to-teal-600 text-white font-extrabold shadow-sm'
                      : 'bg-emerald-50/90 text-emerald-800 border border-emerald-300 hover:bg-emerald-100'
                    : isActive
                      ? 'text-blue-600 font-extrabold bg-blue-50/80'
                      : 'text-slate-500 hover:text-slate-800'
                }`}
              >
                <Icon
                  className={`w-4 h-4 mb-0.5 shrink-0 ${
                    isPersonalWealth
                      ? isActive
                        ? 'text-white scale-110'
                        : 'text-emerald-600'
                      : isActive
                        ? 'text-blue-600 scale-110'
                        : 'text-slate-500'
                  }`}
                />
                <span className="text-xs whitespace-nowrap leading-tight">{item.shortLabel}</span>
              </button>
            );
          })}

          {/* Botão direto na barra inferior para expandir o Modo Normal quando simplificado */}
          {isSimplified ? (
            <button
              type="button"
              onClick={() => setViewMode('FULL')}
              className="flex-1 min-w-[60px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-xs font-bold text-sky-700 bg-sky-50/80 border border-sky-200/80 transition-all cursor-pointer shrink-0"
              title="Exibir todos os menus do Modo Normal"
            >
              <LayoutGrid className="w-4 h-4 mb-0.5 shrink-0 text-sky-600" />
              <span className="text-xs whitespace-nowrap leading-tight">+ Menus</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setViewMode('SIMPLIFIED')}
              className="flex-1 min-w-[56px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-xs font-bold text-slate-600 bg-slate-100/80 transition-all cursor-pointer shrink-0"
              title="Voltar para o Modo Mobile Simplificado"
            >
              <Minimize2 className="w-4 h-4 mb-0.5 shrink-0 text-slate-600" />
              <span className="text-xs whitespace-nowrap leading-tight">Simplificar</span>
            </button>
          )}

          {(isSuperAdmin || currentUser?.email === 'cassiordcosta@gmail.com') && !isSimplified && (
            <button
              onClick={() => setShowSecurityAgentsModal(true)}
              className="flex-1 min-w-[50px] flex flex-col items-center justify-center py-1.5 px-1 rounded-xl text-xs font-bold text-emerald-600 transition-all cursor-pointer hover:bg-emerald-50/60 shrink-0"
              title="Dossiê Técnico e Agentes (Exclusivo Administrador Master)"
            >
              <Shield className="w-4 h-4 mb-0.5 shrink-0 text-emerald-600" />
              <span className="text-xs whitespace-nowrap leading-tight text-emerald-700">Dossiê</span>
            </button>
          )}
        </nav>
      )}

      {/* Modals */}
      {showInstructorRegisterModal && (
        <InstructorRegisterModal
          onClose={() => setShowInstructorRegisterModal(false)}
          onRegistered={(user) => {
            setShowInstructorRegisterModal(false);
            finalizeLogin(user);
          }}
        />
      )}

      {showStudentSelfRegisterModal && (
        <StudentSelfRegisterModal
          onClose={() => setShowStudentSelfRegisterModal(false)}
          defaultInstructorId={currentUser.id}
          defaultOrgId={currentOrg?.id}
          onRegistered={(student, user) => {
            setShowStudentSelfRegisterModal(false);
            // Refresh view
            setActiveTab('STUDENTS');
          }}
        />
      )}

      {showStudentInviteModal && currentOrg && (
        <StudentInviteModal
          instructor={currentUser}
          org={currentOrg}
          onClose={() => setShowStudentInviteModal(false)}
          onSimulateOpenInvite={() => setShowStudentSelfRegisterModal(true)}
        />
      )}

      {showLGPDModal && currentOrg && (
        <AuditLogViewer
          orgId={currentOrg.id}
          onClose={() => setShowLGPDModal(false)}
        />
      )}

      {showSecurityAgentsModal && (
        <SecurityAgentsModal
          isOpen={showSecurityAgentsModal}
          onClose={() => setShowSecurityAgentsModal(false)}
          currentUserNome={currentUser.nome}
        />
      )}

      {showEditProfileModal && currentUser && (
        <InstructorEditModal
          userToEdit={currentUser}
          onClose={() => setShowEditProfileModal(false)}
          onSuccess={(updatedUser) => {
            setCurrentUser({ ...updatedUser });
            setShowEditProfileModal(false);
          }}
        />
      )}

      {showPixConfigModal && currentOrg && (
        <PixConfigModal
          currentOrg={currentOrg}
          currentUser={currentUser}
          isOpen={showPixConfigModal}
          onClose={() => setShowPixConfigModal(false)}
          onSaved={() => {
            setShowPixConfigModal(false);
            if (currentUser) {
              const u = db.getCurrentUser();
              if (u) setCurrentUser({ ...u });
            }
            if (currentOrg) {
              const o = db.getOrganization(currentOrg.id);
              if (o) setCurrentOrg({ ...o });
            }
          }}
        />
      )}
      {/* Assistente Interno Turbo AD (respostas completas dos manuais por perfil RBAC + responsivo) */}
      {currentUser && (
        <InAppTurboAssistant
          currentUser={currentUser}
          onNavigateTab={(tab) => setActiveTab(tab as any)}
        />
      )}

      {showChangeMyPasswordModal && currentUser && (
        <ChangeMyPasswordModal
          currentUser={currentUser}
          onClose={() => setShowChangeMyPasswordModal(false)}
          onPasswordUpdated={(updated) => {
            setCurrentUser({ ...updated });
          }}
        />
      )}

      {passwordRecoverySession.open && (
        <ResetPasswordFromLinkModal
          recoveryEmail={passwordRecoverySession.email}
          onClose={() => setPasswordRecoverySession({ open: false })}
          onCompleted={() => {
            setPasswordRecoverySession({ open: false });
            handleLogout();
          }}
        />
      )}
    </div>
  );
}
