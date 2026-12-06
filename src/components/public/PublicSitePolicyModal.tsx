import React from 'react';
import { ShieldCheck, Scale, X, AlertTriangle } from 'lucide-react';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export interface PublicSitePolicyModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenReportModal?: () => void;
}

export const PublicSitePolicyModal: React.FC<PublicSitePolicyModalProps> = ({
  isOpen,
  onClose,
  onOpenReportModal,
}) => {
  useEscapeKey(onClose, isOpen);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="public-policy-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho fixo */}
        <div className="shrink-0 bg-slate-950 text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-slate-800">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-blue-600/20 border border-sky-400/30 text-sky-300 flex items-center justify-center shrink-0">
              <Scale className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="public-policy-title" className="text-base sm:text-lg font-extrabold truncate">
                Política de Responsabilidades, Acesso e LGPD
              </h2>
              <p className="text-xs text-slate-300 truncate">
                Termo Resumido do Site Público · Gestão AD (Auto Direção)
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar política de responsabilidades"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Corpo rolável */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-5 space-y-4 text-xs sm:text-sm text-slate-700 leading-relaxed">
          <div className="rounded-2xl bg-amber-50 border border-amber-300 p-4 flex items-start gap-3">
            <AlertTriangle className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" aria-hidden="true" />
            <div className="space-y-1 text-amber-950">
              <p className="font-extrabold">Aviso Fundamental de Isenção de Responsabilidade</p>
              <p className="text-xs leading-relaxed">
                A <strong>Gestão AD (Auto Direção)</strong> atua exclusivamente como{' '}
                <strong>ferramenta tecnológica de gestão para instrutores autônomos</strong>. Não ministramos aulas,
                não intermediamos pagamentos e <strong>não temos qualquer responsabilidade ou corresponsabilidade</strong>{' '}
                sobre atos, condutas, aulas ou acordos firmados entre <strong>Instrutor × Aluno</strong> e{' '}
                <strong>Aluno × Instrutor</strong>.
              </p>
            </div>
          </div>

          <section className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              1. Natureza Exclusivamente Tecnológica (Ferramenta SaaS)
            </h3>
            <p>
              A Gestão AD disponibiliza software de organização de agenda, acompanhamento pedagógico, registros e
              ferramentas administrativas para instrutores autônomos. A plataforma não presta serviços de instrução de
              trânsito, não possui frota própria, não recebe nem retém valores de aulas (pagamentos e PIX ocorrem
              diretamente entre aluno e instrutor) e não estabelece vínculo empregatício, societário, de agência ou de
              subordinação com nenhuma das partes.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              2. Isenção Legal na Relação Instrutor × Aluno e Aluno × Instrutor
            </h3>
            <p>
              Nos termos do <strong>Código Civil Brasileiro (Lei nº 10.406/2002, art. 265)</strong> e do{' '}
              <strong>Marco Civil da Internet (Lei nº 12.965/2014)</strong>, a Gestão AD fica integralmente isenta de
              responsabilidade civil, administrativa, trabalhista ou penal por:
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>
                Execução, qualidade, segurança veicular, pontualidade, aprovação em exames ou conduta durante aulas
                práticas ou teóricas;
              </li>
              <li>
                Veracidade de credenciais individuais, regularidade documental, negociações de valores, pacotes,
                cancelamentos, reembolsos ou inadimplência;
              </li>
              <li>
                Cadastros de alunos procurando instrutores no mapa e contatos posteriores realizados diretamente entre{' '}
                <strong>Aluno × Instrutor</strong>, cabendo exclusivamente a ambas as partes celebrarem e aceitarem
                acordos claros entre si antes da prestação de qualquer serviço.
              </li>
            </ul>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              3. Navegação, Acesso ao Site e Proteção de Dados (LGPD)
            </h3>
            <p>
              Em conformidade com a <strong>Lei Geral de Proteção de Dados (Lei nº 13.709/2018 — LGPD)</strong>, os
              dados informados voluntariamente neste site (como CEP para busca regional ou dados para registro de
              denúncias) são utilizados estritamente para a finalidade solicitada pelo visitante, sem venda a terceiros.
              Os termos contratuais completos da plataforma e dos planos ficam disponíveis exclusivamente na área
              interna do sistema para usuários autenticados.
            </p>
          </section>

          <section className="space-y-1.5">
            <h3 className="text-sm font-extrabold text-slate-900">
              4. Canal de Denúncias e Análise pelo Departamento Jurídico
            </h3>
            <p>
              Caso ocorra qualquer conduta inadequada, descumprimento grave ou irregularidade envolvendo{' '}
              <strong>Aluno × Profissional</strong> ou <strong>Profissional × Aluno</strong>, a parte interessada pode
              registrar uma denúncia oficial pelo site ou através do assistente <strong>Turbo AD</strong>. Todas as
              denúncias recebidas são protocoladas e encaminhadas exclusivamente para avaliação do{' '}
              <strong>Departamento Jurídico da Gestão AD</strong>, que poderá adotar providências administrativas
              internas na plataforma (como advertência, suspensão preventiva ou banimento definitivo de acesso), sem
              prejuízo das medidas policiais ou judiciais que competem exclusivamente às partes envolvidas.
            </p>
          </section>
        </div>

        {/* Rodapé fixo */}
        <div className="shrink-0 px-5 py-3.5 bg-slate-50 border-t border-slate-200 flex flex-wrap items-center justify-between gap-3">
          <span className="inline-flex items-center gap-1.5 text-xs text-slate-600 font-medium">
            <ShieldCheck className="w-4 h-4 text-blue-600 shrink-0" aria-hidden="true" />
            <span>LGPD · Marco Civil da Internet · Análise Jurídica</span>
          </span>
          <div className="flex items-center gap-2">
            {onOpenReportModal && (
              <button
                type="button"
                onClick={() => {
                  onClose();
                  onOpenReportModal();
                }}
                className="px-3.5 py-2 rounded-xl bg-amber-600 hover:bg-amber-700 text-white text-xs font-extrabold cursor-pointer"
              >
                Registrar Denúncia
              </button>
            )}
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
            >
              Entendi e Fechar
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
