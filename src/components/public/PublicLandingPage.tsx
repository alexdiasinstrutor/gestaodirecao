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
  Building2,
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
} from 'lucide-react';
import { Logo } from '../common/Logo';
import { LegalDocumentsAccess } from '../legal/LegalDocumentsAccess';
import {
  getSaaSPlans,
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

type AudienceTab = 'INSTRUTOR' | 'ALUNO' | 'CFC';

const AUDIENCE_CONTENT: Record<
  AudienceTab,
  {
    badge: string;
    headline: string;
    subheadline: string;
    bullets: { title: string; desc: string }[];
    ctaLabel: string;
    ctaType: 'INSTRUCTOR_PLANS' | 'FIND_INSTRUCTOR' | 'FIND_STUDENT';
  }
> = {
  INSTRUTOR: {
    badge: 'Para Instrutores Autônomos',
    headline: 'Transforme seu celular em um escritório completo e lote sua agenda sem depender de intermediários',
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
        title: 'Financeiro, DRE, Frota e Carnê-Leão (IRPF)',
        desc: 'Controle combustível, manutenção de veículos, pacotes, lucro líquido mensal e relatório organizado para o Imposto de Renda.',
      },
      {
        title: 'Novos alunos chegando pela sua região',
        desc: 'Apareça no mapa de busca por CEP/cidade (5 a 40 km) e receba alertas de alunos procurando aulas na sua categoria.',
      },
    ],
    ctaLabel: 'Ver Planos e Cadastrar como Instrutor',
    ctaType: 'INSTRUCTOR_PLANS',
  },
  ALUNO: {
    badge: 'Para Alunos e Candidatos à CNH',
    headline: 'Encontre um instrutor credenciado perto de você e acompanhe cada evolução até a aprovação',
    subheadline:
      'Total transparência do primeiro contato ao dia da prova prática: horários claros, notas por habilidade, trajeto GPS e comprovantes em PDF sempre à mão.',
    bullets: [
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
        desc: 'Registre o percurso das suas aulas no mapa e baixe comprovantes assinados pelo instrutor direto na tela inicial.',
      },
    ],
    ctaLabel: 'Achar um Instrutor Agora',
    ctaType: 'FIND_INSTRUCTOR',
  },
  CFC: {
    badge: 'Para Autoescolas e CFCs',
    headline: 'Gestão padronizada de instrutores, frota, financeiro e conformidade LGPD em um único painel',
    subheadline:
      'Reduza retrabalho operacional, dê previsibilidade ao fluxo de caixa e ofereça um portal moderno que diferencia a sua autoescola na cidade.',
    bullets: [
      {
        title: 'Múltiplos instrutores e frota integrada',
        desc: 'Organize alunos por instrutor, controle veículos manuais/automáticos, revisões e custos operacionais por carro ou moto.',
      },
      {
        title: 'Financeiro consolidado, DRE e Saúde Financeira',
        desc: 'Acompanhe contas a receber, inadimplência, despesas por categoria, metas de renovação de frota e exportações em PDF e CSV.',
      },
      {
        title: 'Contratos digitais, recibos e auditoria LGPD',
        desc: 'Formalize termos com aceite eletrônico, proteja CPFs com mascaramento automático e mantenha trilha de auditoria imutável.',
      },
      {
        title: 'Aplicativo leve (PWA) e funcionamento Offline-First',
        desc: 'Funciona no celular sem pesar na memória e sincroniza automaticamente quando o sinal de internet volta na rua.',
      },
    ],
    ctaLabel: 'Conhecer Plano Master / CFC',
    ctaType: 'INSTRUCTOR_PLANS',
  },
};

