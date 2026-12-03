import { supabase, isSupabaseEnabled } from './supabaseClient';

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

  async sendPasswordResetEmail(
    email: string,
    captchaToken?: string
  ): Promise<{ ok: boolean; error?: string }> {
    if (!isSupabaseEnabled()) {
      return { ok: false, error: 'Supabase não configurado nas variáveis de ambiente.' };
    }
    const redirectTo = typeof window !== 'undefined' ? window.location.origin : undefined;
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
