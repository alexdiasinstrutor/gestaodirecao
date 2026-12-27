import React, { useState } from 'react';
import {
  X,
  Building,
  Save,
  CheckSquare,
  Square,
  Sparkles,
  Calendar,
  AlertTriangle,
  RotateCcw
} from 'lucide-react';
import { ALL_SYSTEM_MODULES, SAAS_PLANS, getPlanDetails } from '../../lib/saasPlans';
import { maskPhoneInput, cleanPhoneDigits, isValidPhone, formatPhone } from '../../lib/validation';
import type { Organization, OrganizationStatus, SaaSPlanType, PixKeyType, AddressFields } from '../../types';
import { AddressCepFields } from '../common/AddressCepFields';

interface OrganizationEditModalProps {
  organization: Organization;
  onClose: () => void;
  onSave: (updated: Organization) => void;
}

export const OrganizationEditModal: React.FC<OrganizationEditModalProps> = ({
  organization,
  onClose,
  onSave
}) => {
  const [nome, setNome] = useState(organization.nome);
  const [tipo, setTipo] = useState(organization.tipo);
  const [cnpjCpf, setCnpjCpf] = useState(organization.cnpjCpf);
  const [telefone, setTelefone] = useState(organization.telefone || '');
  const [email, setEmail] = useState(organization.email || '');
  const [address, setAddress] = useState<AddressFields>({
    estado: organization.estado || 'MG',
    cep: organization.cep || '',
    logradouro: organization.logradouro || '',
    numero: organization.numero || '',
    complemento: organization.complemento || '',
    bairro: organization.bairro || '',
    cidade: organization.cidade || ''
  });
  const [status, setStatus] = useState<OrganizationStatus>(organization.status);
  const [plano, setPlano] = useState<SaaSPlanType>(organization.plano);
  const [dataVencimentoPlano, setDataVencimentoPlano] = useState(
    organization.dataVencimentoPlano || new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10)
  );
  const [valorMensalReais, setValorMensalReais] = useState(
    organization.valorMensalidadeCentavos
      ? (organization.valorMensalidadeCentavos / 100).toFixed(2)
      : (getPlanDetails(organization.plano).precoSugeridoMensalCentavos / 100).toFixed(2)
  );

  const [chavePix, setChavePix] = useState(organization.chavePix || '');
  const [tipoChavePix, setTipoChavePix] = useState<PixKeyType>(organization.tipoChavePix || 'CNPJ');
  const [beneficiarioPix, setBeneficiarioPix] = useState(organization.beneficiarioPix || organization.nome);
  const [cidadePix, setCidadePix] = useState(organization.cidadePix || organization.cidade || 'SAO PAULO');
  const [error, setError] = useState('');

  // Módulos liberados (se já tinha customizado usa eles, se não usa os padrões do plano)
  const [selectedModules, setSelectedModules] = useState<string[]>(() => {
    if (organization.modulosCustomizados && organization.modulosCustomizados.length > 0) {
      return [...organization.modulosCustomizados];
    }
    return [...getPlanDetails(organization.plano).modulosPermitidos];
  });

  // Ao mudar de plano no select, perguntar/sugerir se quer resetar os módulos para o padrão do novo plano
  const handlePlanChange = (newPlan: SaaSPlanType) => {
    setPlano(newPlan);
    const planDef = getPlanDetails(newPlan);
    setValorMensalReais((planDef.precoSugeridoMensalCentavos / 100).toFixed(2));
    setSelectedModules([...planDef.modulosPermitidos]);
  };

  const toggleModule = (modId: string) => {
    if (selectedModules.includes(modId)) {
      setSelectedModules(selectedModules.filter((m) => m !== modId));
    } else {
      setSelectedModules([...selectedModules, modId]);
    }
  };

  const handleResetToPlanDefault = () => {
    const planDef = getPlanDetails(plano);
    setSelectedModules([...planDef.modulosPermitidos]);
  };

  const handleSelectAll = () => {
    setSelectedModules((prev) =>
      ALL_SYSTEM_MODULES.filter((m) => !m.contratacaoAvulsa || prev.includes(m.id)).map((m) => m.id)
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    let cleanPhone = organization.telefone || '';
    if (telefone.trim()) {
      const phoneDigits = cleanPhoneDigits(telefone);
      if (phoneDigits.length < 10 || !isValidPhone(phoneDigits)) {
        setError('Telefone / WhatsApp inválido. Informe um número brasileiro com DDD válido (10 ou 11 dígitos).');
        return;
      }
      cleanPhone = formatPhone(phoneDigits);
    }

    const valorCentavos = Math.round(parseFloat(valorMensalReais || '0') * 100);

    const updated: Organization = {
      ...organization,
      nome: nome.trim(),
      tipo,
      cnpjCpf: cnpjCpf.trim(),
      telefone: cleanPhone,
      email: email.trim(),
      cep: address.cep?.trim(),
      logradouro: address.logradouro?.trim(),
      numero: address.numero?.trim(),
      complemento: address.complemento?.trim(),
      bairro: address.bairro?.trim(),
      cidade: (address.cidade || '').trim(),
      estado: (address.estado || 'MG').trim().toUpperCase(),
      status,
      plano,
      dataVencimentoPlano,
      valorMensalidadeCentavos: valorCentavos,
      modulosCustomizados: selectedModules,
      chavePix: chavePix.trim(),
      tipoChavePix,
      beneficiarioPix: beneficiarioPix.trim(),
      cidadePix: cidadePix.trim()
    };

    onSave(updated);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/70 backdrop-blur-xs p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-200 overflow-hidden max-h-[92vh] flex flex-col">
        {/* Cabeçalho */}
        <div className="bg-slate-900 text-white p-5 flex items-center justify-between shrink-0">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-purple-600/30 text-purple-300 rounded-xl">
              <Building className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Editar Instrutor & Assinatura</h2>
              <p className="text-xs text-slate-600 font-medium">Configure plano, vigência e permissões granulares de menus</p>
            </div>
          </div>
          <button aria-label="Fechar janela" onClick={onClose} className="text-slate-400 hover:text-white p-1 cursor-pointer">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Formulário */}
        <form onSubmit={handleSubmit} className="p-5 sm:p-6 overflow-y-auto space-y-5 text-xs flex-1">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 shrink-0 text-red-600" />
              <p className="font-semibold text-xs">{error}</p>
            </div>
          )}

          {/* Dados Gerais */}
          <div className="space-y-3">
            <span className="font-bold text-slate-900 uppercase text-xs font-bold text-slate-700 tracking-wider block">
              1. Dados Cadastrais da Instituição
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nome / Razão Social *</label>
                <input aria-label="Nome / Razão Social *"
                  type="text"
                  required
                  value={nome}
                  onChange={(e) => setNome(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Modalidade *</label>
                <select aria-label="Modalidade *"
                  value={tipo}
                  onChange={(e) => setTipo(e.target.value as any)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="INSTRUTOR_AUTONOMO">Instrutor Autônomo</option>
                  <option value="AUTOESCOLA_CFC">Autoescola / Centro de Formação (CFC)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">CNPJ ou CPF *</label>
                <input aria-label="CNPJ ou CPF *"
                  type="text"
                  required
                  value={cnpjCpf}
                  onChange={(e) => setCnpjCpf(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Telefone / WhatsApp</label>
                <input aria-label="Telefone / WhatsApp"
                  type="text"
                  placeholder="(11) 98765-4321"
                  value={telefone}
                  onChange={(e) => {
                    setTelefone(maskPhoneInput(e.target.value));
                    if (error) setError('');
                  }}
                  maxLength={15}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-xs"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">E-mail de Contato</label>
                <input aria-label="E-mail de Contato"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div className="sm:col-span-2">
                <AddressCepFields
                  value={address}
                  onChange={setAddress}
                  required={false}
                  title="Endereço Completo da Instituição / CFC (Validação por CEP)"
                  accentColor="purple"
                />
              </div>
            </div>
          </div>

          {/* Plano e Vigência SaaS */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <span className="font-bold text-slate-900 uppercase text-xs font-bold text-slate-700 tracking-wider block">
              2. Plano SaaS & Gestão de Assinatura
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Plano Contratado *</label>
                <select aria-label="Plano Contratado *"
                  value={plano}
                  onChange={(e) => handlePlanChange(e.target.value as SaaSPlanType)}
                  className="w-full px-3 py-2 border border-purple-400 rounded-xl bg-purple-50/50 font-bold text-purple-900"
                >
                  <option value="DEMO">DEMO (Degustação 7 dias)</option>
                  <option value="BASICO">BÁSICO (R$ 69,90/mês)</option>
                  <option value="AVANCADO">AVANÇADO (R$ 139,90/mês)</option>
                  <option value="MASTER">MASTER (Total R$ 249,90/mês)</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Status da Conta *</label>
                <select aria-label="Status da Conta *"
                  value={status}
                  onChange={(e) => setStatus(e.target.value as OrganizationStatus)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white font-bold"
                >
                  <option value="ATIVO">🟢 ATIVO</option>
                  <option value="BLOQUEADO">🔴 BLOQUEADO</option>
                  <option value="PENDENTE_APROVACAO">🟡 PENDENTE APROVAÇÃO</option>
                  <option value="VENCIDO">🟠 VENCIDO</option>
                  <option value="TESTE">🔵 TESTE</option>
                </select>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Vencimento da Assinatura</label>
                <input aria-label="Vencimento da Assinatura"
                  type="date"
                  value={dataVencimentoPlano}
                  onChange={(e) => setDataVencimentoPlano(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Valor da Mensalidade (R$)</label>
                <input aria-label="Valor da Mensalidade (R$)"
                  type="number"
                  step="0.01"
                  value={valorMensalReais}
                  onChange={(e) => setValorMensalReais(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono font-bold"
                />
              </div>
            </div>
          </div>

          {/* Configurações de Recebimento PIX da Organização */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <span className="font-bold text-slate-900 uppercase text-xs font-bold text-slate-700 tracking-wider block">
              3. Chave PIX Oficial para Recebimento de Alunos
            </span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Tipo da Chave PIX</label>
                <select aria-label="Tipo da Chave PIX"
                  value={tipoChavePix}
                  onChange={(e) => setTipoChavePix(e.target.value as PixKeyType)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl bg-white"
                >
                  <option value="CNPJ">CNPJ</option>
                  <option value="CPF">CPF</option>
                  <option value="EMAIL">E-mail</option>
                  <option value="TELEFONE">Telefone Celular</option>
                  <option value="ALEATORIA">Chave Aleatória (EVP)</option>
                </select>
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Chave PIX</label>
                <input aria-label="Chave PIX"
                  type="text"
                  value={chavePix}
                  onChange={(e) => setChavePix(e.target.value)}
                  placeholder="Ex: 32.194.852/0001-44 ou email"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono"
                />
              </div>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nome do Beneficiário / Titular</label>
                <input aria-label="Nome do Beneficiário / Titular"
                  type="text"
                  value={beneficiarioPix}
                  onChange={(e) => setBeneficiarioPix(e.target.value)}
                  placeholder="Nome no banco (máx 50 carac.)"
                  maxLength={50}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
              <div>
                <label className="block font-semibold text-slate-700 mb-1">Cidade do Beneficiário</label>
                <input aria-label="Cidade do Beneficiário"
                  type="text"
                  value={cidadePix}
                  onChange={(e) => setCidadePix(e.target.value)}
                  placeholder="Ex: SAO PAULO"
                  maxLength={15}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl"
                />
              </div>
            </div>
          </div>

          {/* Permissões Granulares de Módulos (Feature Flags) */}
          <div className="pt-3 border-t border-slate-200 space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <div>
                <span className="font-bold text-slate-900 uppercase text-xs font-bold text-slate-700 tracking-wider block">
                  4. Permissões de Módulos para esta Instituição ({selectedModules.length} de {ALL_SYSTEM_MODULES.length} ativos)
                </span>
                <p className="text-xs text-slate-500">
                  Você pode ligar ou desligar qualquer módulo individualmente para este cliente.
                </p>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  onClick={handleResetToPlanDefault}
                  className="flex items-center gap-1 px-2.5 py-1 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Padrão do Plano</span>
                </button>
                <button
                  type="button"
                  onClick={handleSelectAll}
                  className="px-2.5 py-1 bg-purple-50 hover:bg-purple-100 text-purple-700 rounded-lg text-xs font-semibold cursor-pointer"
                >
                  Liberar Todos
                </button>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 bg-slate-50 p-3 rounded-2xl border border-slate-200">
              {ALL_SYSTEM_MODULES.map((mod) => {
                const isSelected = selectedModules.includes(mod.id);
                return (
                  <button
                    key={mod.id}
                    type="button"
                    onClick={() => toggleModule(mod.id)}
                    className={`flex items-start gap-2 p-2 rounded-xl text-left transition-colors cursor-pointer border ${isSelected
                        ? 'bg-white border-purple-300 shadow-2xs'
                        : 'bg-transparent border-transparent text-slate-400 hover:bg-white/60'
                      }`}
                  >
                    <div className="mt-0.5 shrink-0">
                      {isSelected ? (
                        <CheckSquare className="w-4 h-4 text-purple-600" />
                      ) : (
                        <Square className="w-4 h-4 text-slate-300" />
                      )}
                    </div>
                    <div>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className={`font-semibold ${isSelected ? 'text-slate-900' : 'text-slate-500'}`}>
                          {mod.nome}
                        </span>
                        {mod.contratacaoAvulsa && (
                          <span className="text-[10px] font-bold uppercase tracking-wide px-1.5 py-0.5 rounded bg-amber-100 text-amber-800 border border-amber-300">
                            ADICIONAL CONTRATADO À PARTE
                          </span>
                        )}
                      </div>
                      <span className="text-xs text-slate-600 font-medium line-clamp-1">{mod.descricao}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Botões do Rodapé */}
          <div className="pt-4 border-t border-slate-100 flex flex-col-reverse sm:flex-row justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-slate-300 rounded-xl font-semibold cursor-pointer hover:bg-slate-50 text-slate-700"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="flex items-center justify-center gap-1.5 px-5 py-2 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-xl cursor-pointer shadow-xs"
            >
              <Save className="w-4 h-4" />
              <span>Salvar Alterações</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
