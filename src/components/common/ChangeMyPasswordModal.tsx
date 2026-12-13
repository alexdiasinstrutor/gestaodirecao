import React, { useState } from 'react';
import {
  X,
  Lock,
  KeyRound,
  CheckCircle2,
  AlertCircle,
  Eye,
  EyeOff,
  Mail,
  RefreshCw
} from 'lucide-react';
import { User } from '../../types';
import { authService } from '../../lib/authService';
import { db } from '../../lib/storage';
import { isSupabaseEnabled } from '../../lib/supabaseClient';
import { formatCPF, isValidCPF } from '../../lib/validation';

interface ChangeMyPasswordModalProps {
  currentUser: User;
  onClose: () => void;
  onPasswordUpdated?: (updatedUser: User) => void;
}

export const ChangeMyPasswordModal: React.FC<ChangeMyPasswordModalProps> = ({
  currentUser,
  onClose,
  onPasswordUpdated
}) => {
  const [cpfConfirm, setCpfConfirm] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPass, setShowPass] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sendingLink, setSendingLink] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanCpf = cpfConfirm.replace(/\D/g, '');
    if (cleanCpf.length !== 11 || !isValidCPF(cleanCpf)) {
      setError('Informe um CPF válido (11 dígitos) para confirmar sua identidade.');
      return;
    }

    const userFullCpfDigits = (currentUser.cpfCompleto || '').replace(/\D/g, '');
    if (userFullCpfDigits && userFullCpfDigits !== cleanCpf) {
      setError('O CPF informado não confere com o CPF cadastrado na sua conta.');
      return;
    }
    if (!userFullCpfDigits && currentUser.cpfUltimos4 && !cleanCpf.endsWith(currentUser.cpfUltimos4)) {
      setError('Os últimos dígitos do CPF não conferem com seu cadastro.');
      return;
    }

    const cleanPass = newPassword.trim();
    if (cleanPass.length < 6) {
      setError('A nova senha deve possuir no mínimo 6 caracteres.');
      return;
    }
    if (cleanPass !== confirmPassword.trim()) {
      setError('As senhas digitadas não coincidem.');
      return;
    }

    setLoading(true);
    try {
      let authWarning = '';
      if (isSupabaseEnabled()) {
        const authRes = await authService.updatePassword(cleanPass);
        if (!authRes.ok) {
          if (authRes.error === 'NO_ACTIVE_SESSION') {
            authWarning =
              ' Sua sessão JWT de autenticação havia expirado; clique em "Enviar Link para Meu E-mail" caso queira sincronizar também pelo link oficial.';
          } else {
            throw new Error(authRes.error || 'Erro ao atualizar senha no servidor.');
          }
        }
      }

      const ok = await db.updateUserPasswordAsync(currentUser.id, cleanPass);
      if (!ok) {
        throw new Error('Não foi possível atualizar o registro do usuário.');
      }

      const refreshed = db.getUserById(currentUser.id) || {
        ...currentUser,
        senhaTemporaria: cleanPass
      };
      onPasswordUpdated?.(refreshed);
      setSuccessMsg(`Senha alterada com sucesso!${authWarning}`);
      setNewPassword('');
      setConfirmPassword('');
    } catch (err: any) {
      setError(err?.message || 'Erro ao alterar senha.');
    } finally {
      setLoading(false);
    }
  };

  const handleSendResetLink = async () => {
    setError('');
    setSuccessMsg('');
    if (!isSupabaseEnabled()) {
      setError('Envio por e-mail requer conexão com o servidor Supabase.');
      return;
    }
    setSendingLink(true);
    try {
      const res = await authService.sendPasswordResetEmail(currentUser.email);
      if (!res.ok) {
        throw new Error(res.error || 'Não foi possível enviar o e-mail de redefinição.');
      }
      setSuccessMsg(
        `Enviamos um link oficial de alteração de senha para ${currentUser.email}. Verifique sua Caixa de Entrada e Spam.`
      );
    } catch (err: any) {
      setError(err?.message || 'Erro ao enviar e-mail de alteração de senha.');
    } finally {
      setSendingLink(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col max-h-[92vh]">
        <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800 shrink-0">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-blue-600/25 text-blue-400 border border-blue-500/30 rounded-xl">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Alterar Minha Senha</h2>
              <p className="text-xs text-slate-300 truncate max-w-[240px]">{currentUser.email}</p>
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

        <div className="p-5 overflow-y-auto space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {successMsg && (
            <div className="p-3 bg-emerald-50 border border-emerald-200 text-emerald-800 rounded-xl flex items-start gap-2">
              <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0 mt-0.5" />
              <span>{successMsg}</span>
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-3.5">
            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Confirme seu CPF *
              </label>
              <input
                aria-label="Confirme seu CPF"
                type="text"
                required
                value={cpfConfirm}
                onChange={(e) => setCpfConfirm(formatCPF(e.target.value))}
                placeholder="000.000.000-00"
                className="w-full px-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none font-mono"
              />
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Nova Senha (mínimo 6 dígitos) *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  aria-label="Nova Senha"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                  className="w-full pl-9 pr-10 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={() => setShowPass((p) => !p)}
                  className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                >
                  {showPass ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                </button>
              </div>
            </div>

            <div>
              <label className="block font-semibold text-slate-700 mb-1">
                Confirmar Nova Senha *
              </label>
              <div className="relative">
                <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                <input
                  aria-label="Confirmar Nova Senha"
                  type={showPass ? 'text' : 'password'}
                  required
                  minLength={6}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Repita a nova senha"
                  className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl focus:border-blue-600 focus:outline-none"
                />
              </div>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:opacity-60 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
            >
              {loading ? (
                <>
                  <RefreshCw className="w-4 h-4 animate-spin" />
                  <span>Atualizando Senha...</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Salvar Nova Senha</span>
                </>
              )}
            </button>
          </form>

          {isSupabaseEnabled() && (
            <div className="pt-3 border-t border-slate-100 space-y-2">
              <p className="text-[11px] text-slate-500">
                Prefere alterar usando um link de confirmação enviado ao seu e-mail?
              </p>
              <button
                type="button"
                disabled={sendingLink}
                onClick={handleSendResetLink}
                className="w-full flex items-center justify-center gap-2 py-2 px-3 bg-slate-100 hover:bg-slate-200 disabled:opacity-60 text-slate-800 rounded-xl font-semibold transition-colors cursor-pointer"
              >
                <Mail className="w-3.5 h-3.5 text-blue-600" />
                <span>{sendingLink ? 'Enviando link...' : 'Enviar Link de Alteração para Meu E-mail'}</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
