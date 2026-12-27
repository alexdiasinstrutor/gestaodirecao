import { supabase, supabaseUrl } from '../lib/supabaseClient';
import {
  DbReadSnapshot,
  ReadOnlyOrgItem,
  ReadOnlyPaymentItem,
  ReadOnlyStudentItem,
} from './types';

function safeReadLocalJson<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return fallback;
    const raw = window.localStorage.getItem(key);
    if (!raw) return fallback;
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

export async function fetchReadOnlyDbSnapshot(params: {
  organizationId: string;
  role: string;
  fallbackOrg?: ReadOnlyOrgItem;
}): Promise<DbReadSnapshot> {
  const { organizationId, role, fallbackOrg } = params;
  const hasRemoteSupabase =
    Boolean(supabaseUrl) && !supabaseUrl.includes('placeholder.supabase.co');

  const localStudents = safeReadLocalJson<Array<Record<string, unknown>>>('gestaoad_students', []);
  const localPayments = safeReadLocalJson<Array<Record<string, unknown>>>('gestaoad_payments', []);
  const localOrgs = safeReadLocalJson<Array<Record<string, unknown>>>('gestaoad_orgs', []);

  let studentsRaw = localStudents;
  let paymentsRaw = localPayments;
  let orgsRaw = localOrgs;

  if (hasRemoteSupabase) {
    try {
      const studentsQuery =
        role === 'SUPER_ADMIN'
          ? supabase
              .from('students')
              .select('id, organization_id, nome, name, cpf, email, telefone, phone, status')
              .limit(1000)
          : supabase
              .from('students')
              .select('id, organization_id, nome, name, cpf, email, telefone, phone, status')
              .eq('organization_id', organizationId)
              .limit(1000);

      const paymentsQuery =
        role === 'SUPER_ADMIN'
          ? supabase
              .from('payment_records')
              .select('id, organization_id, student_id, amount, valor, paid_at, created_at, description, descricao, payment_method')
              .order('created_at', { ascending: false })
              .limit(500)
          : supabase
              .from('payment_records')
              .select('id, organization_id, student_id, amount, valor, paid_at, created_at, description, descricao, payment_method')
              .eq('organization_id', organizationId)
              .order('created_at', { ascending: false })
              .limit(500);

      const orgsQuery =
        role === 'SUPER_ADMIN'
          ? supabase
              .from('organizations')
              .select('id, nome, name, cnpj, cpf, email, cidade, uf, plano, modulos_customizados')
              .limit(1000)
          : supabase
              .from('organizations')
              .select('id, nome, name, cnpj, cpf, email, cidade, uf, plano, modulos_customizados')
              .eq('id', organizationId)
              .limit(10);

      const [stRes, payRes, orgRes] = await Promise.all([studentsQuery, paymentsQuery, orgsQuery]);
      if (!stRes.error && Array.isArray(stRes.data) && stRes.data.length > 0) {
        studentsRaw = stRes.data as Array<Record<string, unknown>>;
      }
      if (!payRes.error && Array.isArray(payRes.data) && payRes.data.length > 0) {
        paymentsRaw = payRes.data as Array<Record<string, unknown>>;
      }
      if (!orgRes.error && Array.isArray(orgRes.data) && orgRes.data.length > 0) {
        orgsRaw = orgRes.data as Array<Record<string, unknown>>;
      }
    } catch {
      // Fallback silencioso para cache local em modo leitura
    }
  }

  const students: ReadOnlyStudentItem[] = studentsRaw
    .map((s) => ({
      id: String(s.id ?? ''),
      organizationId: String(s.organization_id ?? s.organizationId ?? organizationId),
      nome: String(s.nome ?? s.name ?? 'Aluno sem nome'),
      cpf: s.cpf ? String(s.cpf) : undefined,
      email: s.email ? String(s.email) : undefined,
      telefone: s.telefone ? String(s.telefone) : s.phone ? String(s.phone) : undefined,
      status: s.status ? String(s.status) : undefined,
    }))
    .filter((s) => Boolean(s.id) && (role === 'SUPER_ADMIN' || s.organizationId === organizationId))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  const studentById = new Map(students.map((s) => [s.id, s]));

  const payments: ReadOnlyPaymentItem[] = paymentsRaw
    .map((p) => {
      const sid = p.student_id ? String(p.student_id) : p.studentId ? String(p.studentId) : undefined;
      const st = sid ? studentById.get(sid) : undefined;
      return {
        id: String(p.id ?? ''),
        organizationId: String(p.organization_id ?? p.organizationId ?? organizationId),
        studentId: sid,
        studentName: st?.nome,
        studentCpf: st?.cpf,
        studentEmail: st?.email,
        amount: Number(p.amount ?? p.valor ?? 0),
        paidAt: String(p.paid_at ?? p.paidAt ?? p.created_at ?? new Date().toISOString()),
        description: String(p.description ?? p.descricao ?? 'Aulas práticas de direção veicular'),
        paymentMethod: p.payment_method ? String(p.payment_method) : undefined,
      };
    })
    .filter((p) => Boolean(p.id) && p.amount > 0 && (role === 'SUPER_ADMIN' || p.organizationId === organizationId));

  const organizations: ReadOnlyOrgItem[] = orgsRaw
    .map((o) => ({
      id: String(o.id ?? ''),
      nome: String(o.nome ?? o.name ?? 'Organização'),
      cnpj: o.cnpj ? String(o.cnpj) : undefined,
      cpf: o.cpf ? String(o.cpf) : undefined,
      email: o.email ? String(o.email) : undefined,
      cidade: o.cidade ? String(o.cidade) : undefined,
      uf: o.uf ? String(o.uf) : undefined,
      plano: o.plano ? String(o.plano) : undefined,
      modulosCustomizados: Array.isArray(o.modulos_customizados)
        ? (o.modulos_customizados as string[])
        : Array.isArray(o.modulosCustomizados)
        ? (o.modulosCustomizados as string[])
        : undefined,
    }))
    .filter((o) => Boolean(o.id) && (role === 'SUPER_ADMIN' || o.id === organizationId))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  if (fallbackOrg && !organizations.some((o) => o.id === fallbackOrg.id)) {
    organizations.unshift(fallbackOrg);
  }

  return { students, payments, organizations };
}
