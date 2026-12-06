import React, { useEffect, useState } from 'react';
import {
  MapPin,
  Users,
  Car,
  ShieldCheck,
  CheckCircle2,
  ArrowRight,
  Calendar,
  FileText,
  QrCode,
  Navigation,
  GraduationCap,
  Sparkles,
  Menu,
  X,
  LogIn,
  Search,
  Award,
  TrendingUp,
  ChevronRight,
  BookOpen,
  Gift,
  MessageCircle,
  Scale,
  ShieldAlert,
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { SiteAssistantChatbot } from './SiteAssistantChatbot';
import { PublicSitePolicyModal } from './PublicSitePolicyModal';
import { PublicReportModal } from './PublicReportModal';
import { InstructorRankingBoard } from '../common/InstructorRankingBoard';
import {
  getSaaSPlans,
  getPlanPromoPricing,
  syncSaaSPlans,
  SAAS_PLANS_UPDATED_EVENT,
  SaaSPlanDefinition,
} from '../../lib/saasPlans';
import { formatCurrencyBRL } from '../../lib/validation';
import type { SaaSPlanType } from '../../types';

export interface PublicLandingPageProps {
  onOpenLogin: () => void;
  onOpenFindStudentLogin: () => void;
  onOpenFindInstructorMap: () => void;
  onOpenStudentRegister: () => void;
  onOpenInstructorRegister: (planId?: SaaSPlanType) => void;
}

type AudienceTab = 'INSTRUTOR' | 'ALUNO';

const AUDIENCE_CONTENT: Record<
  AudienceTab,
  {
    badge: string;
    headline: string;
    subheadline: string;
    bullets: { title: string; desc: string }[];
    ctaLabel: string;
    ctaType: 'INSTRUCTOR_PLANS' | 'FIND_INSTRUCTOR';
  }
> = {
  INSTRUTOR: {
    badge: 'Para Instrutores Autônomos',
    headline: 'Transforme seu celular em um escritório completo e lote sua agenda sem intermediários',
    subheadline:
      'Chega de perder alunos no WhatsApp, esquecer horários ou fazer contas no caderno. Receba 100% direto na sua chave PIX e entregue uma experiência profissional.',
    bullets: [
      {
        title: 'Agenda sem conflitos (06h às 00h)',
        desc: 'Libere seus horários livres e deixe o aluno agendar e remarcar sozinho com trava automática de 24h.',
      },
      {
        title: 'Recebimento 100% direto via PIX + Cobrança WhatsApp',
        desc: 'Gere QR Code PIX e mensagens prontas de cobrança sem taxas de intermediação sobre suas aulas.',
      },
      {
        title: 'Recibos de Aula e Pagamento em PDF assinados',
        desc: 'Emita declarações profissionais com seu registro DETRAN, veículo, assinatura digital e código de validação — liberados na hora na tela do aluno.',
      },
      {
        title: 'Financeiro, DRE, Veículos e Carnê-Leão (IRPF)',
        desc: 'Controle combustível, manutenção dos seus veículos, pacotes, lucro líquido mensal e relatório organizado para o Imposto de Renda.',
      },
      {
        title: 'Novos alunos chegando pela sua região',
        desc: 'Apareça no mapa de busca por CEP/cidade (5 a 40 km) e receba alertas de alunos procurando aulas na sua categoria.',
      },
    ],
    ctaLabel: 'Ver Planos a partir de R$ 19,90/mês',
    ctaType: 'INSTRUCTOR_PLANS',
  },
  ALUNO: {
    badge: 'Para Alunos — 100% Gratuito',
    headline: 'Encontre um instrutor credenciado perto de você e acompanhe cada evolução sem pagar nada pela plataforma',
    subheadline:
      'Para o aluno o acesso é totalmente gratuito: você não paga mensalidade nem taxa de cadastro. Combine as aulas direto com o instrutor e acompanhe tudo pelo celular.',
    bullets: [
      {
        title: '100% Gratuito para o Aluno',
        desc: 'Zero mensalidade e zero taxa de adesão. Você paga apenas pelas aulas combinadas diretamente com o seu instrutor.',
      },
      {
        title: 'Busca inteligente de instrutores no mapa',
        desc: 'Pesquise por Estado, CEP, raio de distância, categoria CNH e câmbio (manual ou automático) — e se não achar, deixe seus dados para instrutores da região te chamarem.',
      },
      {
        title: 'Agendamento e remarcação fáceis pelo celular',
        desc: 'Veja as vagas liberadas pelo seu instrutor, marque sua aula em 2 toques e acompanhe sua carga horária cumprida.',
      },
      {
        title: 'Notas de domínio prático (padrão DETRAN)',
        desc: 'Saiba exatamente sua evolução em baliza, embreagem/rampa, trânsito pesado e sinalização antes de marcar o exame.',
      },
      {
        title: 'Check-in GPS e Recibos de Aula em PDF',
        desc: 'Registre o percurso das suas aulas no mapa e baixe comprovantes assinados pelo instrutor direto na sua tela inicial.',
      },
    ],
    ctaLabel: 'Achar um Instrutor Agora (Grátis)',
    ctaType: 'FIND_INSTRUCTOR',
  },
};

const FAQ_ITEMS = [
  {
    q: 'O aluno paga alguma coisa para usar a plataforma Gestão AD?',
    a: 'Não! Para o aluno a plataforma é 100% gratuita. Não existe mensalidade nem taxa de cadastro para buscar instrutores, agendar aulas, acompanhar notas, fazer Check-in GPS ou baixar recibos em PDF.',
  },
  {
    q: 'Como funciona o "Ache um Instrutor" se ainda não houver instrutor cadastrado no meu bairro?',
    a: 'Ao abrir o mapa e informar seu Estado, CEP ou cidade, se nenhum instrutor aparecer no raio escolhido, você preenche um cadastro rápido na mesma tela informando sua categoria CNH e WhatsApp. Seus dados aparecem automaticamente no painel "Mapa & Notificações" dos instrutores que atendem sua região e categoria.',
  },
  {
    q: 'Como o instrutor usa o "Localize um Aluno"?',
    a: 'Basta clicar em "Localize um Aluno" e entrar com seu login e senha de instrutor. O sistema abre diretamente a tela de Mapa & Notificações já filtrada pela sua área de atuação e categorias cadastradas, pronta para iniciar contato pelo WhatsApp.',
  },
  {
    q: 'O Gestão AD cobra comissão sobre as aulas que o instrutor recebe dos alunos?',
    a: 'Não! Todo pagamento de aula ou pacote feito via PIX vai 100% direto para a chave PIX do instrutor. Você paga apenas o valor fixo mensal do plano escolhido (Básico R$ 19,90, Avançado R$ 39,90 ou Master R$ 59,90).',
  },
  {
    q: 'Já sou instrutor cadastrado: preciso passar pelo site toda vez para entrar?',
    a: 'Não! Você pode salvar o acesso direto em /login ou /app nos favoritos, ou instalar o aplicativo (PWA) na tela inicial do celular — ele já abre diretamente no sistema.',
  },
];

export const SUPPORT_WHATSAPP_NUMBER = '5531993963275';
export const SUPPORT_WHATSAPP_URL =
  'https://wa.me/5531993963275?text=Ol%C3%A1!%20Vim%20pelo%20site%20do%20Gest%C3%A3o%20AD%20e%20gostaria%20de%20falar%20com%20o%20atendimento.';

function formatPublicPlanDisplay(plan: SaaSPlanDefinition): {
  title: string;
  subtitle: string;
  priceCentavos: number;
} {
  if (plan.id === 'BASICO') {
    return {
      title: 'Plano Básico',
      subtitle: 'O essencial para o instrutor autônomo organizar agenda, alunos ilimitados e PIX',
      priceCentavos: plan.precoSugeridoMensalCentavos,
    };
  }
  if (plan.id === 'AVANCADO') {
    return {
      title: 'Plano Avançado',
      subtitle: 'Gestão completa com alunos ilimitados, despesas, recibos em PDF e cobrança WhatsApp',
      priceCentavos: plan.precoSugeridoMensalCentavos,
    };
  }
  return {
    title: 'Plano Master',
    subtitle: 'Todos os recursos liberados: alunos ilimitados, IRPF/Carnê-Leão e Saúde Financeira',
    priceCentavos: plan.precoSugeridoMensalCentavos,
  };
}

export const PublicLandingPage: React.FC<PublicLandingPageProps> = ({
  onOpenLogin,
  onOpenFindStudentLogin,
  onOpenFindInstructorMap,
  onOpenStudentRegister,
  onOpenInstructorRegister,
}) => {
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [audienceTab, setAudienceTab] = useState<AudienceTab>('INSTRUTOR');
  const [plansMap, setPlansMap] = useState<Record<string, SaaSPlanDefinition>>(() => getSaaSPlans());

  useEffect(() => {
    let active = true;
    const refresh = () => {
      if (active) setPlansMap(getSaaSPlans());
    };
    window.addEventListener(SAAS_PLANS_UPDATED_EVENT, refresh);
    syncSaaSPlans()
      .then(() => {
        if (active) setPlansMap(getSaaSPlans());
      })
      .catch(() => {});
    return () => {
      active = false;
      window.removeEventListener(SAAS_PLANS_UPDATED_EVENT, refresh);
    };
  }, []);

  const publicPlans: SaaSPlanDefinition[] = ['BASICO', 'AVANCADO', 'MASTER']
    .map((id) => plansMap[id])
    .filter(Boolean);

  const currentAudience = AUDIENCE_CONTENT[audienceTab];

  const [chatbotOpenSignal, setChatbotOpenSignal] = useState(0);
  const [chatbotReportSignal, setChatbotReportSignal] = useState(0);
  const [showPublicPolicyModal, setShowPublicPolicyModal] = useState(false);
  const [showPublicReportModal, setShowPublicReportModal] = useState(false);

  const handleScrollToPlans = () => {
    const el = document.getElementById('planos');
    if (el) el.scrollIntoView({ behavior: 'smooth' });
    else onOpenInstructorRegister();
  };

  const handleAudienceCta = () => {
    if (currentAudience.ctaType === 'FIND_INSTRUCTOR') {
      onOpenFindInstructorMap();
    } else {
      handleScrollToPlans();
    }
  };

  return (
    <div className="mwg-landing min-h-dvh bg-slate-50 text-slate-900 flex flex-col overflow-x-clip">
      {/* Semantic Header + Single Navigation Landmark */}
      <header className="sticky top-0 z-40 bg-slate-950/92 backdrop-blur-lg border-b border-sky-500/20 text-white shadow-lg shadow-slate-950/40">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between min-h-20 py-2.5 gap-3">
            <a
              href="#inicio"
              className="group relative flex items-center gap-2.5 shrink-0 px-3 py-1.5 rounded-2xl bg-gradient-to-r from-sky-500/15 via-blue-600/10 to-transparent border border-sky-400/25 hover:border-sky-300/50 shadow-md shadow-sky-950/40"
              aria-label="Gestão AD (Auto Direção) — Início"
            >
              <span
                className="absolute -inset-0.5 rounded-2xl bg-sky-400/10 blur-md opacity-70 group-hover:opacity-100 pointer-events-none"
                aria-hidden="true"
              />
              <Logo theme="dark" size="md" showSubtitle={true} className="relative z-10" />
            </a>

            <nav aria-label="Navegação principal" className="flex items-center gap-1 sm:gap-2">
              <ul className="hidden lg:flex items-center gap-1 text-sm font-medium text-slate-200">
                <li>
                  <a
                    href="#sobre"
                    className="px-3 py-2 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    Sobre a Plataforma
                  </a>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenFindInstructorMap}
                    className="px-3 py-2 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    Ache um Instrutor
                  </button>
                </li>
                <li>
                  <button
                    type="button"
                    onClick={onOpenFindStudentLogin}
                    className="px-3 py-2 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors cursor-pointer focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    Localize um Aluno
                  </button>
                </li>
                <li>
                  <a
                    href="#planos"
                    className="px-3 py-2 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    Planos &amp; Cadastro
                  </a>
                </li>
                <li>
                  <a
                    href="#duvidas"
                    className="px-3 py-2 rounded-lg hover:bg-slate-800/80 hover:text-white transition-colors focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    Dúvidas
                  </a>
                </li>
                <li>
                  <a
                    href="#denuncias"
                    className="px-3 py-2 rounded-lg hover:bg-slate-800/80 text-amber-300 hover:text-amber-200 transition-colors focus-visible:outline-2 focus-visible:outline-sky-400"
                  >
                    Denúncias
                  </a>
                </li>
              </ul>

              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer min-h-10"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Entrar no Sistema</span>
              </button>

              <button
                type="button"
                onClick={() => setMobileNavOpen((v) => !v)}
                aria-expanded={mobileNavOpen}
                aria-controls="mobile-site-menu"
                aria-label={mobileNavOpen ? 'Fechar menu' : 'Abrir menu de navegação'}
                className="lg:hidden inline-flex items-center justify-center p-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 cursor-pointer min-h-10 min-w-10"
              >
                {mobileNavOpen ? <X className="w-5 h-5" /> : <Menu className="w-5 h-5" />}
              </button>
            </nav>
          </div>

          {/* Mobile Collapsible Navigation */}
          {mobileNavOpen && (
            <div
              id="mobile-site-menu"
              className="lg:hidden pb-4 pt-2 border-t border-slate-800 space-y-1.5"
            >
              <a
                href="#sobre"
                onClick={() => setMobileNavOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Sobre a Plataforma
              </a>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenFindInstructorMap();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-emerald-300 hover:bg-slate-800 cursor-pointer"
              >
                Ache um Instrutor (Grátis para Alunos)
              </button>
              <button
                type="button"
                onClick={() => {
                  setMobileNavOpen(false);
                  onOpenFindStudentLogin();
                }}
                className="w-full text-left px-3 py-2.5 rounded-xl text-sm font-semibold text-sky-300 hover:bg-slate-800 cursor-pointer"
              >
                Localize um Aluno (Login Instrutor)
              </button>
              <a
                href="#planos"
                onClick={() => setMobileNavOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Planos &amp; Cadastro de Instrutor
              </a>
              <a
                href="#duvidas"
                onClick={() => setMobileNavOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-slate-200 hover:bg-slate-800"
              >
                Dúvidas Frequentes
              </a>
              <a
                href="#denuncias"
                onClick={() => setMobileNavOpen(false)}
                className="block px-3 py-2.5 rounded-xl text-sm font-semibold text-amber-300 hover:bg-slate-800"
              >
                Canal de Denúncias &amp; Responsabilidades
              </a>
            </div>
          )}
        </div>
      </header>

      <main id="inicio" className="flex-1">
        {/* HERO SECTION */}
        <section className="relative bg-slate-950 text-white overflow-hidden">
          <div className="absolute inset-0 mwg-hero-grid pointer-events-none opacity-60" aria-hidden="true" />
          <div
            className="absolute inset-0 pointer-events-none opacity-55"
            style={{
              background:
                'radial-gradient(circle at 18% 18%, rgba(37,99,235,0.52), transparent 46%), radial-gradient(circle at 84% 24%, rgba(16,185,129,0.32), transparent 44%), radial-gradient(circle at 50% 95%, rgba(14,165,233,0.22), transparent 50%)',
            }}
            aria-hidden="true"
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-22">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                {/* Destaque Visual da Marca no Hero */}
                <div className="inline-flex flex-col sm:flex-row sm:items-center gap-3 p-3.5 sm:px-4 sm:py-3 rounded-2xl bg-white/[0.05] backdrop-blur-md border border-sky-400/25 shadow-xl shadow-blue-950/50">
                  <Logo theme="dark" size="lg" showSubtitle={true} />
                  <span className="hidden sm:block w-px h-10 bg-slate-700/80" aria-hidden="true" />
                  <div className="flex flex-wrap sm:flex-col gap-1.5">
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/40 text-emerald-300 text-[11px] font-extrabold w-fit">
                      <Gift className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                      <span>100% Gratuito para Alunos</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-sky-500/15 border border-sky-400/30 text-sky-200 text-[11px] font-bold w-fit">
                      <Sparkles className="w-3 h-3 text-cyan-300 shrink-0" aria-hidden="true" />
                      <span>Instrutores Autônomos</span>
                    </span>
                  </div>
                </div>

                <h1
                  className="font-extrabold tracking-tight text-white leading-[1.12]"
                  style={{ fontSize: 'clamp(2rem, 1.35rem + 2.6vw, 3.35rem)' }}
                >
                  A gestão inteligente que conecta <span className="text-sky-400">alunos</span> aos melhores{' '}
                  <span className="text-emerald-400">instrutores autônomos</span>.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Agenda prática sem conflitos, Check-in GPS ao vivo, notas padrão DETRAN, recibos em PDF com assinatura
                  digital, cobranças PIX 100% diretas e mapa inteligente para encontrar instrutores ou alunos na sua
                  região. <strong className="text-emerald-300">Para o aluno, o uso é 100% gratuito.</strong>
                </p>

                {/* Primary & Secondary CTAs */}
                <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onOpenFindInstructorMap}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 transition-all cursor-pointer min-h-12"
                  >
                    <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Ache um Instrutor (Grátis)</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>

                  <a
                    href="#planos"
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-blue-600 hover:bg-blue-500 text-white font-bold text-sm shadow-lg shadow-blue-600/20 transition-all min-h-12"
                  >
                    <Car className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Sou Instrutor — Ver Planos</span>
                  </a>

                  <button
                    type="button"
                    onClick={onOpenFindStudentLogin}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl bg-slate-800/90 hover:bg-slate-700 text-slate-100 border border-slate-700 font-semibold text-sm transition-all cursor-pointer min-h-12"
                  >
                    <Search className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <span>Localize um Aluno</span>
                  </button>
                </div>

                {/* Trust Strip */}
                <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-3 border-t border-slate-800/90 text-xs text-slate-300">
                  <div className="flex items-center gap-1.5">
                    <ShieldCheck className="w-4 h-4 text-emerald-400 shrink-0" aria-hidden="true" />
                    <span>Conformidade LGPD</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <QrCode className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                    <span>PIX 100% Direto</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <Navigation className="w-4 h-4 text-amber-400 shrink-0" aria-hidden="true" />
                    <span>Check-in GPS</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <FileText className="w-4 h-4 text-purple-400 shrink-0" aria-hidden="true" />
                    <span>Recibos em PDF</span>
                  </div>
                </div>
              </div>

              {/* Hero LCP Showcase Image */}
              <div className="lg:col-span-6">
                <div className="relative">
                  <div
                    className="absolute -inset-2 rounded-3xl bg-gradient-to-tr from-blue-600/35 via-sky-400/20 to-emerald-400/30 blur-xl opacity-80 pointer-events-none"
                    aria-hidden="true"
                  />
                  <div className="relative rounded-2xl border border-sky-400/30 bg-slate-900/95 p-2.5 shadow-2xl shadow-blue-950/70">
                    <div className="flex items-center justify-between gap-2 px-2 pb-2.5">
                      <div className="flex items-center gap-1.5">
                        <span className="w-2.5 h-2.5 rounded-full bg-rose-500/85" />
                        <span className="w-2.5 h-2.5 rounded-full bg-amber-400/85" />
                        <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/85" />
                        <span className="ml-2 text-[11px] font-mono text-slate-300 truncate">
                          Gestão AD · Painel do Instrutor
                        </span>
                      </div>
                      <span className="hidden sm:inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-500/15 border border-emerald-400/30 text-emerald-300 text-[10px] font-bold">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                        Ao vivo · PWA
                      </span>
                    </div>
                    <img
                      src="/showcase/hero-painel.jpg"
                      alt="Painel Geral do Gestão AD exibindo indicadores financeiros, agenda de aulas do dia, alunos e despesas operacionais"
                      width={1280}
                      height={800}
                      fetchPriority="high"
                      className="w-full h-auto rounded-xl border border-slate-800 aspect-[16/10] object-cover object-top"
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* QUICK JOURNEY CARDS */}
        <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-6 relative z-10">
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            <a
              href="#sobre"
              className="group bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
                  <Award className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-slate-900">Sobre a Plataforma</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Veja todos os benefícios para Instrutores Autônomos e Alunos com telas reais.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-blue-600 group-hover:translate-x-0.5 transition-transform">
                Conhecer recursos <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </a>

            <button
              type="button"
              onClick={onOpenFindInstructorMap}
              className="group text-left bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md hover:border-emerald-300 transition-all flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center mb-3">
                  <MapPin className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-slate-900">Ache um Instrutor</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Grátis para alunos: consulte o mapa por cidade/CEP (5 a 40 km) ou cadastre seu interesse.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-emerald-600 group-hover:translate-x-0.5 transition-transform">
                Abrir mapa de busca <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenFindStudentLogin}
              className="group text-left bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md hover:border-sky-300 transition-all flex flex-col justify-between cursor-pointer"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-sky-50 text-sky-600 flex items-center justify-center mb-3">
                  <Users className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-slate-900">Localize um Aluno</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Entre com seu login de instrutor e veja alunos procurando aulas na sua região e categoria.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-sky-600 group-hover:translate-x-0.5 transition-transform">
                Entrar e ver demanda <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </button>

            <a
              href="#planos"
              className="group bg-white rounded-2xl p-5 border border-slate-200 shadow-sm hover:shadow-md hover:border-purple-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-600 flex items-center justify-center mb-3">
                  <TrendingUp className="w-5 h-5" aria-hidden="true" />
                </div>
                <h2 className="text-base font-bold text-slate-900">Cadastro de Instrutor</h2>
                <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                  Planos a partir de R$ 19,90/mês. Escolha o seu e finalize o cadastro direto no app.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-purple-600 group-hover:translate-x-0.5 transition-transform">
                Ver planos disponíveis <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>
        </section>

        {/* SECTION 1: SOBRE A PLATAFORMA (INSTRUTORES AUTÔNOMOS E ALUNOS) */}
        <section id="sobre" className="scroll-mt-20 py-16 sm:py-20">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold uppercase tracking-wider">
                Sobre a Plataforma
              </span>
              <h2
                className="mt-3 font-extrabold text-slate-900 tracking-tight"
                style={{ fontSize: 'clamp(1.6rem, 1.2rem + 1.6vw, 2.5rem)' }}
              >
                Feita para quem ensina e para quem aprende a dirigir
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Selecione o seu perfil abaixo e descubra exatamente como o Gestão AD economiza tempo, profissionaliza
                o atendimento do instrutor autônomo e oferece acompanhamento 100% gratuito para o aluno.
              </p>
            </div>

            {/* Audience Switcher Tabs (Only Instrutor Autônomo & Aluno) */}
            <div className="mt-8 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Perfis da plataforma">
              {(
                [
                  { id: 'INSTRUTOR', label: 'Sou Instrutor Autônomo', icon: Car },
                  { id: 'ALUNO', label: 'Sou Aluno (100% Gratuito)', icon: GraduationCap },
                ] as const
              ).map((tab) => {
                const Icon = tab.icon;
                const active = audienceTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    type="button"
                    role="tab"
                    aria-selected={active}
                    onClick={() => setAudienceTab(tab.id)}
                    className={`inline-flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer min-h-11 ${
                      active
                        ? 'bg-slate-900 text-white shadow-md'
                        : 'bg-white text-slate-700 border border-slate-200 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </div>

            {/* Active Audience Value Card */}
            <div className="mt-8 bg-white rounded-3xl border border-slate-200 shadow-sm p-6 sm:p-8 lg:p-10">
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
                <div className="lg:col-span-5 space-y-4">
                  <span className="inline-block px-3 py-1 rounded-full bg-sky-50 text-sky-800 border border-sky-200 text-xs font-bold">
                    {currentAudience.badge}
                  </span>
                  <h3 className="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug">
                    {currentAudience.headline}
                  </h3>
                  <p className="text-sm text-slate-600 leading-relaxed">{currentAudience.subheadline}</p>
                  <div className="pt-2">
                    <button
                      type="button"
                      onClick={handleAudienceCta}
                      className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-bold shadow-sm transition-colors cursor-pointer"
                    >
                      <span>{currentAudience.ctaLabel}</span>
                      <ArrowRight className="w-4 h-4" aria-hidden="true" />
                    </button>
                  </div>
                </div>

                <div className="lg:col-span-7 grid grid-cols-1 sm:grid-cols-2 gap-4">
                  {currentAudience.bullets.map((b) => (
                    <div
                      key={b.title}
                      className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 space-y-1.5"
                    >
                      <div className="flex items-start gap-2">
                        <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" aria-hidden="true" />
                        <h4 className="text-sm font-bold text-slate-900">{b.title}</h4>
                      </div>
                      <p className="text-xs text-slate-600 leading-relaxed pl-6">{b.desc}</p>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Illustrated Visual Showcase */}
            <div className="mt-10 grid grid-cols-1 md:grid-cols-2 gap-6">
              <figure className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <img
                  src="/showcase/portal-aluno.jpg"
                  alt="Portal do Aluno mostrando barra de progresso das aulas práticas, Check-in GPS e comprovantes de aula em PDF"
                  width={1200}
                  height={518}
                  loading="lazy"
                  className="w-full h-auto rounded-xl border border-slate-200 aspect-[1200/518] object-cover object-top"
                />
                <figcaption className="mt-3 px-1">
                  <strong className="text-sm text-slate-900 block">Portal do Aluno Transparente e 100% Gratuito</strong>
                  <span className="text-xs text-slate-600">
                    O aluno acompanha carga horária cumprida, notas de domínio prático, agenda e baixa recibos assinados
                    em 1 clique — sem pagar nada pela plataforma.
                  </span>
                </figcaption>
              </figure>

              <figure className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs">
                <img
                  src="/showcase/recibo-aula.jpg"
                  alt="Tela de emissão de Recibo e Comprovante de Aula Prática em PDF com assinatura digital e seleção de veículos"
                  width={1200}
                  height={750}
                  loading="lazy"
                  className="w-full h-auto rounded-xl border border-slate-200 aspect-[16/10] object-cover object-top"
                />
                <figcaption className="mt-3 px-1">
                  <strong className="text-sm text-slate-900 block">
                    Comprovantes &amp; Recibos Profissionais em PDF
                  </strong>
                  <span className="text-xs text-slate-600">
                    Emissão instantânea com registro DETRAN, todos os veículos do instrutor, assinatura digital e código
                    de autenticidade.
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* SECTION 2: ACHE UM INSTRUTOR (ÁREA DO ALUNO — 100% GRATUITO) */}
        <section id="ache-instrutor" className="scroll-mt-20 py-16 bg-emerald-950 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold uppercase">
                    <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                    Área do Aluno · Ache um Instrutor
                  </span>
                  <span className="inline-flex items-center gap-1 px-3 py-1 rounded-full bg-emerald-400 text-slate-950 text-xs font-extrabold">
                    100% GRATUITO PARA ALUNOS
                  </span>
                </div>

                <h2
                  className="font-extrabold tracking-tight leading-tight"
                  style={{ fontSize: 'clamp(1.6rem, 1.2rem + 1.5vw, 2.4rem)' }}
                >
                  Encontre instrutores credenciados na sua cidade — ou deixe seu pedido no mapa
                </h2>

                <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
                  <strong>O aluno não paga nada para usar a plataforma.</strong> Use o mesmo mapa interativo do app:
                  escolha seu <strong>Estado</strong>, digite seu <strong>CEP</strong>, filtre por{' '}
                  <strong>categoria CNH (A, B, AB, C, D, E)</strong>, tipo de veículo e câmbio (manual ou automático) em
                  um raio de <strong>5 a 40 km</strong>.
                </p>

                <ul className="space-y-2.5 text-sm text-emerald-100">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Contato direto pelo WhatsApp com instrutores autônomos verificados na sua região.</span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>
                      <strong>Não encontrou instrutor disponível?</strong> Preencha seus dados na mesma tela para que
                      instrutores da plataforma que atendem sua categoria entrem em contato com você.
                    </span>
                  </li>
                </ul>

                <div className="flex flex-wrap gap-3 pt-2">
                  <button
                    type="button"
                    onClick={onOpenFindInstructorMap}
                    className="inline-flex items-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-sm shadow-lg transition-colors cursor-pointer"
                  >
                    <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Abrir Mapa — Ache um Instrutor</span>
                  </button>

                  <button
                    type="button"
                    onClick={onOpenStudentRegister}
                    className="inline-flex items-center gap-2 px-4 py-3.5 rounded-xl bg-emerald-900/80 hover:bg-emerald-800 text-emerald-100 border border-emerald-700 font-semibold text-sm transition-colors cursor-pointer"
                  >
                    <span>Já tenho código do instrutor (Cadastrar Grátis)</span>
                  </button>
                </div>
              </div>

              <div className="lg:col-span-6">
                <div className="rounded-2xl border border-emerald-800 bg-emerald-900/40 p-2 shadow-2xl">
                  <img
                    src="/showcase/mapa-instrutores.jpg"
                    alt="Mapa interativo de busca de instrutores credenciados por CEP, cidade, raio de distância e categoria CNH"
                    width={1200}
                    height={870}
                    loading="lazy"
                    className="w-full h-auto rounded-xl aspect-[1200/870] object-cover object-top"
                  />
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 2.5: RANKING DOS MELHORES INSTRUTORES (MÊS & ANO) */}
        <section
          id="ranking"
          className="scroll-mt-20 py-14 sm:py-16 bg-gradient-to-b from-slate-50 to-white border-b border-slate-200"
        >
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <InstructorRankingBoard onOpenFindInstructorMap={onOpenFindInstructorMap} />
          </div>
        </section>

        {/* SECTION 3: LOCALIZE UM ALUNO (ÁREA DO INSTRUTOR) */}
        <section id="localize-aluno" className="scroll-mt-20 py-16 bg-white border-b border-slate-200">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="bg-slate-900 text-white rounded-3xl p-6 sm:p-10 lg:p-12 shadow-xl relative overflow-hidden">
              <div
                className="absolute -right-20 -top-20 w-72 h-72 rounded-full bg-sky-500/15 blur-3xl pointer-events-none"
                aria-hidden="true"
              />
              <div className="relative grid grid-cols-1 lg:grid-cols-12 gap-8 items-center">
                <div className="lg:col-span-8 space-y-4">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-sky-500/20 border border-sky-400/30 text-sky-300 text-xs font-bold uppercase">
                    <Users className="w-3.5 h-3.5" aria-hidden="true" />
                    Área do Instrutor · Localize um Aluno
                  </span>
                  <h2
                    className="font-extrabold tracking-tight"
                    style={{ fontSize: 'clamp(1.5rem, 1.15rem + 1.4vw, 2.25rem)' }}
                  >
                    Veja agora quem está procurando aulas na sua região e nas categorias que você atende
                  </h2>
                  <p className="text-sm sm:text-base text-slate-300 leading-relaxed max-w-2xl">
                    Já é instrutor cadastrado? Clique abaixo, faça login com seu e-mail e senha e o Gestão AD abrirá
                    diretamente o seu painel <strong>Mapa &amp; Notificações</strong> com a lista de alunos buscando
                    instrutor na sua área de cobertura e categorias (A, B, AB, C, D, E).
                  </p>
                </div>

                <div className="lg:col-span-4 flex flex-col gap-3">
                  <button
                    type="button"
                    onClick={onOpenFindStudentLogin}
                    className="w-full inline-flex items-center justify-center gap-2 px-5 py-4 rounded-xl bg-sky-500 hover:bg-sky-400 text-slate-950 font-extrabold text-sm shadow-lg transition-colors cursor-pointer"
                  >
                    <Search className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Entrar e Localizar Alunos</span>
                    <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                  </button>
                  <p className="text-xs text-slate-400 text-center">
                    Redirecionamento automático para Mapa &amp; Notificações após o login.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* SECTION 4: PLANOS & CADASTRO DE INSTRUTOR (OFERTA DE -> POR + MARKETING DIGITAL + ALUNO GRÁTIS) */}
        <section id="planos" className="scroll-mt-20 py-16 sm:py-20 bg-gradient-to-b from-slate-50 via-white to-slate-100">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto">
              <div className="inline-flex flex-wrap items-center justify-center gap-2">
                <span className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 text-white text-xs font-black uppercase tracking-wider shadow-md shadow-orange-500/25">
                  <Sparkles className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                  Oferta Especial · Até 50% OFF nos Planos de Instrutor
                </span>
              </div>
              <h2
                className="mt-4 font-black text-slate-900 tracking-tight"
                style={{ fontSize: 'clamp(1.7rem, 1.25rem + 1.8vw, 2.75rem)' }}
              >
                Comece hoje com desconto exclusivo e{' '}
                <span className="bg-gradient-to-r from-blue-600 to-emerald-600 bg-clip-text text-transparent">
                  alunos ilimitados
                </span>
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600">
                Garanta a condição promocional de lançamento sem taxa nem comissão sobre suas aulas.
              </p>
            </div>

            {/* Banner explícito: Alunos não pagam nada */}
            <div className="mt-7 max-w-4xl mx-auto rounded-2xl bg-emerald-50 border-2 border-emerald-300 p-4 sm:p-5 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-3">
                <div className="w-10 h-10 rounded-xl bg-emerald-600 text-white flex items-center justify-center shrink-0">
                  <Gift className="w-5 h-5" aria-hidden="true" />
                </div>
                <div>
                  <h3 className="text-sm sm:text-base font-extrabold text-emerald-950">
                    Para Alunos é 100% Gratuito — você não paga nada!
                  </h3>
                  <p className="text-xs sm:text-sm text-emerald-900/90 mt-0.5">
                    Os planos promocionais abaixo são <strong>exclusivos para Instrutores Autônomos</strong>. Alunos
                    usam o mapa, agendamento, notas e recibos em PDF gratuitamente.
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={onOpenFindInstructorMap}
                className="shrink-0 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
              >
                Sou Aluno — Buscar Grátis
              </button>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 lg:gap-7 items-stretch">
              {publicPlans.map((plan) => {
                const isFeatured = plan.id === 'AVANCADO';
                const isMaster = plan.id === 'MASTER';
                const display = formatPublicPlanDisplay(plan);
                const promo = getPlanPromoPricing(plan);
                return (
                  <article
                    key={plan.id}
                    className={`relative rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
                      isFeatured
                        ? 'bg-gradient-to-b from-slate-950 via-slate-900 to-blue-950 text-white border-2 border-sky-400 shadow-2xl shadow-blue-900/30 md:-translate-y-2'
                        : isMaster
                          ? 'bg-white text-slate-900 border-2 border-amber-400/80 shadow-lg hover:shadow-xl'
                          : 'bg-white text-slate-900 border-2 border-emerald-300/80 shadow-md hover:shadow-xl'
                    }`}
                  >
                    {/* Faixa superior chamativa de desconto */}
                    {promo.hasDiscount && (
                      <div className="mb-4 flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wide shadow-xs ${
                            isFeatured
                              ? 'bg-gradient-to-r from-amber-400 to-orange-500 text-slate-950'
                              : isMaster
                                ? 'bg-gradient-to-r from-purple-600 to-indigo-600 text-white'
                                : 'bg-gradient-to-r from-emerald-500 to-teal-500 text-white'
                          }`}
                        >
                          <span>🔥 {promo.discountPercent}% OFF</span>
                        </span>
                        {isFeatured ? (
                          <span className="px-2.5 py-1 rounded-full bg-sky-400/20 border border-sky-300/40 text-sky-200 text-[10px] font-extrabold uppercase">
                            Mais Escolhido
                          </span>
                        ) : isMaster ? (
                          <span className="px-2.5 py-1 rounded-full bg-amber-100 text-amber-900 text-[10px] font-extrabold uppercase">
                            Completo + Fiscal
                          </span>
                        ) : (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-900 text-[10px] font-extrabold uppercase">
                            Melhor Entrada
                          </span>
                        )}
                      </div>
                    )}

                    <div>
                      <h3 className="text-xl font-black tracking-tight">{display.title}</h3>
                      <p className={`text-xs mt-1.5 leading-relaxed ${isFeatured ? 'text-slate-300' : 'text-slate-600'}`}>
                        {display.subtitle}
                      </p>

                      {/* Bloco de preço De -> Por estilo marketing digital */}
                      <div
                        className={`mt-5 p-4 rounded-2xl border ${
                          isFeatured
                            ? 'bg-white/[0.06] border-sky-400/30'
                            : 'bg-slate-50 border-slate-200'
                        }`}
                      >
                        {promo.hasDiscount && (
                          <div className="flex items-center gap-2 text-xs">
                            <span className={isFeatured ? 'text-slate-400 font-semibold' : 'text-slate-500 font-semibold'}>
                              De
                            </span>
                            <del
                              className={`font-mono font-bold text-sm ${
                                isFeatured ? 'text-rose-300/90' : 'text-rose-600'
                              }`}
                            >
                              {formatCurrencyBRL(promo.originalCentavos)}
                            </del>
                            <span className={isFeatured ? 'text-slate-300 font-semibold' : 'text-slate-600 font-semibold'}>
                              por apenas
                            </span>
                          </div>
                        )}

                        <div className="mt-1 flex items-baseline gap-1.5">
                          <span
                            className={`text-4xl font-black tracking-tight ${
                              isFeatured ? 'text-white' : 'text-slate-950'
                            }`}
                          >
                            {formatCurrencyBRL(display.priceCentavos)}
                          </span>
                          <span className={`text-xs font-bold ${isFeatured ? 'text-sky-200' : 'text-slate-500'}`}>
                            / mês
                          </span>
                        </div>

                        {promo.hasDiscount && (
                          <div
                            className={`mt-2.5 inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-[11px] font-extrabold ${
                              isFeatured
                                ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                                : 'bg-emerald-100 text-emerald-900'
                            }`}
                          >
                            <span>
                              Economize {formatCurrencyBRL(promo.savingsCentavos)}/mês (
                              {formatCurrencyBRL(promo.savingsCentavos * 12)}/ano)
                            </span>
                          </div>
                        )}

                        <p className={`text-xs mt-2.5 ${isFeatured ? 'text-sky-300' : 'text-blue-700'} font-bold`}>
                          ✓ Alunos ilimitados · Zero comissão por aula
                        </p>
                      </div>

                      <ul className="mt-5 space-y-2.5 text-xs sm:text-sm">
                        {(plan.destaques || [])
                          .filter((f) => !/cfc|autoescola/i.test(f))
                          .slice(0, 6)
                          .map((feat: string) => (
                            <li key={feat} className="flex items-start gap-2">
                              <CheckCircle2
                                className={`w-4 h-4 shrink-0 mt-0.5 ${
                                  isFeatured ? 'text-emerald-400' : 'text-emerald-600'
                                }`}
                                aria-hidden="true"
                              />
                              <span className={isFeatured ? 'text-slate-200' : 'text-slate-700'}>{feat}</span>
                            </li>
                          ))}
                      </ul>
                    </div>

                    <div className="mt-7 pt-4">
                      <button
                        type="button"
                        onClick={() => onOpenInstructorRegister(plan.id as SaaSPlanType)}
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-black transition-all cursor-pointer min-h-12 shadow-lg ${
                          isFeatured
                            ? 'bg-gradient-to-r from-amber-400 via-orange-400 to-amber-300 hover:from-amber-300 hover:to-orange-300 text-slate-950 shadow-amber-500/25'
                            : isMaster
                              ? 'bg-gradient-to-r from-slate-900 to-indigo-950 hover:from-slate-800 hover:to-indigo-900 text-white'
                              : 'bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white'
                        }`}
                      >
                        <span>
                          {promo.hasDiscount
                            ? `Garantir ${display.title} (${promo.discountPercent}% OFF)`
                            : `Escolher ${display.title}`}
                        </span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 5: DÚVIDAS FREQUENTES */}
        <section id="duvidas" className="scroll-mt-20 py-16 bg-white border-t border-slate-200" aria-labelledby="faq-heading">
          <div className="max-w-4xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center mb-10">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-slate-100 text-slate-700 text-xs font-bold uppercase">
                <BookOpen className="w-3.5 h-3.5" aria-hidden="true" />
                Tire suas Dúvidas
              </span>
              <h2 id="faq-heading" className="mt-3 text-2xl sm:text-3xl font-extrabold text-slate-900">
                Perguntas Frequentes
              </h2>
            </div>

            <div className="space-y-3 mwg-accordion">
              {FAQ_ITEMS.map((item) => (
                <details
                  key={item.q}
                  className="group rounded-2xl border border-slate-200 bg-slate-50/70 open:bg-white open:shadow-xs transition-colors"
                >
                  <summary className="px-5 py-4 font-bold text-sm sm:text-base text-slate-900 cursor-pointer flex items-center gap-3 list-none select-none">
                    <ChevronRight
                      className="w-4 h-4 text-blue-600 shrink-0 transition-transform duration-200 group-open:rotate-90"
                      aria-hidden="true"
                    />
                    <span>{item.q}</span>
                  </summary>
                  <div className="px-5 pb-5 pl-12 text-sm text-slate-600 leading-relaxed">{item.a}</div>
                </details>
              ))}
            </div>
            <div className="mt-8 p-5 rounded-2xl bg-emerald-50 border border-emerald-200 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="space-y-1">
                <p className="text-sm font-extrabold text-emerald-950">Ainda tem alguma dúvida?</p>
                <p className="text-xs sm:text-sm text-emerald-900">
                  Pergunte ao nosso assistente 3D <strong>Turbo AD</strong> ou fale diretamente com o atendimento no
                  WhatsApp.
                </p>
              </div>
              <div className="flex flex-wrap items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => setChatbotOpenSignal((n) => n + 1)}
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
                >
                  <Sparkles className="w-4 h-4 text-sky-400 shrink-0" aria-hidden="true" />
                  <span>Perguntar ao Turbo AD</span>
                </button>
                <a
                  href={SUPPORT_WHATSAPP_URL}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs sm:text-sm font-extrabold shadow-sm"
                >
                  <MessageCircle className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span>Falar no WhatsApp</span>
                </a>
              </div>
            </div>
          </div>
        </section>
        {/* SECTION 6: RESPONSABILIDADES, LGPD & CANAL DE DENÚNCIAS (DEPARTAMENTO JURÍDICO) */}
        <section
          id="denuncias"
          className="scroll-mt-20 py-14 bg-slate-100 border-t border-slate-200"
          aria-labelledby="denuncias-heading"
        >
          <div className="max-w-5xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="rounded-3xl bg-white border border-slate-200 shadow-sm p-6 sm:p-8 space-y-6">
              <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div className="space-y-2 max-w-2xl">
                  <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-100 text-amber-900 text-xs font-extrabold uppercase tracking-wider">
                    <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                    Política de Responsabilidades, LGPD &amp; Canal de Denúncias
                  </span>
                  <h2
                    id="denuncias-heading"
                    className="text-xl sm:text-2xl font-extrabold text-slate-900 tracking-tight"
                  >
                    Guia de Denúncia (Aluno × Profissional) &amp; Isenção Legal
                  </h2>
                  <p className="text-xs sm:text-sm text-slate-600 leading-relaxed">
                    A <strong>Gestão AD</strong> é exclusivamente uma <strong>ferramenta de gestão</strong> para
                    instrutores autônomos — <strong>não se responsabiliza pelas aulas, pagamentos ou condutas</strong>{' '}
                    entre <strong>Instrutor × Aluno</strong> e <strong>Aluno × Instrutor</strong>, nem pelos cadastros
                    de alunos procurando instrutores. Ambas as partes firmam seus acordos diretamente entre si.
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row md:flex-col gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={() => setShowPublicReportModal(true)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-3 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs sm:text-sm font-extrabold shadow-sm cursor-pointer"
                  >
                    <ShieldAlert className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Registrar Denúncia Oficial</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setChatbotReportSignal((n) => n + 1)}
                    className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                  >
                    <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
                    <span>Denunciar com o Mascote Turbo AD</span>
                  </button>
                </div>
              </div>

              <div className="pt-4 border-t border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3 text-xs text-slate-600">
                <p>
                  Toda denúncia registrada é protocolada e encaminhada para avaliação exclusiva do{' '}
                  <strong>Departamento Jurídico da Gestão AD</strong>, em conformidade com a LGPD.
                </p>
                <button
                  type="button"
                  onClick={() => setShowPublicPolicyModal(true)}
                  className="inline-flex items-center gap-1.5 font-extrabold text-blue-700 hover:text-blue-800 underline shrink-0 cursor-pointer"
                >
                  <Scale className="w-3.5 h-3.5" aria-hidden="true" />
                  <span>Ler Termo Resumido de Responsabilidades &amp; LGPD</span>
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-3">
              <Logo theme="dark" size="lg" showSubtitle={true} />
              <p className="text-xs text-slate-400 max-w-md">
                Plataforma completa de gestão pedagógica, financeira, agenda prática e conexão regional para Instrutores
                Autônomos e Alunos (100% gratuito para alunos).
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={onOpenFindInstructorMap}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-emerald-300 cursor-pointer"
              >
                Ache um Instrutor (Grátis)
              </button>
              <button
                type="button"
                onClick={onOpenFindStudentLogin}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-sky-300 cursor-pointer"
              >
                Localize um Aluno
              </button>
              <button
                type="button"
                onClick={() => onOpenInstructorRegister()}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-white cursor-pointer"
              >
                Cadastrar Instrutor
              </button>
              <a
                href={SUPPORT_WHATSAPP_URL}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white"
              >
                <MessageCircle className="w-3.5 h-3.5" aria-hidden="true" />
                <span>WhatsApp Atendimento</span>
              </a>
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
              >
                Acesso Direto (/login)
              </button>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-slate-400">
            <span>© {new Date().getFullYear()} Gestão AD (Auto Direção) · Ferramenta de Gestão SaaS · LGPD</span>
            <div className="flex flex-wrap items-center gap-4">
              <button
                type="button"
                onClick={() => setShowPublicPolicyModal(true)}
                className="hover:text-white underline cursor-pointer"
              >
                Política de Responsabilidades &amp; LGPD
              </button>
              <button
                type="button"
                onClick={() => setShowPublicReportModal(true)}
                className="text-amber-300 hover:text-amber-200 underline cursor-pointer"
              >
                Canal de Denúncias (Jurídico)
              </button>
              <span className="inline-flex items-center gap-1.5 text-slate-500">
                <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
                <span>PWA · Offline-First</span>
              </span>
            </div>
          </div>
        </div>
      </footer>

      {/* Modais exclusivos do Site Público: Termo Resumido Legal & Guia de Denúncias */}
      <PublicSitePolicyModal
        isOpen={showPublicPolicyModal}
        onClose={() => setShowPublicPolicyModal(false)}
        onOpenReportModal={() => setShowPublicReportModal(true)}
      />
      <PublicReportModal
        isOpen={showPublicReportModal}
        onClose={() => setShowPublicReportModal(false)}
        onOpenPolicyModal={() => setShowPublicPolicyModal(true)}
      />

      {/* Dock flutuante com Mascote 3D Turbo AD (Chatbot Seguro) + Atendimento WhatsApp (+55 31 99396-3275) */}
      <SiteAssistantChatbot
        onOpenFindInstructorMap={onOpenFindInstructorMap}
        onOpenInstructorRegister={() => onOpenInstructorRegister()}
        onOpenLogin={onOpenLogin}
        onScrollToPlans={handleScrollToPlans}
        onOpenReportModal={() => setShowPublicReportModal(true)}
        onOpenPolicyModal={() => setShowPublicPolicyModal(true)}
        externalOpenSignal={chatbotOpenSignal}
        externalReportSignal={chatbotReportSignal}
      />
    </div>
  );
};
