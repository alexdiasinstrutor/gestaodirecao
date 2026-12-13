import React, { useState } from 'react';
import { X, Lock, CheckCircle2, AlertCircle, KeyRound, Eye, EyeOff, RefreshCw } from 'lucide-react';
import { authService } from '../../lib/authService';
import { db } from '../../lib/storage';

interface ResetPasswordFromLinkModalProps {
  recoveryEmail?: string;
  onClose: () => void;
  onCompleted: () => void;
}

export const ResetPasswordFromLinkModal: React.FC<ResetPasswordFromLinkModalProps> = ({
  recoveryEmail,
  onClose,
  onCompleted
}) => {
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');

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
      const res = await authService.updatePassword(cleanPass);
      if (!res.ok) {
        throw new Error(
          res.error === 'NO_ACTIVE_SESSION'
            ? 'Este link de recuperação expirou ou já foi utilizado. Solicite um novo link na tela de login.'
            : res.error || 'Não foi possível atualizar a senha.'
        );
      }

      const session = await authService.getSessionSummary();
      const targetEmail = recoveryEmail || session.email || '';
      if (targetEmail) {
        await db.updateUserPasswordByEmailAsync(targetEmail, cleanPass).catch(() => {});
      }

      if (typeof window !== 'undefined') {
        const url = new URL(window.location.href);
        url.searchParams.delete('recovery');
        url.hash = '';
        window.history.replaceState({}, '', url.pathname + url.search);
      }

      setDone(true);
    } catch (err: any) {
      setError(err?.message || 'Erro ao salvar nova senha.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/80 backdrop-blur-xs p-3 sm:p-4 overflow-y-auto animate-in fade-in duration-200">
      <div className="bg-white w-full max-w-md rounded-2xl shadow-2xl border border-slate-200 overflow-hidden flex flex-col">
        <div className="bg-slate-900 text-white p-4 sm:p-5 flex items-center justify-between border-b border-slate-800">
          <div className="flex items-center gap-3">
            <div className="p-2 bg-emerald-600/25 text-emerald-400 border border-emerald-500/30 rounded-xl">
              <KeyRound className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Definir Nova Senha</h2>
              <p className="text-xs text-slate-300">
                {recoveryEmail ? `Conta: ${recoveryEmail}` : 'Link de recuperação validado'}
              </p>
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

        <div className="p-5 space-y-4 text-xs">
          {error && (
            <div className="p-3 bg-red-50 border border-red-200 text-red-700 rounded-xl flex items-start gap-2">
              <AlertCircle className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{error}</span>
            </div>
          )}

          {done ? (
            <div className="space-y-4 text-center py-2">
              <div className="w-12 h-12 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div className="space-y-1">
                <h3 className="text-sm font-extrabold text-slate-900">Senha alterada com sucesso!</h3>
                <p className="text-slate-600 leading-relaxed">
                  Sua nova senha já está ativa. Você pode entrar normalmente na plataforma usando sua nova senha.
                </p>
              </div>
              <button
                type="button"
                onClick={onCompleted}
                className="w-full py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
              >
                Ir para o Login
              </button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className="space-y-4">
              <div>
                <label className="block font-semibold text-slate-700 mb-1">
                  Nova Senha (mínimo 6 caracteres) *
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    aria-label="Nova Senha"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Digite sua nova senha"
                    className="w-full pl-9 pr-10 py-2 border border-slate-300 rounded-xl focus:border-emerald-600 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-2.5 text-slate-400 hover:text-slate-600 cursor-pointer"
                    aria-label={showPassword ? 'Ocultar senha' : 'Mostrar senha'}
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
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
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Repita a nova senha"
                    className="w-full pl-9 pr-3 py-2 border border-slate-300 rounded-xl focus:border-emerald-600 focus:outline-none"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full flex items-center justify-center gap-2 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 disabled:opacity-60 text-white rounded-xl font-bold shadow-xs transition-colors cursor-pointer"
              >
                {loading ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Salvando Nova Senha...</span>
                  </>
                ) : (
                  <>
                    <CheckCircle2 className="w-4 h-4" />
                    <span>Salvar Nova Senha</span>
                  </>
                )}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
};
