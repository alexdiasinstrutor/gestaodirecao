import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Send,
  X,
  RotateCcw,
  BookOpen,
  ArrowUpRight,
  GripHorizontal,
  ExternalLink,
} from 'lucide-react';
import type { User } from '../../types';
import { getAuthorizedManualsForRole, SystemManualEntry } from '../../lib/systemManuals';
import {
  getInAppTurboReply,
  getInAppWelcomeMessage,
  InAppTurboAction,
} from '../../lib/inAppTurboKnowledge';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface InAppMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  actions?: InAppTurboAction[];
  suggestions?: string[];
  deniedOtherRoleManual?: boolean;
}

export interface InAppTurboAssistantProps {
  currentUser: User;
  onNavigateTab?: (tab: string) => void;
}

type MascotMode = 'IDLE' | 'PROMPT' | 'CHAT';

const IN_APP_MASCOT_GIFS = [
  '/showcase/mascote-idle.gif?v=20261209',
  '/showcase/mascote-aceno.gif?v=20261209',
  '/showcase/mascote-piscadinha.gif?v=20261209',
  '/showcase/mascote-turbo.gif?v=20261209',
  '/showcase/mascote-pensando.gif?v=20261209',
] as const;

const MASCOT_THINKING_GIF = '/showcase/mascote-pensando.gif?v=20261209';
const MASCOT_WELCOME_GIF = '/showcase/mascote-aceno.gif?v=20261209';
const MASCOT_REPLY_GIF = '/showcase/mascote-piscadinha.gif?v=20261209';

function getMascotPixelSize(): number {
  if (typeof window === 'undefined') return 104;
  if (window.innerWidth < 640) return 80;
  if (window.innerWidth < 1024) return 96;
  return 112;
}

function getDefaultRestPosition(elW: number, elH: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x: 20, y: 400 };
  const isMobile = window.innerWidth < 768;
  const rightMargin = isMobile ? 10 : 20;
  // No mobile, fica acima da barra inferior de navegação (~84px) para nunca tampar menus
  const bottomClearance = isMobile ? 86 : 22;
  return {
    x: Math.max(8, window.innerWidth - elW - rightMargin),
    y: Math.max(76, window.innerHeight - elH - bottomClearance),
  };
}

function clampToViewport(x: number, y: number, elW: number, elH: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x, y };
  const pad = 8;
  const maxX = Math.max(pad, window.innerWidth - elW - pad);
  const maxY = Math.max(pad, window.innerHeight - elH - pad);
  return {
    x: Math.max(pad, Math.min(x, maxX)),
    y: Math.max(pad, Math.min(y, maxY)),
  };
}

