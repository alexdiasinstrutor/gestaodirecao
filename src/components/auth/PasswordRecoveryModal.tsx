import React, { useEffect, useState } from 'react';
import {
  X,
  Mail,
  Lock,
  ShieldCheck,
  AlertCircle,
  CheckCircle2,
  KeyRound,
  RefreshCw,
  Send
} from 'lucide-react';
import { db } from '../../lib/storage';
import { authService } from '../../lib/authService';
import { isSupabaseEnabled } from '../../lib/supabaseClient';
import { formatCPF, isValidCPF } from '../../lib/validation';
import { User } from '../../types';

interface PasswordRecoveryModalProps {
  onClose: () => void;
  onSuccessLogin?: (user: User) => void;
}

export const PasswordRecoveryModal: React.FC<PasswordRecoveryModalProps> = ({
  onClose
}) => {
  const [step, setStep] = useState<'VALIDATE' | 'EMAIL_SENT' | 'OFFLINE_CODE' | 'SUCCESS'>('VALIDATE');
  const [email, setEmail] = useState<string>('');
  const [cpf, setCpf] = useState<string>('');
  const [verificationCode, setVerificationCode] = useState<string>('');
  const [sentCode, setSentCode] = useState<string>('');
  const [validatedUser, setValidatedUser] = useState<User | null>(null);
  const [newPassword, setNewPassword] = useState<string>('');
  const [confirmPassword, setConfirmPassword] = useState<string>('');
  const [error, setError] = useState<string>('');
  const [loading, setLoading] = useState<boolean>(false);
  const [resendCooldown, setResendCooldown] = useState<number>(0);
  const [resendNotice, setResendNotice] = useState<string>('');

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearInterval(timer);
  }, [resendCooldown]);

  const handleValidateAndSendLink = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setResendNotice('');

    const cleanEmail = email.trim().toLowerCase();
    const cleanCpf = cpf.replace(/\D/g, '');

    if (!cleanEmail || !cleanEmail.includes('@')) {
      setError('Por favor, informe um e-mail de cadastro válido.');
      return;
    }

    if (cleanCpf.length !== 11 || !isValidCPF(cleanCpf)) {
      setError('O CPF digitado é inválido. Verifique os 11 números informados.');
      return;
    }

    setLoading(true);
    try {
      const check = await authService.verifyCpfAndEmailForReset(cleanEmail, cleanCpf);
      if (!check.ok) {
        setError(
          check.error ||
            'Dados não conferem. Por segurança e conformidade LGPD, a recuperação exige CPF e e-mail do mesmo titular.'
        );
        setLoading(false);
        return;
      }

      if (isSupabaseEnabled()) {
        const sendRes = await authService.sendPasswordResetEmail(cleanEmail);
        if (!sendRes.ok) {
          throw new Error(sendRes.error || 'Não foi possível enviar o e-mail de recuperação.');
        }
        setResendCooldown(60);
        setStep('EMAIL_SENT');
      } else {
        const res = db.validateUserForPasswordRecovery(cleanEmail, cleanCpf);
        if (!res.success || !res.user || !res.code) {
          setError(
            res.message ||
              'Dados não conferem neste dispositivo offline. Verifique seu e-mail e CPF.'
          );
          setLoading(false);
          return;
        }
        setValidatedUser(res.user);
        setSentCode(res.code);
        setStep('OFFLINE_CODE');
      }
    } catch (err: any) {
      setError(err?.message || 'Erro ao solicitar recuperação de senha. Tente novamente.');
    } finally {
      setLoading(false);
    }
  };

  const handleResendEmail = async () => {
    if (resendCooldown > 0) return;
    setError('');
    setLoading(true);
    try {
      const res = await authService.sendPasswordResetEmail(email.trim().toLowerCase());
      if (!res.ok) {
        throw new Error(res.error || 'Falha ao reenviar e-mail.');
      }
      setResendCooldown(60);
      setResendNotice('Novo link enviado com sucesso para o seu e-mail!');
    } catch (err: any) {
      setError(err?.message || 'Erro ao reenviar link.');
    } finally {
      setLoading(false);
    }
  };

  const handleOfflineResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

    if (verificationCode.trim() !== sentCode.trim()) {
      setError('Código de verificação incorreto.');
      return;
    }
    if (!newPassword || newPassword.trim().length < 6) {
      setError('A nova senha deve possuir no mínimo 6 caracteres.');
      return;
    }
    if (newPassword.trim() !== confirmPassword.trim()) {
      setError('As senhas digitadas não coincidem.');
      return;
    }
    if (!validatedUser) {
      setError('Sessão expirada. Reinicie o processo.');
      return;
    }

    setLoading(true);
    try {
      await db.updateUserPasswordAsync(validatedUser.id, newPassword.trim());
      setStep('SUCCESS');
    } catch (err: any) {
      setError('Erro ao salvar nova senha: ' + (err?.message || 'Tente novamente.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        {/* Header */}
        <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 sm:p-2.5 bg-blue-600/30 text-blue-400 border border-blue-500/30 rounded-xl">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base sm:text-lg font-bold text-white">Recuperação Segura de Senha</h2>
              <p className="text-xs text-slate-300">Envio de link oficial por CPF e E-mail</p>
            </div>
          </div>
          <button
            type="button"
            aria-label="Fechar janela"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg transition-colors cursor-pointer"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Body */}
        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {/* STEP 1: VALIDATE CPF & EMAIL */}
          {step === 'VALIDATE' && (
            <form onSubmit={handleValidateAndSendLink} className="space-y-4">
              <div className="p-3.5 bg-blue-50 border border-blue-200 rounded-xl text-blue-900 space-y-1">
                <div className="flex items-center gap-1.5 font-bold">
                  <ShieldCheck className="w-4 h-4 text-blue-600" />
                  <span>Protocolo de Segurança e Proteção LGPD</span>
                </div>
                <p className="text-xs text-blue-800 leading-relaxed">
                  Informe o <strong>CPF</strong> e o <strong>e-mail cadastrado</strong> da sua conta (Instrutor ou Aluno). Após confirmar os dados, enviaremos um link para você cadastrar sua nova senha diretamente pelo e-mail.
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  CPF do Titular (Obrigatório) *
                </label>
                <input
                  aria-label="CPF do Titular (Obrigatório) *"
                  type="text"
                  required
                  value={cpf}
                  onChange={(e) => setCpf(formatCPF(e.target.value))}
                  placeholder="000.000.000-00"
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none font-mono text-xs"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  E-mail de Cadastro *
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    aria-label="E-mail de Cadastro *"
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="seuemail@exemplo.com"
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none font-mono text-xs"
                  />
                </div>
              </div>

              <div className="pt-2">
                <button
                  type="submit"
                  disabled={loading}
                  className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer touch-target"
                >
                  {loading ? (
                    <>
                      <RefreshCw className="w-4 h-4 animate-spin" />
                      <span>Validando Dados e Enviando Link...</span>
                    </>
                  ) : (
                    <>
                      <Send className="w-4 h-4" />
                      <span>Enviar Link de Alteração para Meu E-mail</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* STEP 2: EMAIL LINK SENT */}
          {step === 'EMAIL_SENT' && (
            <div className="space-y-4">
              <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-xl text-emerald-950 space-y-2 text-center">
                <div className="w-11 h-11 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                  <Mail className="w-6 h-6" />
                </div>
                <h3 className="text-sm font-extrabold text-emerald-900">
                  Link de alteração enviado!
                </h3>
                <p className="text-xs text-emerald-800 leading-relaxed">
                  Encaminhamos um e-mail com o link seguro de redefinição de senha para:
                </p>
                <p className="font-mono font-bold text-xs bg-white py-1.5 px-3 rounded-lg border border-emerald-200 inline-block text-slate-900">
                  {email.trim().toLowerCase()}
                </p>
                <p className="text-[11px] text-emerald-800 pt-1">
                  Abra o e-mail (verifique também a caixa de <strong>Spam / Lixo Eletrônico</strong>) e clique no link recebido para definir sua nova senha.
                </p>
              </div>

              {resendNotice && (
                <div className="p-2.5 bg-blue-50 border border-blue-200 text-blue-800 text-xs rounded-lg text-center font-medium">
                  {resendNotice}
                </div>
              )}

              <div className="flex flex-col sm:flex-row gap-2">
                <button
                  type="button"
                  disabled={resendCooldown > 0 || loading}
                  onClick={handleResendEmail}
                  className="px-3.5 py-2.5 border border-slate-300 text-slate-700 hover:bg-slate-50 disabled:opacity-50 rounded-xl font-semibold transition-colors cursor-pointer"
                >
                  {resendCooldown > 0 ? `Reenviar em ${resendCooldown}s` : 'Reenviar E-mail'}
                </button>
                <button
                  type="button"
                  onClick={onClose}
                  className="flex-1 py-2.5 px-4 bg-slate-900 hover:bg-slate-800 text-white rounded-xl font-bold transition-colors cursor-pointer"
                >
                  Voltar para o Login
                </button>
              </div>
            </div>
          )}

          {/* OFFLINE FALLBACK ONLY */}
          {step === 'OFFLINE_CODE' && validatedUser && (
            <form onSubmit={handleOfflineResetPassword} className="space-y-4">
              <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-900 space-y-1">
                <p className="font-bold">Modo Offline Local</p>
                <p>
                  Código local de confirmação: <strong className="font-mono">{sentCode}</strong>
                </p>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Código de Verificação *</label>
                <input
                  aria-label="Código de Verificação"
                  type="text"
                  required
                  maxLength={6}
                  value={verificationCode}
                  onChange={(e) => setVerificationCode(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-xl font-mono text-center text-sm font-bold"
                />
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Nova Senha (mínimo 6 dígitos) *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    aria-label="Nova Senha"
                    type="password"
                    required
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <div>
                <label className="block font-semibold text-slate-700 mb-1">Confirme a Nova Senha *</label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    aria-label="Confirme a Nova Senha"
                    type="password"
                    required
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
              >
                Salvar Nova Senha
              </button>
            </form>
          )}

          {step === 'SUCCESS' && (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <p className="text-sm font-bold text-slate-900">Senha alterada com sucesso!</p>
              <button
                type="button"
                onClick={onClose}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold cursor-pointer"
              >
                Voltar para o Login
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
