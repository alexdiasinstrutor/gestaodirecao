import React, { useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  Send,
  X,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  ArrowUpRight,
} from 'lucide-react';
import {
  CHATBOT_WELCOME_MESSAGE,
  CHATBOT_WHATSAPP_URL,
  ChatbotAction,
  getSiteChatbotReply,
} from '../../lib/siteChatbotKnowledge';
import { useEscapeKey } from '../../hooks/useEscapeKey';

interface ChatMessage {
  id: string;
  sender: 'bot' | 'user';
  text: string;
  actions?: ChatbotAction[];
  suggestions?: string[];
  blockedManualDisclosure?: boolean;
}

export interface SiteAssistantChatbotProps {
  onOpenFindInstructorMap: () => void;
  onOpenInstructorRegister: () => void;
  onOpenLogin: () => void;
  onScrollToPlans: () => void;
  externalOpenSignal?: number;
}

const MASCOT_AVATAR_SRC = '/showcase/mascote-atendimento.jpg';

export const SiteAssistantChatbot: React.FC<SiteAssistantChatbotProps> = ({
  onOpenFindInstructorMap,
  onOpenInstructorRegister,
  onOpenLogin,
  onScrollToPlans,
  externalOpenSignal = 0,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-1',
      sender: 'bot',
      text: CHATBOT_WELCOME_MESSAGE.text,
      suggestions: CHATBOT_WELCOME_MESSAGE.suggestions,
    },
  ]);

  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);

  useEscapeKey(() => setIsOpen(false), isOpen);

  useEffect(() => {
    if (externalOpenSignal > 0) {
      setIsOpen(true);
    }
  }, [externalOpenSignal]);

  useEffect(() => {
    if (!isOpen) return;
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [messages, isOpen]);

  useEffect(() => {
    if (!isOpen) return;
    const timer = window.setTimeout(() => {
      inputRef.current?.focus();
    }, 60);
    return () => window.clearTimeout(timer);
  }, [isOpen]);

  const handleSendQuestion = (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text: trimmed,
    };

    const reply = getSiteChatbotReply(trimmed);
    const botMsg: ChatMessage = {
      id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'bot',
      text: reply.text,
      actions: reply.actions,
      suggestions: reply.suggestions,
      blockedManualDisclosure: reply.blockedManualDisclosure,
    };

    setMessages((prev) => [...prev, userMsg, botMsg]);
    setInputValue('');
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendQuestion(inputValue);
  };

  const handleResetChat = () => {
    setMessages([
      {
        id: `welcome-${Date.now()}`,
        sender: 'bot',
        text: CHATBOT_WELCOME_MESSAGE.text,
        suggestions: CHATBOT_WELCOME_MESSAGE.suggestions,
      },
    ]);
    setInputValue('');
  };

  const handleActionClick = (action: ChatbotAction) => {
    switch (action.type) {
      case 'OPEN_PLANS':
        setIsOpen(false);
        onScrollToPlans();
        break;
      case 'OPEN_MAP':
        setIsOpen(false);
        onOpenFindInstructorMap();
        break;
      case 'OPEN_INSTRUCTOR_REGISTER':
        setIsOpen(false);
        onOpenInstructorRegister();
        break;
      case 'OPEN_LOGIN':
        setIsOpen(false);
        onOpenLogin();
        break;
      case 'OPEN_WHATSAPP':
        window.open(CHATBOT_WHATSAPP_URL, '_blank', 'noopener,noreferrer');
        break;
    }
  };

  return (
    <>
      {/* Painel não-modal do Chatbot com Mascote 3D Turbo AD (Modern Web Guidance: native <dialog>) */}
      <dialog
        open={isOpen}
        aria-labelledby="turbo-ad-chat-title"
        className="mwg-chat-dialog fixed bottom-24 right-3 sm:right-5 z-50 w-[min(calc(100vw-1.5rem),24.5rem)] max-h-[min(80dvh,590px)] rounded-3xl overflow-hidden shadow-2xl shadow-slate-950/35 border border-slate-200 bg-white text-slate-900"
      >
        {/* Header fixo */}
        <div className="shrink-0 bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 text-white px-4 py-3.5 flex items-center justify-between gap-3 border-b border-white/10">
          <div className="flex items-center gap-3 min-w-0">
            <div className="relative shrink-0">
              <img
                src={MASCOT_AVATAR_SRC}
                alt="Mascote 3D Turbo AD do Gestão AD"
                width={512}
                height={512}
                className="w-12 h-12 rounded-2xl object-cover bg-white ring-2 ring-sky-400 shadow-md"
              />
              <span
                className="absolute -bottom-0.5 -right-0.5 w-3.5 h-3.5 rounded-full bg-emerald-400 ring-2 ring-slate-950"
                aria-hidden="true"
              />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 id="turbo-ad-chat-title" className="text-sm font-extrabold truncate">
                  Turbo AD · Assistente
                </h2>
                <Sparkles className="w-3.5 h-3.5 text-sky-400 shrink-0" aria-hidden="true" />
              </div>
              <p className="text-[11px] text-sky-200/90 truncate">
                Tire dúvidas sobre planos e recursos
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              type="button"
              onClick={handleResetChat}
              title="Reiniciar conversa"
              aria-label="Reiniciar conversa"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <RotateCcw className="w-4 h-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              title="Fechar assistente (Esc)"
              aria-label="Fechar assistente Turbo AD"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Faixa discreta de transparência e segurança */}
        <div className="shrink-0 px-4 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 text-[11px] text-slate-600">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            Dúvidas comerciais do site · Manuais completos exclusivos para assinantes
          </span>
        </div>

        {/* Histórico de mensagens (rolagem interna com overscroll-behavior: contain) */}
        <div
          className="mwg-chat-scroll flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 space-y-3 bg-slate-50/70"
          aria-live="polite"
        >
          {messages.map((msg) => {
            const isBot = msg.sender === 'bot';
            return (
              <div key={msg.id} className={`flex flex-col ${isBot ? 'items-start' : 'items-end'}`}>
                <div
                  className={`max-w-[90%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line shadow-xs ${
                    isBot
                      ? msg.blockedManualDisclosure
                        ? 'bg-amber-50 text-amber-950 border border-amber-300 rounded-tl-sm'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-tl-sm'
                      : 'bg-blue-600 text-white rounded-tr-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Botões de ação sugeridos pelo Turbo AD */}
                {isBot && msg.actions && msg.actions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                    {msg.actions.map((action) => {
                      const isWa = action.type === 'OPEN_WHATSAPP';
                      return (
                        <button
                          key={`${msg.id}-${action.label}`}
                          type="button"
                          onClick={() => handleActionClick(action)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                            isWa
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : 'bg-slate-900 hover:bg-slate-800 text-white'
                          }`}
                        >
                          <span>{action.label}</span>
                          <ArrowUpRight className="w-3 h-3 shrink-0" aria-hidden="true" />
                        </button>
                      );
                    })}
                  </div>
                )}

                {/* Chips de perguntas rápidas */}
                {isBot && msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                    {msg.suggestions.map((suggestion) => (
                      <button
                        key={`${msg.id}-sug-${suggestion}`}
                        type="button"
                        onClick={() => handleSendQuestion(suggestion)}
                        className="px-2.5 py-1.5 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold transition-colors cursor-pointer text-left"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}
          <div ref={messagesEndRef} />
        </div>

        {/* Rodapé fixo com campo de envio */}
        <form
          onSubmit={handleSubmit}
          className="shrink-0 p-3 bg-white border-t border-slate-200 flex items-center gap-2"
        >
          <input
            ref={inputRef}
            type="text"
            value={inputValue}
            onChange={(e) => setInputValue(e.target.value)}
            placeholder="Digite sua dúvida sobre o Gestão AD..."
            aria-label="Digite sua dúvida para o assistente Turbo AD"
            maxLength={240}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!inputValue.trim()}
            aria-label="Enviar pergunta"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </dialog>

      {/* Dock flutuante unificado no canto inferior direito: Mascote 3D Turbo AD + WhatsApp */}
      <div className="fixed bottom-4 right-4 sm:bottom-5 sm:right-5 z-40 flex flex-col items-end gap-2.5">
        <button
          type="button"
          onClick={() => setIsOpen((prev) => !prev)}
          aria-expanded={isOpen}
          aria-label={isOpen ? 'Fechar assistente Turbo AD' : 'Tirar dúvidas com o mascote Turbo AD'}
          className="group inline-flex items-center gap-2.5 pl-1.5 pr-3.5 sm:pr-4 py-1.5 rounded-full bg-slate-950 hover:bg-slate-900 text-white font-extrabold text-xs sm:text-sm shadow-2xl shadow-slate-950/40 border-2 border-sky-400/70 min-h-14 cursor-pointer"
        >
          <span className="relative shrink-0">
            <img
              src={MASCOT_AVATAR_SRC}
              alt="Avatar 3D Turbo AD"
              width={512}
              height={512}
              loading="lazy"
              className="w-11 h-11 rounded-full object-cover bg-white ring-2 ring-red-500/80 group-hover:scale-105 transition-transform"
            />
            <span
              className="absolute -top-0.5 -right-0.5 w-3 h-3 rounded-full bg-sky-400 ring-2 ring-slate-950"
              aria-hidden="true"
            />
          </span>
          <span className="flex flex-col items-start leading-tight text-left">
            <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300">
              Assistente 3D
            </span>
            <span className="text-xs sm:text-sm font-extrabold text-white">
              {isOpen ? 'Fechar Turbo AD' : 'Tire suas Dúvidas'}
            </span>
          </span>
        </button>

        <a
          href={CHATBOT_WHATSAPP_URL}
          target="_blank"
          rel="noopener noreferrer"
          aria-label="Falar com o atendimento do Gestão AD no WhatsApp"
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-xl shadow-emerald-950/35 border border-emerald-300/60 min-h-11"
        >
          <MessageCircle className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" aria-hidden="true" />
          <span className="hidden sm:inline">Atendimento WhatsApp</span>
          <span className="sm:hidden">WhatsApp</span>
        </a>
      </div>
    </>
  );
};