export const InAppTurboAssistant: React.FC<InAppTurboAssistantProps> = ({
  currentUser,
  onNavigateTab,
}) => {
  const [mode, setMode] = useState<MascotMode>('IDLE');
  const [styleIndex, setStyleIndex] = useState(0);
  const [isThinking, setIsThinking] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [liveStatus, setLiveStatus] = useState('');

  const authorizedManuals = useMemo(
    () => getAuthorizedManualsForRole(currentUser.papel),
    [currentUser.papel]
  );

  const buildInitialMessages = useCallback((): InAppMessage[] => {
    const welcome = getInAppWelcomeMessage(currentUser.papel, currentUser.nome);
    return [
      {
        id: `inapp-welcome-${currentUser.id}-${Date.now()}`,
        sender: 'bot',
        text: welcome.text,
        suggestions: welcome.suggestions,
      },
    ];
  }, [currentUser.id, currentUser.nome, currentUser.papel]);

  const [messages, setMessages] = useState<InAppMessage[]>(() => buildInitialMessages());

  const [mascotPos, setMascotPos] = useState<{ x: number; y: number }>(() => {
    const sz = getMascotPixelSize();
    return getDefaultRestPosition(sz, sz);
  });
  const [isDraggingMascot, setIsDraggingMascot] = useState(false);

  const [chatPos, setChatPos] = useState<{ x: number; y: number }>(() =>
    getDefaultRestPosition(384, 520)
  );
  const [isDraggingChat, setIsDraggingChat] = useState(false);

  const mascotRef = useRef<HTMLDivElement | null>(null);
  const chatRef = useRef<HTMLDialogElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const thinkTimerRef = useRef<number | null>(null);

  const mascotDragState = useRef({
    active: false,
    moved: false,
    startX: 0,
    startY: 0,
    offsetX: 0,
    offsetY: 0,
  });

  const chatDragState = useRef({
    active: false,
    offsetX: 0,
    offsetY: 0,
  });

  // Reinicia contexto e RBAC se o perfil ativo mudar (ex: Master auditando outro perfil)
  useEffect(() => {
    setMessages(buildInitialMessages());
    setIsThinking(false);
    setInputValue('');
  }, [buildInitialMessages]);

  const closeToRest = useCallback(() => {
    if (thinkTimerRef.current) {
      window.clearTimeout(thinkTimerRef.current);
      thinkTimerRef.current = null;
    }
    setIsThinking(false);
    setMode('IDLE');
    const sz = getMascotPixelSize();
    setMascotPos(getDefaultRestPosition(sz, sz));
  }, []);

  useEscapeKey(closeToRest, mode !== 'IDLE');

  useEffect(() => {
    return () => {
      if (thinkTimerRef.current) window.clearTimeout(thinkTimerRef.current);
    };
  }, []);

  useEffect(() => {
    if (mode !== 'IDLE') return;
    const interval = window.setInterval(() => {
      setStyleIndex((prev) => (prev + 1) % IN_APP_MASCOT_GIFS.length);
    }, 5600);
    return () => window.clearInterval(interval);
  }, [mode]);

  // Re-clampa posições responsivamente ao redimensionar ou girar a tela
  useEffect(() => {
    const handleResize = () => {
      const sz = getMascotPixelSize();
      setMascotPos((prev) => clampToViewport(prev.x, prev.y, sz, sz));
      setChatPos((prev) => {
        const w = chatRef.current?.offsetWidth || Math.min(window.innerWidth - 16, 384);
        const h = chatRef.current?.offsetHeight || Math.min(window.innerHeight * 0.76, 540);
        return clampToViewport(prev.x, prev.y, w, h);
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    if (mode !== 'CHAT') return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isThinking, mode]);

  useEffect(() => {
    if (mode !== 'CHAT') return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 80);
    return () => window.clearTimeout(timer);
  }, [mode]);

  const announce = (msg: string) => {
    setLiveStatus(msg);
    window.setTimeout(() => setLiveStatus(''), 900);
  };

  // --- Drag do mascote livre ---
  const handleMascotPointerDown = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (e.button !== 0) return;
    const rect = mascotRef.current?.getBoundingClientRect();
    if (!rect) return;
    mascotDragState.current = {
      active: true,
      moved: false,
      startX: e.clientX,
      startY: e.clientY,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleMascotPointerMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!mascotDragState.current.active) return;
    const dx = Math.abs(e.clientX - mascotDragState.current.startX);
    const dy = Math.abs(e.clientY - mascotDragState.current.startY);
    if (!mascotDragState.current.moved && dx < 4 && dy < 4) return;
    mascotDragState.current.moved = true;
    setIsDraggingMascot(true);
    const sz = getMascotPixelSize();
    setMascotPos(
      clampToViewport(
        e.clientX - mascotDragState.current.offsetX,
        e.clientY - mascotDragState.current.offsetY,
        sz,
        sz
      )
    );
  };

  const handleMascotPointerUp = (e: React.PointerEvent<HTMLButtonElement>) => {
    if (!mascotDragState.current.active) return;
    const wasDrag = mascotDragState.current.moved;
    mascotDragState.current.active = false;
    mascotDragState.current.moved = false;
    setIsDraggingMascot(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    if (!wasDrag) {
      setMode((prev) => (prev === 'PROMPT' ? 'IDLE' : 'PROMPT'));
    }
  };

  const handleMascotKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = 20;
    const sz = getMascotPixelSize();
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x - step, p.y, sz, sz));
      announce('Assistente movido para a esquerda');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x + step, p.y, sz, sz));
      announce('Assistente movido para a direita');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x, p.y - step, sz, sz));
      announce('Assistente movido para cima');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x, p.y + step, sz, sz));
      announce('Assistente movido para baixo');
    }
  };

  // --- Drag da caixa de chat ---
  const handleChatDragStart = (e: React.PointerEvent<HTMLElement>) => {
    const control = (e.target as HTMLElement).closest('button, input, a');
    const isDedicatedHandle = (e.target as HTMLElement).closest('[data-drag-handle="true"]');
    if (e.button !== 0 || (control && !isDedicatedHandle)) return;
    const rect = chatRef.current?.getBoundingClientRect();
    if (!rect) return;
    chatDragState.current = {
      active: true,
      offsetX: e.clientX - rect.left,
      offsetY: e.clientY - rect.top,
    };
    setIsDraggingChat(true);
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handleChatDragMove = (e: React.PointerEvent<HTMLElement>) => {
    if (!chatDragState.current.active) return;
    const w = chatRef.current?.offsetWidth || 360;
    const h = chatRef.current?.offsetHeight || 500;
    setChatPos(
      clampToViewport(
        e.clientX - chatDragState.current.offsetX,
        e.clientY - chatDragState.current.offsetY,
        w,
        h
      )
    );
  };

  const handleChatDragEnd = (e: React.PointerEvent<HTMLElement>) => {
    if (!chatDragState.current.active) return;
    chatDragState.current.active = false;
    setIsDraggingChat(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const openChatPanel = () => {
    const targetW = Math.min(window.innerWidth - 16, 384);
    const targetH = Math.min(window.innerHeight * 0.76, 540);
    setChatPos(getDefaultRestPosition(targetW, targetH));
    setMode('CHAT');
  };

  const openManualPdf = (manual: SystemManualEntry) => {
    window.open(manual.url, '_blank', 'noopener,noreferrer');
  };

  const handleActionClick = (action: InAppTurboAction) => {
    if (action.type === 'OPEN_MANUAL') {
      openManualPdf(action.manual);
    } else if (action.type === 'NAVIGATE_TAB' && onNavigateTab) {
      closeToRest();
      onNavigateTab(action.tab);
    }
  };

  const handleSendQuestion = (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isThinking) return;

    setMessages((prev) => [
      ...prev,
      {
        id: `inapp-user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'user',
        text: trimmed,
      },
    ]);
    setInputValue('');
    setIsThinking(true);

    if (thinkTimerRef.current) window.clearTimeout(thinkTimerRef.current);
    thinkTimerRef.current = window.setTimeout(() => {
      const reply = getInAppTurboReply(trimmed, currentUser.papel);
      setMessages((prev) => [
        ...prev,
        {
          id: `inapp-bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
          sender: 'bot',
          text: reply.text,
          actions: reply.actions,
          suggestions: reply.suggestions,
          deniedOtherRoleManual: reply.deniedOtherRoleManual,
        },
      ]);
      setIsThinking(false);
      thinkTimerRef.current = null;
    }, 550);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendQuestion(inputValue);
  };

  const roleBadgeLabel =
    currentUser.papel === 'SUPER_ADMIN'
      ? 'Admin Master · 3 Manuais'
      : currentUser.papel === 'ALUNO'
        ? 'Portal do Aluno · Manual Liberado'
        : 'Instrutor · Manual Liberado';

  const currentGif =
    mode === 'PROMPT'
      ? MASCOT_WELCOME_GIF
      : mode === 'CHAT'
        ? isThinking
          ? MASCOT_THINKING_GIF
          : MASCOT_REPLY_GIF
        : IN_APP_MASCOT_GIFS[styleIndex];

  const promptOpensLeft =
    typeof window !== 'undefined' ? mascotPos.x > window.innerWidth * 0.42 : true;

  return (
    <div className="no-print">
      <div className="sr-only" aria-live="polite">
        {liveStatus}
      </div>

      {/* Mascote livre e balão de convite */}
      {mode !== 'CHAT' && (
        <div
          ref={mascotRef}
          style={{ left: `${mascotPos.x}px`, top: `${mascotPos.y}px` }}
          className="fixed z-40 select-none"
        >
          {mode === 'PROMPT' && (
            <div
              role="dialog"
              aria-label="Assistente Turbo AD do sistema"
              className={`absolute bottom-2 ${
                promptOpensLeft ? 'right-[calc(100%+8px)]' : 'left-[calc(100%+8px)]'
              } w-60 sm:w-72 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xl shadow-slate-950/25 p-3.5 z-50`}
            >
              <div className="flex items-start justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                  Precisa de ajuda com alguma tela ou abrir o seu Manual?
                </p>
                <button
                  type="button"
                  onClick={closeToRest}
                  aria-label="Fechar balão"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-3 flex flex-col gap-1.5">
                <button
                  type="button"
                  onClick={openChatPanel}
                  className="w-full px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold cursor-pointer"
                >
                  Tirar dúvida com Turbo AD
                </button>
                {authorizedManuals.length === 1 && (
                  <button
                    type="button"
                    onClick={() => openManualPdf(authorizedManuals[0])}
                    className="w-full px-3 py-1.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold inline-flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <BookOpen className="w-3.5 h-3.5 text-blue-600" aria-hidden="true" />
                    <span>Abrir {authorizedManuals[0].title}</span>
                  </button>
                )}
              </div>
            </div>
          )}

          <button
            type="button"
            onPointerDown={handleMascotPointerDown}
            onPointerMove={handleMascotPointerMove}
            onPointerUp={handleMascotPointerUp}
            onPointerCancel={handleMascotPointerUp}
            onKeyDown={handleMascotKeyDown}
            aria-expanded={mode === 'PROMPT'}
            aria-label="Assistente Turbo AD do sistema. Clique para tirar dúvidas ou arraste para mover."
            title="Clique para ajuda ou arraste pela tela"
            className={`mwg-drag-handle ${isDraggingMascot ? 'is-dragging scale-105' : 'hover:scale-105'} relative block bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-sky-400 rounded-full transition-transform`}
          >
            <img
              src={currentGif}
              alt="Turbo AD Assistente da Plataforma"
              width={340}
              height={340}
              draggable={false}
              className="w-20 h-20 sm:w-24 sm:h-24 md:w-28 md:h-28 object-contain pointer-events-none"
            />
          </button>
        </div>
      )}

      {/* Caixa de chat interna arrastável e responsiva */}
      <dialog
        ref={chatRef}
        open={mode === 'CHAT'}
        aria-labelledby="inapp-turbo-title"
        style={mode === 'CHAT' ? { left: `${chatPos.x}px`, top: `${chatPos.y}px` } : undefined}
        className="mwg-chat-dialog fixed z-50 w-[min(calc(100vw-1rem),24rem)] max-h-[min(78dvh,560px)] rounded-3xl overflow-hidden shadow-2xl shadow-slate-950/35 border border-slate-200 bg-white text-slate-900"
      >
        {/* Cabeçalho arrastável */}
        <div
          onPointerDown={handleChatDragStart}
          onPointerMove={handleChatDragMove}
          onPointerUp={handleChatDragEnd}
          onPointerCancel={handleChatDragEnd}
          className={`mwg-drag-handle ${isDraggingChat ? 'is-dragging' : ''} shrink-0 bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 text-white px-4 py-3 flex items-center justify-between gap-2 border-b border-white/10`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={currentGif}
              alt="Turbo AD"
              width={340}
              height={340}
              draggable={false}
              className="w-14 h-14 sm:w-16 sm:h-16 -my-2 object-contain shrink-0 pointer-events-none"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 id="inapp-turbo-title" className="text-sm font-extrabold truncate">
                  Turbo AD · Suporte Interno
                </h2>
                <button
                  type="button"
                  data-drag-handle="true"
                  aria-label="Mover janela do assistente"
                  title="Arraste para mover"
                  className="p-1 rounded-lg text-sky-300/80 hover:text-white hover:bg-white/10"
                >
                  <GripHorizontal className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-[11px] text-sky-200/90 truncate">{roleBadgeLabel}</p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={() => setMessages(buildInitialMessages())}
              title="Reiniciar conversa"
              aria-label="Reiniciar conversa"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={closeToRest}
              title="Fechar (Esc)"
              aria-label="Fechar assistente Turbo AD"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Faixa rápida de Manuais Autorizados pelo Perfil (RBAC) */}
        {authorizedManuals.length > 0 && (
          <div className="shrink-0 px-3.5 py-2 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 overflow-x-auto no-scrollbar">
            <BookOpen className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
            {authorizedManuals.map((m) => (
              <button
                key={m.id}
                type="button"
                onClick={() => openManualPdf(m)}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-white hover:bg-blue-50 text-blue-800 border border-blue-200 text-[11px] font-bold whitespace-nowrap cursor-pointer shrink-0"
              >
                <span>{m.title}</span>
                <ExternalLink className="w-3 h-3 shrink-0" aria-hidden="true" />
              </button>
            ))}
          </div>
        )}

        {/* Mensagens roláveis */}
        <div
          className="mwg-chat-scroll flex-1 min-h-0 overflow-y-auto px-3.5 py-3 space-y-3 bg-slate-50/70"
          aria-live="polite"
        >
          {messages.map((msg, idx) => {
            const isBot = msg.sender === 'bot';
            const isLatestBot = isBot && idx === messages.length - 1 && !isThinking;
            return (
              <div key={msg.id} className={`flex flex-col ${isBot ? 'items-start' : 'items-end'}`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line shadow-xs ${
                    isBot
                      ? msg.deniedOtherRoleManual
                        ? 'bg-amber-50 text-amber-950 border border-amber-300 rounded-tl-sm'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-tl-sm'
                      : 'bg-blue-600 text-white rounded-tr-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {isBot && msg.actions && msg.actions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5 max-w-[95%]">
                    {msg.actions.map((action) => (
                      <button
                        key={`${msg.id}-${action.label}`}
                        type="button"
                        onClick={() => handleActionClick(action)}
                        className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                          action.type === 'OPEN_MANUAL'
                            ? 'bg-blue-600 hover:bg-blue-700 text-white'
                            : 'bg-slate-900 hover:bg-slate-800 text-white'
                        }`}
                      >
                        {action.type === 'OPEN_MANUAL' && (
                          <BookOpen className="w-3 h-3 shrink-0" aria-hidden="true" />
                        )}
                        <span>{action.label}</span>
                        <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                      </button>
                    ))}
                  </div>
                )}

                {isLatestBot && msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                    {msg.suggestions.slice(0, 3).map((sug) => (
                      <button
                        key={`${msg.id}-sug-${sug}`}
                        type="button"
                        onClick={() => handleSendQuestion(sug)}
                        className="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold cursor-pointer text-left"
                      >
                        {sug}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {isThinking && (
            <div className="flex items-end gap-2">
              <img
                src={MASCOT_THINKING_GIF}
                alt="Turbo AD pensando"
                width={340}
                height={340}
                className="w-10 h-10 object-contain shrink-0"
              />
              <div className="relative flex items-center gap-2 px-3 py-2 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 text-xs font-bold">
                <span>Consultando manual</span>
                <span className="inline-flex items-center gap-1" aria-hidden="true">
                  <span className="mwg-think-dot w-1.5 h-1.5 rounded-full bg-sky-600" />
                  <span className="mwg-think-dot w-1.5 h-1.5 rounded-full bg-sky-600" />
                  <span className="mwg-think-dot w-1.5 h-1.5 rounded-full bg-sky-600" />
                </span>
              </div>
            </div>
          )}

          <div ref={messagesEndRef} />
        </div>

        {/* Rodapé de envio */}
        <form
          onSubmit={handleSubmit}
          className="shrink-0 p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Pergunte sobre qualquer tela ou manual..."
            aria-label="Pergunte ao Turbo AD sobre a plataforma"
            maxLength={240}
            className="flex-1 min-w-0 px-3 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isThinking}
            aria-label="Enviar pergunta"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </dialog>
    </div>
  );
};