const FAQ_ITEMS = [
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
    a: 'Não! Todo pagamento de aula ou pacote feito via PIX vai 100% direto para a chave PIX do instrutor ou do CFC. Você paga apenas a assinatura transparente do plano escolhido.',
  },
  {
    q: 'Os alunos precisam pagar alguma coisa para usar o Portal do Aluno?',
    a: 'Não. O acesso ao Portal do Aluno (agendamento, notas, Check-in GPS, PIX e download de recibos em PDF) é totalmente gratuito para os alunos vinculados a um instrutor ou CFC da plataforma.',
  },
  {
    q: 'Posso usar no celular durante as aulas na rua?',
    a: 'Sim! A plataforma foi construída com design responsivo e tecnologia PWA (pode ser instalada na tela inicial do Android, iPhone ou computador) e possui Modo Simplificado e suporte offline com sincronização automática.',
  },
];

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

  const handleAudienceCta = () => {
    if (currentAudience.ctaType === 'FIND_INSTRUCTOR') {
      onOpenFindInstructorMap();
    } else if (currentAudience.ctaType === 'FIND_STUDENT') {
      onOpenFindStudentLogin();
    } else {
      const el = document.getElementById('planos');
      if (el) el.scrollIntoView({ behavior: 'smooth' });
      else onOpenInstructorRegister();
    }
  };

  return (
    <div className="min-h-dvh bg-slate-50 text-slate-900 flex flex-col overflow-x-clip">
      <LegalDocumentsAccess />

      {/* Semantic Header + Single Navigation Landmark (Modern Web Guidance) */}
      <header className="sticky top-0 z-40 bg-slate-950/95 backdrop-blur-md border-b border-slate-800/90 text-white">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex items-center justify-between h-16 gap-3">
            <a
              href="#inicio"
              className="flex items-center gap-2 shrink-0 rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-400"
              aria-label="Gestão AD — Início"
            >
              <Logo theme="dark" size="sm" showSubtitle={false} />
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
              </ul>

              <button
                type="button"
                onClick={onOpenLogin}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-blue-600 hover:bg-blue-500 text-white text-xs sm:text-sm font-bold shadow-sm transition-colors cursor-pointer min-h-10"
              >
                <LogIn className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Entrar</span>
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
                Ache um Instrutor (Mapa)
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
            </div>
          )}
        </div>
      </header>

      <main id="inicio" className="flex-1">
        {/* HERO SECTION */}
        <section className="relative bg-slate-950 text-white overflow-hidden">
          <div
            className="absolute inset-0 pointer-events-none opacity-40"
            style={{
              background:
                'radial-gradient(circle at 20% 15%, rgba(37,99,235,0.45), transparent 48%), radial-gradient(circle at 82% 25%, rgba(16,185,129,0.28), transparent 45%)',
            }}
            aria-hidden="true"
          />
          <div className="relative max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-12 sm:py-16 lg:py-20">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 lg:gap-12 items-center">
              <div className="lg:col-span-6 space-y-6">
                <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-500/15 border border-blue-400/30 text-sky-300 text-xs font-bold">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-300 shrink-0" aria-hidden="true" />
                  <span>Plataforma Completa para Instrutores, Alunos e CFCs</span>
                </div>

                <h1
                  className="font-extrabold tracking-tight text-white leading-[1.12]"
                  style={{ fontSize: 'clamp(2rem, 1.35rem + 2.6vw, 3.35rem)' }}
                >
                  A gestão inteligente que conecta <span className="text-sky-400">alunos</span> aos melhores{' '}
                  <span className="text-emerald-400">instrutores de direção</span>.
                </h1>

                <p className="text-base sm:text-lg text-slate-300 leading-relaxed max-w-xl">
                  Agenda prática sem conflitos, Check-in GPS ao vivo, notas padrão DETRAN, recibos em PDF com assinatura
                  digital, cobranças PIX 100% diretas e mapa inteligente para encontrar instrutores ou alunos na sua
                  região.
                </p>

                {/* Primary & Secondary CTAs */}
                <div className="flex flex-col sm:flex-row flex-wrap gap-3 pt-1">
                  <button
                    type="button"
                    onClick={onOpenFindInstructorMap}
                    className="inline-flex items-center justify-center gap-2 px-5 py-3.5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-sm shadow-lg shadow-emerald-500/20 transition-all cursor-pointer min-h-12"
                  >
                    <MapPin className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span>Ache um Instrutor</span>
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

              {/* Hero LCP Showcase Image (fetchPriority="high", no lazy loading, explicit dimensions -> 0 CLS) */}
              <div className="lg:col-span-6">
                <div className="relative rounded-2xl border border-slate-700/80 bg-slate-900/90 p-2 shadow-2xl shadow-blue-950/60">
                  <div className="flex items-center gap-1.5 px-2 pb-2">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-amber-400/80" />
                    <span className="w-2.5 h-2.5 rounded-full bg-emerald-400/80" />
                    <span className="ml-2 text-[11px] font-mono text-slate-400 truncate">
                      gestaoad.vercel.app · Painel Executivo do Instrutor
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
        </section>

        {/* QUICK JOURNEY CARDS (4 PILLARS REQUESTED) */}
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
                  Veja todos os benefícios para Instrutores, Alunos e CFCs com telas reais.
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
                  Consulte o mapa por cidade/CEP (5 a 40 km) ou cadastre seu interesse por categoria.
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
                  Compare os planos atualizados e finalize seu cadastro direto na plataforma.
                </p>
              </div>
              <span className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-purple-600 group-hover:translate-x-0.5 transition-transform">
                Ver planos disponíveis <ChevronRight className="w-3.5 h-3.5" />
              </span>
            </a>
          </div>
        </section>

        {/* SECTION 1: SOBRE A PLATAFORMA (MARKETING DIGITAL POR PERFIL + ILUSTRAÇÕES) */}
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
                Feita para cada lado da direção: Instrutor, Aluno e Autoescola (CFC)
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600 leading-relaxed">
                Selecione o seu perfil abaixo e descubra exatamente como o Gestão AD economiza tempo, profissionaliza
                o atendimento e aumenta seus resultados desde o primeiro dia.
              </p>
            </div>

            {/* Audience Switcher Tabs */}
            <div className="mt-8 flex flex-wrap justify-center gap-2" role="tablist" aria-label="Perfis da plataforma">
              {(
                [
                  { id: 'INSTRUTOR', label: 'Sou Instrutor Autônomo', icon: Car },
                  { id: 'ALUNO', label: 'Sou Aluno (CNH)', icon: GraduationCap },
                  { id: 'CFC', label: 'Sou Autoescola / CFC', icon: Building2 },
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
                    className={`inline-flex items-center gap-2 px-4 py-2.5 rounded-xl text-sm font-bold transition-all cursor-pointer min-h-11 ${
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

            {/* Illustrated Visual Showcase (Below-the-fold lazy loading only per Modern Web Guidance) */}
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
                  <strong className="text-sm text-slate-900 block">Portal do Aluno Transparente</strong>
                  <span className="text-xs text-slate-600">
                    O aluno acompanha carga horária cumprida, notas de domínio prático, agenda e baixa recibos assinados
                    em 1 clique.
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
                    Emissão instantânea com registro DETRAN, todos os veículos da frota, assinatura digital e código de
                    autenticidade.
                  </span>
                </figcaption>
              </figure>
            </div>
          </div>
        </section>

        {/* SECTION 2: ACHE UM INSTRUTOR (ÁREA DO ALUNO + MAPA + DEMANDA REVERSA) */}
        <section id="ache-instrutor" className="scroll-mt-20 py-16 bg-emerald-950 text-white">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-center">
              <div className="lg:col-span-6 space-y-5">
                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/20 border border-emerald-400/30 text-emerald-300 text-xs font-bold uppercase">
                  <GraduationCap className="w-3.5 h-3.5" aria-hidden="true" />
                  Área do Aluno · Ache um Instrutor
                </span>

                <h2
                  className="font-extrabold tracking-tight leading-tight"
                  style={{ fontSize: 'clamp(1.6rem, 1.2rem + 1.5vw, 2.4rem)' }}
                >
                  Encontre instrutores credenciados na sua cidade — ou deixe seu pedido no mapa
                </h2>

                <p className="text-sm sm:text-base text-emerald-100/90 leading-relaxed">
                  Use o mesmo mapa interativo da plataforma: escolha seu <strong>Estado</strong>, digite seu{' '}
                  <strong>CEP</strong>, filtre por <strong>categoria CNH (A, B, AB, C, D, E)</strong>, tipo de veículo e
                  câmbio (manual ou automático) em um raio de <strong>5 a 40 km</strong>.
                </p>

                <ul className="space-y-2.5 text-sm text-emerald-100">
                  <li className="flex items-start gap-2.5">
                    <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" aria-hidden="true" />
                    <span>Contato direto pelo WhatsApp com instrutores verificados na sua região.</span>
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
                    <span>Já tenho código do instrutor (Cadastrar)</span>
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

        {/* SECTION 3: LOCALIZE UM ALUNO (ÁREA DO INSTRUTOR COM LOGIN DIRETO PARA DEMANDA REGIONAL) */}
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

        {/* SECTION 4: PLANOS & CADASTRO DE INSTRUTOR (SINCRONIZADO EM TEMPO REAL COM O MASTER) */}
        <section id="planos" className="scroll-mt-20 py-16 sm:py-20 bg-slate-50">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
            <div className="text-center max-w-3xl mx-auto">
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-100 text-purple-800 text-xs font-bold uppercase tracking-wider">
                Planos &amp; Cadastro de Instrutor
              </span>
              <h2
                className="mt-3 font-extrabold text-slate-900 tracking-tight"
                style={{ fontSize: 'clamp(1.6rem, 1.2rem + 1.6vw, 2.5rem)' }}
              >
                Escolha o plano ideal e comece a usar hoje mesmo
              </h2>
              <p className="mt-3 text-sm sm:text-base text-slate-600">
                Valores e limites sincronizados em tempo real com a plataforma. Ao escolher um plano, você será levado
                diretamente à tela de cadastro do instrutor já com o plano selecionado.
              </p>
            </div>

            <div className="mt-10 grid grid-cols-1 md:grid-cols-3 gap-6 items-stretch">
              {publicPlans.map((plan) => {
                const isFeatured = plan.id === 'AVANCADO';
                return (
                  <article
                    key={plan.id}
                    className={`rounded-3xl p-6 sm:p-7 flex flex-col justify-between transition-all ${
                      isFeatured
                        ? 'bg-slate-900 text-white border-2 border-blue-500 shadow-2xl shadow-blue-900/15'
                        : 'bg-white text-slate-900 border border-slate-200 shadow-sm hover:shadow-md'
                    }`}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h3 className="text-lg font-extrabold">{plan.nome}</h3>
                        {isFeatured && (
                          <span className="px-2.5 py-1 rounded-full bg-blue-500 text-white text-[11px] font-extrabold uppercase">
                            Mais Popular
                          </span>
                        )}
                      </div>
                      <p className={`text-xs mt-1.5 leading-relaxed ${isFeatured ? 'text-slate-300' : 'text-slate-500'}`}>
                        {plan.recomendadoPara || plan.tagline}
                      </p>

                      <div className="mt-5 pb-5 border-b border-slate-200/20">
                        <div className="flex items-baseline gap-1">
                          <span className="text-3xl font-black tracking-tight">
                            {formatCurrencyBRL(plan.precoSugeridoMensalCentavos)}
                          </span>
                          <span className={`text-xs font-medium ${isFeatured ? 'text-slate-400' : 'text-slate-500'}`}>
                            / mês
                          </span>
                        </div>
                        <p className={`text-xs mt-1.5 ${isFeatured ? 'text-sky-300' : 'text-blue-700'} font-semibold`}>
                          {plan.limiteAlunos > 0 ? `Até ${plan.limiteAlunos} alunos ativos` : 'Alunos ilimitados'} ·{' '}
                          {plan.limiteInstrutores > 0
                            ? `${plan.limiteInstrutores} instrutor(es)`
                            : 'Instrutores ilimitados'}
                        </p>
                      </div>

                      <ul className="mt-5 space-y-2.5 text-xs sm:text-sm">
                        {(plan.destaques || []).slice(0, 6).map((feat: string) => (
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
                        className={`w-full inline-flex items-center justify-center gap-2 px-4 py-3.5 rounded-xl text-sm font-extrabold transition-colors cursor-pointer min-h-12 ${
                          isFeatured
                            ? 'bg-blue-500 hover:bg-blue-400 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                      >
                        <span>Escolher {plan.nome}</span>
                        <ArrowRight className="w-4 h-4 shrink-0" aria-hidden="true" />
                      </button>
                    </div>
                  </article>
                );
              })}
            </div>
          </div>
        </section>

        {/* SECTION 5: DÚVIDAS FREQUENTES (Native <details> / <summary> Accordion per Modern Web Guidance) */}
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
          </div>
        </section>
      </main>

      {/* FOOTER */}
      <footer className="bg-slate-950 text-slate-300 border-t border-slate-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10">
          <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
            <div className="space-y-2">
              <Logo theme="dark" size="sm" showSubtitle={false} />
              <p className="text-xs text-slate-400 max-w-md">
                Plataforma completa de gestão pedagógica, financeira, agenda prática e conexão regional para Instrutores
                Autônomos, Alunos e Centros de Formação de Condutores (CFCs).
              </p>
            </div>
            <div className="flex flex-wrap gap-3 text-xs font-semibold">
              <button
                type="button"
                onClick={onOpenFindInstructorMap}
                className="px-3 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 border border-slate-800 text-emerald-300 cursor-pointer"
              >
                Ache um Instrutor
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
              <button
                type="button"
                onClick={onOpenLogin}
                className="px-3 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white cursor-pointer"
              >
                Entrar no Sistema
              </button>
            </div>
          </div>
          <div className="mt-8 pt-6 border-t border-slate-800/80 flex flex-col sm:flex-row items-center justify-between gap-2 text-xs text-slate-500">
            <span>© {new Date().getFullYear()} Gestão AD (Auto Direção) · Conformidade CONTRAN &amp; LGPD</span>
            <span className="inline-flex items-center gap-1.5">
              <Calendar className="w-3.5 h-3.5" aria-hidden="true" />
              <span>PWA · Offline-First · 100% Responsivo</span>
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
};
