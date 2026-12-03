import { createClient } from '@supabase/supabase-js';

// ============================================================
// Cliente Supabase — Sistema de Gestão de Direção (v2)
// Credenciais carregadas exclusivamente via variáveis de ambiente (.env)
// ============================================================

const envUrl = (
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    (import.meta.env.VITE_SUPABASE_URL || import.meta.env.NEXT_PUBLIC_SUPABASE_URL)) ||
  ''
) as string;
const envKey = (
  (typeof import.meta !== 'undefined' &&
    import.meta.env &&
    (import.meta.env.VITE_SUPABASE_ANON_KEY || import.meta.env.NEXT_PUBLIC_SUPABASE_ANON_KEY)) ||
  ''
) as string;

export const supabaseUrl = envUrl.trim();
export const supabaseAnonKey = envKey.trim();

export const supabase = supabaseUrl && supabaseAnonKey
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : createClient('https://placeholder.supabase.co', 'placeholder-anon-key', {
      auth: {
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    });

/**
 * Verifica se o Supabase está configurado com credenciais de ambiente válidas
 */
export function isSupabaseEnabled(): boolean {
  return Boolean(supabaseUrl && supabaseAnonKey);
}

/**
 * Testa a conectividade com o Supabase e mede a latência em ms
 */
export async function testSupabaseClientConnection(): Promise<{
  connected: boolean;
  message: string;
  latencyMs?: number;
}> {
  if (!supabase) {
    return { connected: false, message: 'Supabase não inicializado.' };
  }
  const start = performance.now();
  try {
    const { error } = await supabase.from('organizations').select('id').limit(1);
    const latencyMs = Math.round(performance.now() - start);
    if (error && error.code !== 'PGRST116') {
      return { connected: false, message: `Erro no Supabase: ${error.message}`, latencyMs };
    }
    return {
      connected: true,
      message: `Conexão estabelecida com sucesso (${latencyMs}ms)!`,
      latencyMs,
    };
  } catch (err: any) {
    const latencyMs = Math.round(performance.now() - start);
    return { connected: false, message: `Falha de rede: ${err.message}`, latencyMs };
  }
}

/**
 * Verifica se o provedor Google está habilitado no Supabase
 */
export async function checkIsGoogleAuthEnabled(): Promise<boolean> {
  if (!isSupabaseEnabled()) return false;
  try {
    const res = await fetch(`${supabaseUrl}/auth/v1/settings`, {
      headers: {
        'apikey': supabaseAnonKey,
      },
    });
    if (!res.ok) return false;
    const data = await res.json();
    return Boolean(data?.external?.google);
  } catch {
    return false;
  }
}

/**
 * Inicia fluxo de autenticação / cadastro via Google OAuth
 */
export async function signInWithGoogleOAuth(): Promise<{
  data: any;
  error: any;
  providerDisabled?: boolean;
}> {
  if (!supabase) {
    return { data: null, error: new Error('Supabase indisponível') };
  }

  // Pre-flight: verifica se o provedor Google está ativo no Supabase
  // para evitar redirecionar o usuário para a tela crua de erro HTTP 400 do Supabase
  const isEnabled = await checkIsGoogleAuthEnabled();
  if (!isEnabled) {
    return {
      data: null,
      error: new Error('Provedor Google ainda não habilitado no painel do Supabase.'),
      providerDisabled: true,
    };
  }

  try {
    const res = await supabase.auth.signInWithOAuth({
      provider: 'google',
      options: {
        redirectTo: window.location.origin,
      },
    });
    return res;
  } catch (err: any) {
    return { data: null, error: err };
  }
}

/**
 * Obtém a sessão atual de autenticação (inclui sessões Google)
 */
export async function getSupabaseAuthSession() {
  if (!supabase) return null;
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) return null;
    return session;
  } catch {
    return null;
  }
}
