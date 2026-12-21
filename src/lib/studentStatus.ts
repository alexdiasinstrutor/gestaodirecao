import type {
  Student,
  StudentEnrollmentStatus,
  StudentPracticalStage
} from '../types';
import { formatDateBR } from './validation';

/** Retorna a data atual no formato YYYY-MM-DD no fuso horário local. */
export function getTodayLocalISO(now = new Date()): string {
  const year = now.getFullYear();
  const month = String(now.getMonth() + 1).padStart(2, '0');
  const day = String(now.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * Resolve o estágio prático atual do aluno mantendo compatibilidade com registros legados
 * que ainda não possuíam `statusAluno` gravado explicitamente.
 */
export function resolveStudentStage(
  student: Pick<Student, 'status' | 'statusAluno' | 'aulasCumpridas' | 'dataAprovacaoExame'>
): StudentPracticalStage {
  if (student.statusAluno) return student.statusAluno;
  if (student.dataAprovacaoExame) return 'APROVADO_EXAME';
  if (student.status === 'CONCLUIDO') return 'AULAS_FINALIZADAS';
  if ((Number(student.aulasCumpridas) || 0) > 0) return 'EM_AULA';
  return 'MATRICULADO';
}

export interface StageTransitionResult {
  statusAluno: StudentPracticalStage;
  enrollmentStatus: StudentEnrollmentStatus;
  dataFinalizacaoAulas?: string;
  dataAprovacaoExame?: string;
}

/**
 * Calcula o novo par (Status do Aluno + Status da Matrícula + Datas) ao trocar a etapa prática.
 * Quando aprovado no exame, a matrícula passa automaticamente para `CONCLUIDO` ("Finalizada").
 */
export function applyStudentStageTransition(params: {
  currentEnrollmentStatus: StudentEnrollmentStatus;
  currentExamDate?: string;
  currentFinishedDate?: string;
  nextStage: StudentPracticalStage;
  examDate?: string;
  finishedDate?: string;
  todayISO?: string;
}): StageTransitionResult {
  const today = params.todayISO || getTodayLocalISO();
  const preservedCancel = params.currentEnrollmentStatus === 'CANCELADO';

  if (params.nextStage === 'APROVADO_EXAME') {
    const resolvedExamDate =
      (params.examDate || params.currentExamDate || today).trim() || today;
    const resolvedFinishedDate =
      (params.finishedDate || params.currentFinishedDate || resolvedExamDate).trim() ||
      resolvedExamDate;
    return {
      statusAluno: 'APROVADO_EXAME',
      enrollmentStatus: preservedCancel ? 'CANCELADO' : 'CONCLUIDO',
      dataFinalizacaoAulas: resolvedFinishedDate,
      dataAprovacaoExame: resolvedExamDate,
    };
  }

  if (params.nextStage === 'AULAS_FINALIZADAS') {
    const resolvedFinishedDate =
      (params.finishedDate || params.currentFinishedDate || today).trim() || today;
    return {
      statusAluno: 'AULAS_FINALIZADAS',
      enrollmentStatus:
        params.currentEnrollmentStatus === 'CONCLUIDO'
          ? 'EM_ANDAMENTO'
          : params.currentEnrollmentStatus,
      dataFinalizacaoAulas: resolvedFinishedDate,
      dataAprovacaoExame: undefined,
    };
  }

  return {
    statusAluno: params.nextStage,
    enrollmentStatus:
      params.currentEnrollmentStatus === 'CONCLUIDO'
        ? 'EM_ANDAMENTO'
        : params.currentEnrollmentStatus,
    dataFinalizacaoAulas: undefined,
    dataAprovacaoExame: undefined,
  };
}

export function formatEnrollmentStatusLabel(status: StudentEnrollmentStatus): string {
  if (status === 'CONCLUIDO') return 'Finalizada';
  if (status === 'CANCELADO') return 'Cancelada';
  return 'Em Andamento';
}

export interface StudentStageBadgeInfo {
  stage: StudentPracticalStage;
  label: string;
  shortLabel: string;
  enrollmentLabel: string;
  tone: 'emerald' | 'blue' | 'amber' | 'slate' | 'rose';
}

/** Formata os rótulos de exibição do Status do Aluno (incluindo "Aprovado no exame no dia X") e da Matrícula. */
export function formatStudentStageBadge(
  student: Pick<
    Student,
    'status' | 'statusAluno' | 'aulasCumpridas' | 'dataAprovacaoExame' | 'dataFinalizacaoAulas'
  >
): StudentStageBadgeInfo {
  const stage = resolveStudentStage(student);
  const enrollmentLabel = formatEnrollmentStatusLabel(student.status);

  if (student.status === 'CANCELADO') {
    return {
      stage,
      label: 'Matrícula Cancelada',
      shortLabel: 'Cancelada',
      enrollmentLabel,
      tone: 'rose',
    };
  }

  if (stage === 'APROVADO_EXAME') {
    const formattedDate = student.dataAprovacaoExame
      ? formatDateBR(student.dataAprovacaoExame)
      : '';
    const hasValidDate = Boolean(formattedDate && formattedDate !== '-');
    return {
      stage,
      label: hasValidDate
        ? `Aprovado no exame no dia ${formattedDate}`
        : 'Aprovado no exame',
      shortLabel: hasValidDate ? `Aprovado em ${formattedDate}` : 'Aprovado no exame',
      enrollmentLabel,
      tone: 'emerald',
    };
  }

  if (stage === 'AULAS_FINALIZADAS') {
    return {
      stage,
      label: 'Aulas Finalizadas',
      shortLabel: 'Aulas Finalizadas',
      enrollmentLabel,
      tone: 'amber',
    };
  }

  if (stage === 'EM_AULA') {
    return {
      stage,
      label: 'Em Aula',
      shortLabel: 'Em Aula',
      enrollmentLabel,
      tone: 'blue',
    };
  }

  return {
    stage,
    label: 'Matriculado',
    shortLabel: 'Matriculado',
    enrollmentLabel,
    tone: 'slate',
  };
}

/** Filtra alunos por estágio prático ou por status da matrícula. */
export function matchesStudentStatusFilter(
  student: Pick<
    Student,
    'status' | 'statusAluno' | 'aulasCumpridas' | 'dataAprovacaoExame'
  >,
  filter: string
): boolean {
  if (!filter || filter === 'ALL') return true;
  if (filter === 'EM_ANDAMENTO' || filter === 'CONCLUIDO' || filter === 'CANCELADO') {
    return student.status === filter;
  }
  return resolveStudentStage(student) === filter;
}
