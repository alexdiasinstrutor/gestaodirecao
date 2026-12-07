import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Search,
  X,
  UserCheck,
  GraduationCap,
  Car,
  ShieldCheck,
  LogIn,
  Users,
} from 'lucide-react';
import { User } from '../../types';
import { db } from '../../lib/storage';
import { useEscapeKey } from '../../hooks/useEscapeKey';

export type AuditProfileFilterType = 'ALUNO' | 'INSTRUTOR' | 'ADMIN' | 'TODOS';

export interface AuditProfileSwitchModalProps {
  isOpen: boolean;
  onClose: () => void;
  currentUserId: string;
  onSelectProfile: (email: string) => void;
}

function normalizeQuery(text: string): string {
  return String(text || '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

function getProfileCategory(user: User): 'ALUNO' | 'INSTRUTOR' | 'ADMIN' {
  if (user.papel === 'SUPER_ADMIN') return 'ADMIN';
  if (user.papel === 'ALUNO') return 'ALUNO';
  return 'INSTRUTOR';
}

export const AuditProfileSwitchModal: React.FC<AuditProfileSwitchModalProps> = ({
  isOpen,
  onClose,
  currentUserId,
  onSelectProfile,
}) => {
  const [profileType, setProfileType] = useState<AuditProfileFilterType>('ALUNO');
  const [searchTerm, setSearchTerm] = useState('');
  const searchInputRef = useRef<HTMLInputElement | null>(null);

  useEscapeKey(onClose, isOpen);

  useEffect(() => {
    if (!isOpen) return;
    setSearchTerm('');
    const timer = window.setTimeout(() => {
      searchInputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const allOtherUsers = useMemo(() => {
    if (!isOpen) return [];
    return db
      .getUsers()
      .filter((u) => u.id !== currentUserId)
      .sort((a, b) => (a.nome || '').localeCompare(b.nome || '', 'pt-BR'));
  }, [isOpen, currentUserId]);

  const counts = useMemo(() => {
    let aluno = 0;
    let instrutor = 0;
    let admin = 0;
    for (const u of allOtherUsers) {
      const cat = getProfileCategory(u);
      if (cat === 'ALUNO') aluno += 1;
      else if (cat === 'INSTRUTOR') instrutor += 1;
      else admin += 1;
    }
    return {
      ALUNO: aluno,
      INSTRUTOR: instrutor,
      ADMIN: admin,
      TODOS: allOtherUsers.length,
    };
  }, [allOtherUsers]);

  const filteredUsers = useMemo(() => {
    const q = normalizeQuery(searchTerm);
    return allOtherUsers.filter((u) => {
      if (profileType !== 'TODOS' && getProfileCategory(u) !== profileType) {
        return false;
      }
      if (!q) return true;
      const nomeNorm = normalizeQuery(u.nome || '');
      const emailNorm = normalizeQuery(u.email || '');
      return nomeNorm.includes(q) || emailNorm.includes(q);
    });
  }, [allOtherUsers, profileType, searchTerm]);

  if (!isOpen) return null;

  const placeholderByType: Record<AuditProfileFilterType, string> = {
    ALUNO: 'Digite o nome ou e-mail do aluno...',
    INSTRUTOR: 'Digite o nome ou e-mail do instrutor...',
    ADMIN: 'Digite o nome ou e-mail do administrador...',
    TODOS: 'Digite o nome ou e-mail do perfil...',
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/75 backdrop-blur-xs p-3 sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="audit-profile-modal-title"
      onClick={onClose}
    >
      <div
        className="bg-white text-slate-900 rounded-3xl shadow-2xl border border-slate-200 w-full max-w-2xl max-h-[92dvh] flex flex-col overflow-hidden"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabeçalho fixo */}
        <div className="shrink-0 bg-gradient-to-r from-slate-950 via-purple-950 to-slate-900 text-white px-5 py-4 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-purple-500/20 border border-purple-400/40 text-purple-200 flex items-center justify-center shrink-0">
              <UserCheck className="w-5 h-5" aria-hidden="true" />
            </div>
            <div className="min-w-0">
              <h2 id="audit-profile-modal-title" className="text-base sm:text-lg font-extrabold truncate">
                Auditar / Acessar Perfil (Master)
              </h2>
              <p className="text-xs text-purple-200/80 truncate">
                Escolha o tipo de perfil e digite o nome para listar e acessar
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar auditoria de perfil"
            className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer shrink-0"
          >
            <X className="w-5 h-5" aria-hidden="true" />
          </button>
        </div>

        {/* Filtros de Tipo de Perfil + Busca em tempo real (fixos acima da lista) */}
        <div className="shrink-0 px-5 py-4 bg-slate-50 border-b border-slate-200 space-y-3">
          <div className="space-y-1.5">
            <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block">
              1. Escolha o Tipo de Perfil
            </span>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-2" role="tablist" aria-label="Tipo de perfil para auditar">
              <button
                type="button"
                role="tab"
                aria-selected={profileType === 'ALUNO'}
                onClick={() => {
                  setProfileType('ALUNO');
                  searchInputRef.current?.focus();
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  profileType === 'ALUNO'
                    ? 'bg-emerald-600 text-white border-emerald-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <GraduationCap className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Aluno ({counts.ALUNO})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={profileType === 'INSTRUTOR'}
                onClick={() => {
                  setProfileType('INSTRUTOR');
                  searchInputRef.current?.focus();
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  profileType === 'INSTRUTOR'
                    ? 'bg-blue-600 text-white border-blue-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Car className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Instrutor ({counts.INSTRUTOR})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={profileType === 'ADMIN'}
                onClick={() => {
                  setProfileType('ADMIN');
                  searchInputRef.current?.focus();
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  profileType === 'ADMIN'
                    ? 'bg-purple-600 text-white border-purple-600 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <ShieldCheck className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Admin ({counts.ADMIN})</span>
              </button>

              <button
                type="button"
                role="tab"
                aria-selected={profileType === 'TODOS'}
                onClick={() => {
                  setProfileType('TODOS');
                  searchInputRef.current?.focus();
                }}
                className={`flex items-center justify-center gap-1.5 px-3 py-2.5 rounded-xl text-xs font-extrabold border transition-all cursor-pointer ${
                  profileType === 'TODOS'
                    ? 'bg-slate-900 text-white border-slate-900 shadow-xs'
                    : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-100'
                }`}
              >
                <Users className="w-4 h-4 shrink-0" aria-hidden="true" />
                <span>Todos ({counts.TODOS})</span>
              </button>
            </div>
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="audit-profile-search-input"
              className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500 block"
            >
              2. Digite o Nome ou E-mail do Perfil
            </label>
            <div className="relative">
              <Search
                className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
                aria-hidden="true"
              />
              <input
                ref={searchInputRef}
                id="audit-profile-search-input"
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder={placeholderByType[profileType]}
                autoComplete="off"
                className="w-full pl-10 pr-10 py-2.5 rounded-xl border border-slate-300 bg-white text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:border-purple-500"
              />
              {searchTerm && (
                <button
                  type="button"
                  onClick={() => {
                    setSearchTerm('');
                    searchInputRef.current?.focus();
                  }}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 cursor-pointer"
                >
                  <X className="w-4 h-4" aria-hidden="true" />
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Listagem dinâmica conforme digitação (rolagem interna) */}
        <div className="flex-1 min-h-0 overflow-y-auto px-5 py-3.5 space-y-2 bg-white">
          {filteredUsers.length === 0 ? (
            <div className="py-10 text-center space-y-1.5">
              <Search className="w-7 h-7 text-slate-300 mx-auto" aria-hidden="true" />
              <p className="text-sm font-bold text-slate-700">Nenhum perfil encontrado.</p>
              <p className="text-xs text-slate-500">
                Verifique a grafia ou troque o tipo de perfil acima (Aluno, Instrutor, Admin ou Todos).
              </p>
            </div>
          ) : (
            filteredUsers.map((u) => {
              const cat = getProfileCategory(u);
              const badgeStyle =
                cat === 'ADMIN'
                  ? 'bg-purple-100 text-purple-800 border-purple-200'
                  : cat === 'ALUNO'
                    ? 'bg-emerald-100 text-emerald-800 border-emerald-200'
                    : 'bg-blue-100 text-blue-800 border-blue-200';
              const badgeLabel =
                cat === 'ADMIN' ? 'Administrador' : cat === 'ALUNO' ? 'Aluno' : 'Instrutor';

              return (
                <div
                  key={u.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 p-3 rounded-2xl border border-slate-200 hover:border-purple-300 hover:bg-purple-50/30 transition-colors"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div className="w-9 h-9 rounded-xl bg-slate-900 text-white font-extrabold text-sm flex items-center justify-center shrink-0">
                      {(u.nome || '?').charAt(0).toUpperCase()}
                    </div>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <p className="font-bold text-sm text-slate-900 truncate">{u.nome}</p>
                        <span
                          className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full border ${badgeStyle}`}
                        >
                          {badgeLabel}
                        </span>
                      </div>
                      <p className="text-xs text-slate-500 font-mono truncate">{u.email}</p>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      onSelectProfile(u.email);
                      onClose();
                    }}
                    className="inline-flex items-center justify-center gap-1.5 px-3.5 py-2 rounded-xl bg-purple-600 hover:bg-purple-700 text-white text-xs font-extrabold shadow-xs transition-colors cursor-pointer shrink-0"
                  >
                    <LogIn className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span>Acessar Perfil</span>
                  </button>
                </div>
              );
            })
          )}
        </div>

        {/* Rodapé fixo */}
        <div className="shrink-0 px-5 py-3 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3">
          <span className="text-xs text-slate-500 font-medium">
            {filteredUsers.length} perfil{filteredUsers.length === 1 ? '' : 's'} listado
            {filteredUsers.length === 1 ? '' : 's'}
          </span>
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-extrabold cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
