import { supabase, isSupabaseEnabled } from './supabaseClient';
import { isValidCPF } from './validation';
import { db } from './storage';

export interface AuthSessionSummary {
  authenticated: boolean;
  email?: string;
  userId?: string;
}

/**
 * Serviço oficial de autenticação JWT via Supabase Auth (v2).
 * Suporta envio de captchaToken (hCaptcha) quando configurado.
 */
export const authService = {
  async signInWithPassword(
    email: string,
    password: string,
    captchaToken?: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseEnabled()) {
      return { ok: false, error: 'Supabase não configurado nas variáveis de ambiente.' };
    }
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
      options: captchaToken ? { captchaToken } : undefined,
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async signUp(
    email: string,
    password: string,
    metadata?: Record<string, string>,
    captchaToken?: string
  ): Promise<{ ok: boolean; error?: string; needsEmailConfirmation?: boolean }> {
    if (!isSupabaseEnabled()) {
      return { ok: false, error: 'Supabase não configurado nas variáveis de ambiente.' };
    }
    const { data, error } = await supabase.auth.signUp({
      email: email.trim().toLowerCase(),
      password,
      options: {
        ...(metadata ? { data: metadata } : {}),
        ...(captchaToken ? { captchaToken } : {}),
      },
    });
    if (error) return { ok: false, error: error.message };
    const needsEmailConfirmation = Boolean(data?.user && !data?.session);
    return { ok: true, needsEmailConfirmation };
  },

  async signOut(): Promise<void> {
    if (!isSupabaseEnabled()) return;
    await supabase.auth.signOut();
  },

  async verifyCpfAndEmailForReset(
    email: string,
    cpf: string
  ): Promise<{ ok: boolean; error?: string }> {
    const cleanEmail = email.trim().toLowerCase();
    const cleanCpf = cpf.replace(/\D/g, '');
    if (!cleanEmail || !cleanEmail.includes('@')) {
      return { ok: false, error: 'Informe um e-mail válido.' };
    }
    if (cleanCpf.length !== 11 || !isValidCPF(cleanCpf)) {
      return { ok: false, error: 'O CPF digitado é inválido. Verifique os 11 dígitos.' };
    }

    if (isSupabaseEnabled()) {
      try {
        const { data, error } = await supabase.rpc('verify_user_email_and_cpf', {
          p_email: cleanEmail,
          p_cpf: cleanCpf
        });
        if (!error && data && typeof data === 'object' && 'matched' in data) {
          if (!data.matched) {
            return {
              ok: false,
              error:
                'Os dados não conferem. Verifique se o e-mail e o CPF pertencem ao mesmo cadastro ativo na plataforma.'
            };
          }
          return { ok: true };
        }
      } catch {
        // Fallback abaixo se a função RPC ainda não estiver publicada no banco
      }
    }

    const localUsers = db.getUsers();
    const hasLocalUser = localUsers.some((u) => u.email.trim().toLowerCase() === cleanEmail);
    if (hasLocalUser) {
      const localCheck = db.validateUserForPasswordRecovery(cleanEmail, cleanCpf);
      if (!localCheck.success) {
        return {
          ok: false,
          error:
            localCheck.message ||
            'Os dados não conferem. Verifique o CPF e o e-mail cadastrado.'
        };
      }
    }

    return { ok: true };
  },

  async sendPasswordResetEmail(
    email: string,
    captchaToken?: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseEnabled()) {
      return { ok: false, error: 'Supabase não configurado nas variáveis de ambiente.' };
    }
    const redirectTo =
      typeof window !== 'undefined' ? `${window.location.origin}/?recovery=1` : undefined;
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim().toLowerCase(), {
      redirectTo,
      ...(captchaToken ? { captchaToken } : {}),
    });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async updatePassword(newPassword: string): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseEnabled()) {
      return { ok: false, error: 'Supabase não configurado nas variáveis de ambiente.' };
    }
    const { data } = await supabase.auth.getSession();
    if (!data?.session) {
      return { ok: false, error: 'NO_ACTIVE_SESSION' };
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) return { ok: false, error: error.message };
    return { ok: true };
  },

  async getSessionSummary(): Promise<AuthSessionSummary> {
    if (!isSupabaseEnabled()) return { authenticated: false };
    const { data } = await supabase.auth.getSession();
    const user = data?.session?.user;
    if (!user) return { authenticated: false };
    return {
      authenticated: true,
      email: user.email,
      userId: user.id,
    };
  },
};
