import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  MessageCircle,
  Send,
  X,
  RotateCcw,
  ShieldCheck,
  ArrowUpRight,
  GripHorizontal,
} from 'lucide-react';
import {
  CHATBOT_WELCOME_MESSAGE,
  CHATBOT_WHATSAPP_URL,
  ChatbotAction,
  getSiteChatbotReply,
} from '../../lib/siteChatbotKnowledge';
import {
  isValidEmailBasic,
  ReportRelationType,
  submitPlatformReport,
} from '../../lib/platformReports';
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
  onOpenReportModal?: () => void;
  onOpenPolicyModal?: () => void;
  externalOpenSignal?: number;
  externalReportSignal?: number;
}

type ReportWizardStep =
  | 'NONE'
  | 'RELATION'
  | 'REPORTER_NAME'
  | 'REPORTER_PHONE'
  | 'REPORTER_EMAIL'
  | 'REPORTED_INFO'
  | 'DESCRIPTION'
  | 'LEGAL_ACCEPT';

interface ReportWizardDraft {
  tipoRelacao: ReportRelationType;
  denuncianteNome: string;
  denuncianteTelefone: string;
  denuncianteEmail: string;
  denunciadoNome: string;
  descricao: string;
}

type MascotMode = 'IDLE' | 'PROMPT' | 'CHAT';

export const MASCOT_ANIMATED_STYLES = [
  '/showcase/mascote-idle.gif',
  '/showcase/mascote-aceno.gif',
  '/showcase/mascote-piscadinha.gif',
  '/showcase/mascote-turbo.gif',
  '/showcase/mascote-pensando.gif',
] as const;

const MASCOT_THINKING_GIF = '/showcase/mascote-pensando.gif';
const MASCOT_WELCOME_GIF = '/showcase/mascote-aceno.gif';
const MASCOT_REPLY_GIF = '/showcase/mascote-piscadinha.gif';

const WHATSAPP_DOCK_CLEARANCE_Y = 78; // 20px bottom + 48px botão WhatsApp + 10px respiro
const MASCOT_WIDGET_SIZE = 128;

function getRestPositionAboveWhatsApp(width: number, height: number = width): { x: number; y: number } {
  if (typeof window === 'undefined') {
    return { x: 24, y: 360 };
  }
  const margin = window.innerWidth < 640 ? 14 : 20;
  return {
    x: Math.max(margin, window.innerWidth - width - margin),
    y: Math.max(88, window.innerHeight - height - WHATSAPP_DOCK_CLEARANCE_Y),
  };
}

function clampToViewport(x: number, y: number, elWidth: number, elHeight: number): { x: number; y: number } {
  if (typeof window === 'undefined') return { x, y };
  const pad = 8;
  const maxX = Math.max(pad, window.innerWidth - elWidth - pad);
  const maxY = Math.max(pad, window.innerHeight - elHeight - pad);
  return {
    x: Math.max(pad, Math.min(x, maxX)),
    y: Math.max(pad, Math.min(y, maxY)),
  };
}

export const SiteAssistantChatbot: React.FC<SiteAssistantChatbotProps> = ({
  onOpenFindInstructorMap,
  onOpenInstructorRegister,
  onOpenLogin,
  onScrollToPlans,
  onOpenReportModal,
  onOpenPolicyModal,
  externalOpenSignal = 0,
  externalReportSignal = 0,
}) => {
  const [mode, setMode] = useState<MascotMode>('IDLE');
  const [styleIndex, setStyleIndex] = useState(0);
  const [isThinking, setIsThinking] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [liveStatus, setLiveStatus] = useState('');
  const [reportStep, setReportStep] = useState<ReportWizardStep>('NONE');
  const [reportDraft, setReportDraft] = useState<ReportWizardDraft>({
    tipoRelacao: 'ALUNO_CONTRA_INSTRUTOR',
    denuncianteNome: '',
    denuncianteTelefone: '',
    denuncianteEmail: '',
    denunciadoNome: '',
    descricao: '',
  });
  const [messages, setMessages] = useState<ChatMessage[]>(() => [
    {
      id: 'welcome-1',
      sender: 'bot',
      text: CHATBOT_WELCOME_MESSAGE.text,
      suggestions: CHATBOT_WELCOME_MESSAGE.suggestions,
    },
  ]);

  // Posição arrastável do mascote solto (inicia posicionado acima do ícone do WhatsApp)
  const [mascotPos, setMascotPos] = useState<{ x: number; y: number }>(() =>
    getRestPositionAboveWhatsApp(MASCOT_WIDGET_SIZE)
  );
  const [isDraggingMascot, setIsDraggingMascot] = useState(false);

  // Posição arrastável da caixa de chat
  const [chatPos, setChatPos] = useState<{ x: number; y: number }>(() =>
    getRestPositionAboveWhatsApp(390, 540)
  );
  const [isDraggingChat, setIsDraggingChat] = useState(false);

  const mascotRef = useRef<HTMLDivElement | null>(null);
  const chatRef = useRef<HTMLDialogElement | null>(null);
  const messagesEndRef = useRef<HTMLDivElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const thinkTimerRef = useRef<number | null>(null);

  // Dados temporários de arraste via Pointer Events (threshold 4px para diferenciar clique de drag)
  const mascotDragState = useRef<{
    active: boolean;
    moved: boolean;
    startX: number;
    startY: number;
    offsetX: number;
    offsetY: number;
  }>({ active: false, moved: false, startX: 0, startY: 0, offsetX: 0, offsetY: 0 });

  const chatDragState = useRef<{
    active: boolean;
    offsetX: number;
    offsetY: number;
  }>({ active: false, offsetX: 0, offsetY: 0 });

  const closeToTopCar = useCallback(() => {
    if (thinkTimerRef.current) {
      window.clearTimeout(thinkTimerRef.current);
      thinkTimerRef.current = null;
    }
    setIsThinking(false);
    setMode('IDLE');
    // Ao fechar, o mascote volta para sua posição acima do WhatsApp como um carro animado piscando e mudando movimentos
    setMascotPos(getRestPositionAboveWhatsApp(MASCOT_WIDGET_SIZE));
  }, []);

  useEscapeKey(closeToTopCar, mode !== 'IDLE');

  // Limpa timer pendente ao desmontar
  useEffect(() => {
    return () => {
      if (thinkTimerRef.current) window.clearTimeout(thinkTimerRef.current);
    };
  }, []);

  // Alterna automaticamente entre os 5 estilos animados (.gif) enquanto o carro descansa no topo
  useEffect(() => {
    if (mode !== 'IDLE') return;
    const interval = window.setInterval(() => {
      setStyleIndex((prev) => (prev + 1) % MASCOT_ANIMATED_STYLES.length);
    }, 5200);
    return () => window.clearInterval(interval);
  }, [mode]);

  // Re-clampa posições quando a janela é redimensionada (Modern Web Guidance: drag)
  useEffect(() => {
    const handleResize = () => {
      setMascotPos((prev) => {
        const w = mascotRef.current?.offsetWidth || MASCOT_WIDGET_SIZE;
        const h = mascotRef.current?.offsetHeight || MASCOT_WIDGET_SIZE;
        return clampToViewport(prev.x, prev.y, w, h);
      });
      setChatPos((prev) => {
        const w = chatRef.current?.offsetWidth || 380;
        const h = chatRef.current?.offsetHeight || 520;
        return clampToViewport(prev.x, prev.y, w, h);
      });
    };
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const startBotReportWizard = useCallback(() => {
    setReportStep('RELATION');
    setReportDraft({
      tipoRelacao: 'ALUNO_CONTRA_INSTRUTOR',
      denuncianteNome: '',
      denuncianteTelefone: '',
      denuncianteEmail: '',
      denunciadoNome: '',
      descricao: '',
    });
    setMessages((prev) => [
      ...prev,
      {
        id: `bot-rep-start-${Date.now()}`,
        sender: 'bot',
        text: 'Vou registrar sua denúncia para o Departamento Jurídico. Fique tranquilo(a): seus dados serão preservados em sigilo (LGPD) e não serão divulgados.\n\n1/6 · Quem está fazendo a denúncia?',
        suggestions: ['Sou Aluno denunciando Instrutor', 'Sou Instrutor denunciando Aluno', 'Cancelar denúncia'],
      },
    ]);
  }, []);

  // Abertura via botão externo da página (ex: FAQ "Perguntar ao Turbo AD")
  useEffect(() => {
    if (externalOpenSignal > 0) {
      const targetW = Math.min(window.innerWidth - 24, 392);
      const targetH = Math.min(window.innerHeight * 0.78, 540);
      setChatPos(
        clampToViewport(
          window.innerWidth - targetW - 20,
          window.innerHeight - targetH - WHATSAPP_DOCK_CLEARANCE_Y,
          targetW,
          targetH
        )
      );
      setMode('CHAT');
    }
  }, [externalOpenSignal]);

  // Abertura direta para coleta de denúncia pelo mascote
  useEffect(() => {
    if (externalReportSignal > 0) {
      const targetW = Math.min(window.innerWidth - 24, 392);
      const targetH = Math.min(window.innerHeight * 0.78, 540);
      setChatPos(
        clampToViewport(
          window.innerWidth - targetW - 20,
          window.innerHeight - targetH - WHATSAPP_DOCK_CLEARANCE_Y,
          targetW,
          targetH
        )
      );
      setMode('CHAT');
      startBotReportWizard();
    }
  }, [externalReportSignal, startBotReportWizard]);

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

  const announcePosition = (label: string) => {
    setLiveStatus(label);
    window.setTimeout(() => setLiveStatus(''), 900);
  };

  // --- Pointer Events do Mascote Solto (arrastar ou clicar para abrir balão) ---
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
    const w = mascotRef.current?.offsetWidth || MASCOT_WIDGET_SIZE;
    const h = mascotRef.current?.offsetHeight || MASCOT_WIDGET_SIZE;
    const next = clampToViewport(
      e.clientX - mascotDragState.current.offsetX,
      e.clientY - mascotDragState.current.offsetY,
      w,
      h
    );
    setMascotPos(next);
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
      // Clique limpo no mascote → abre (ou fecha) o balão "Deseja saber de algo ou tirar alguma dúvida?"
      setMode((prev) => (prev === 'PROMPT' ? 'IDLE' : 'PROMPT'));
    }
  };

  const handleMascotKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = 20;
    const w = mascotRef.current?.offsetWidth || MASCOT_WIDGET_SIZE;
    const h = mascotRef.current?.offsetHeight || MASCOT_WIDGET_SIZE;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x - step, p.y, w, h));
      announcePosition('Mascote movido para a esquerda');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x + step, p.y, w, h));
      announcePosition('Mascote movido para a direita');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x, p.y - step, w, h));
      announcePosition('Mascote movido para cima');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setMascotPos((p) => clampToViewport(p.x, p.y + step, w, h));
      announcePosition('Mascote movido para baixo');
    }
  };

  // --- Pointer Events da Caixa de Chat Arrastável (handle dedicado + header) ---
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
    const w = chatRef.current?.offsetWidth || 380;
    const h = chatRef.current?.offsetHeight || 520;
    const next = clampToViewport(
      e.clientX - chatDragState.current.offsetX,
      e.clientY - chatDragState.current.offsetY,
      w,
      h
    );
    setChatPos(next);
  };

  const handleChatDragEnd = (e: React.PointerEvent<HTMLElement>) => {
    if (!chatDragState.current.active) return;
    chatDragState.current.active = false;
    setIsDraggingChat(false);
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
  };

  const handleChatHandleKeyDown = (e: React.KeyboardEvent<HTMLButtonElement>) => {
    const step = 24;
    const w = chatRef.current?.offsetWidth || 380;
    const h = chatRef.current?.offsetHeight || 520;
    if (e.key === 'ArrowLeft') {
      e.preventDefault();
      setChatPos((p) => clampToViewport(p.x - step, p.y, w, h));
      announcePosition('Caixa do assistente movida para a esquerda');
    } else if (e.key === 'ArrowRight') {
      e.preventDefault();
      setChatPos((p) => clampToViewport(p.x + step, p.y, w, h));
      announcePosition('Caixa do assistente movida para a direita');
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      setChatPos((p) => clampToViewport(p.x, p.y - step, w, h));
      announcePosition('Caixa do assistente movida para cima');
    } else if (e.key === 'ArrowDown') {
      e.preventDefault();
      setChatPos((p) => clampToViewport(p.x, p.y + step, w, h));
      announcePosition('Caixa do assistente movida para baixo');
    }
  };

  const openChatFromPrompt = () => {
    const targetW = Math.min(window.innerWidth - 24, 392);
    const targetH = Math.min(window.innerHeight * 0.78, 560);
    const startX = Math.min(mascotPos.x, window.innerWidth - targetW - 16);
    const startY = Math.min(mascotPos.y, window.innerHeight - targetH - 16);
    setChatPos(clampToViewport(startX, startY, targetW, targetH));
    setMode('CHAT');
  };

  const handleSendQuestion = (rawQuestion: string) => {
    const trimmed = rawQuestion.trim();
    if (!trimmed || isThinking) return;

    const userMsg: ChatMessage = {
      id: `user-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      sender: 'user',
      text: trimmed,
    };

    setMessages((prev) => [...prev, userMsg]);
    setInputValue('');
    setIsThinking(true);

    // Exibe o balão "pensando..." saindo do mascote antes de entregar a resposta objetiva
    if (thinkTimerRef.current) window.clearTimeout(thinkTimerRef.current);
    thinkTimerRef.current = window.setTimeout(async () => {
      const normalized = trimmed.toLowerCase();

      // Fluxo guiado de coleta de denúncia pelo mascote
      if (reportStep !== 'NONE') {
        if (normalized.includes('cancelar')) {
          setReportStep('NONE');
          setMessages((prev) => [
            ...prev,
            {
              id: `bot-${Date.now()}`,
              sender: 'bot',
              text: 'Coleta de denúncia cancelada. Se precisar de outra ajuda, estou por aqui!',
              suggestions: CHATBOT_WELCOME_MESSAGE.suggestions,
            },
          ]);
          setIsThinking(false);
          thinkTimerRef.current = null;
          return;
        }

        if (reportStep === 'RELATION') {
          const isInstrutor = normalized.includes('instrutor denunciando');
          const rel: ReportRelationType = isInstrutor ? 'INSTRUTOR_CONTRA_ALUNO' : 'ALUNO_CONTRA_INSTRUTOR';
          setReportDraft((d) => ({ ...d, tipoRelacao: rel }));
          setReportStep('REPORTER_NAME');
          setMessages((prev) => [
            ...prev,
            {
              id: `bot-${Date.now()}`,
              sender: 'bot',
              text: '2/6 · Informe o seu nome completo:',
            },
          ]);
        } else if (reportStep === 'REPORTER_NAME') {
          if (trimmed.length < 3) {
            setMessages((prev) => [
              ...prev,
              { id: `bot-${Date.now()}`, sender: 'bot', text: 'Por favor, digite seu nome completo (mínimo 3 letras):' },
            ]);
          } else {
            setReportDraft((d) => ({ ...d, denuncianteNome: trimmed }));
            setReportStep('REPORTER_PHONE');
            setMessages((prev) => [
              ...prev,
              {
                id: `bot-${Date.now()}`,
                sender: 'bot',
                text: '3/6 · Informe o seu telefone/WhatsApp com DDD (uso sigiloso para eventual intervenção jurídica):',
              },
            ]);
          }
        } else if (reportStep === 'REPORTER_PHONE') {
          if (trimmed.replace(/\D/g, '').length < 8) {
            setMessages((prev) => [
              ...prev,
              { id: `bot-${Date.now()}`, sender: 'bot', text: 'Digite um telefone/WhatsApp válido com DDD (ex: 31 99999-9999):' },
            ]);
          } else {
            setReportDraft((d) => ({ ...d, denuncianteTelefone: trimmed }));
            setReportStep('REPORTER_EMAIL');
            setMessages((prev) => [
              ...prev,
              {
                id: `bot-${Date.now()}`,
                sender: 'bot',
                text: '4/6 · Informe o seu e-mail (preservado em sigilo e não será divulgado, usado apenas pelo Departamento Jurídico se precisar intervir):',
              },
            ]);
          }
        } else if (reportStep === 'REPORTER_EMAIL') {
          if (!isValidEmailBasic(trimmed)) {
            setMessages((prev) => [
              ...prev,
              { id: `bot-${Date.now()}`, sender: 'bot', text: 'Informe um e-mail válido (ex: nome@email.com):' },
            ]);
          } else {
            setReportDraft((d) => ({ ...d, denuncianteEmail: trimmed }));
            setReportStep('REPORTED_INFO');
            const alvo = reportDraft.tipoRelacao === 'ALUNO_CONTRA_INSTRUTOR' ? 'instrutor' : 'aluno';
            setMessages((prev) => [
              ...prev,
              {
                id: `bot-${Date.now()}`,
                sender: 'bot',
                text: `5/6 · Para a plataforma localizar a pessoa denunciada, informe o nome completo do ${alvo} (e telefone, e-mail ou cidade, se souber):`,
              },
            ]);
          }
        } else if (reportStep === 'REPORTED_INFO') {
          if (trimmed.length < 2) {
            setMessages((prev) => [
              ...prev,
              { id: `bot-${Date.now()}`, sender: 'bot', text: 'Por favor, informe o nome completo (e telefone/cidade, se souber) da pessoa denunciada:' },
            ]);
          } else {
            setReportDraft((d) => ({ ...d, denunciadoNome: trimmed }));
            setReportStep('DESCRIPTION');
            setMessages((prev) => [
              ...prev,
              {
                id: `bot-${Date.now()}`,
                sender: 'bot',
                text: '6/6 · Descreva o que aconteceu (com detalhes e data aproximada):',
              },
            ]);
          }
        } else if (reportStep === 'DESCRIPTION') {
          if (trimmed.length < 15) {
            setMessages((prev) => [
              ...prev,
              { id: `bot-${Date.now()}`, sender: 'bot', text: 'Conte um pouco mais de detalhes (pelo menos 15 caracteres) para o Jurídico avaliar:' },
            ]);
          } else {
            setReportDraft((d) => ({ ...d, descricao: trimmed }));
            setReportStep('LEGAL_ACCEPT');
            setMessages((prev) => [
              ...prev,
              {
                id: `bot-${Date.now()}`,
                sender: 'bot',
                text: 'Confirmação final: seus dados serão preservados em sigilo e não serão divulgados. Você declara ciência de que a Gestão AD é apenas uma ferramenta de gestão isenta de responsabilidade na relação Aluno × Instrutor, e que a denúncia será avaliada pelo Departamento Jurídico?',
                suggestions: ['Sim, confirmo e protocolar', 'Cancelar denúncia'],
              },
            ]);
          }
        } else if (reportStep === 'LEGAL_ACCEPT') {
          if (normalized.includes('sim') || normalized.includes('confirm')) {
            try {
              const { report } = await submitPlatformReport({
                tipoRelacao: reportDraft.tipoRelacao,
                categoria: 'CONDUTA_INADEQUADA',
                denuncianteNome: reportDraft.denuncianteNome,
                denuncianteTelefone: reportDraft.denuncianteTelefone,
                denuncianteEmail: reportDraft.denuncianteEmail,
                denunciadoNome: reportDraft.denunciadoNome,
                descricao: reportDraft.descricao,
                aceitouIsencaoLegal: true,
                origem: 'MASCOTE_TURBO_AD',
              });
              setReportStep('NONE');
              setMessages((prev) => [
                ...prev,
                {
                  id: `bot-${Date.now()}`,
                  sender: 'bot',
                  text: `Denúncia protocolada com sucesso!\nProtocolo: ${report.protocolo}\n\nSeus dados estão preservados em sigilo (LGPD) e o registro já foi encaminhado ao Departamento Jurídico da plataforma.`,
                  actions: [{ label: 'Ler Política & LGPD', type: 'OPEN_POLICY' }],
                },
              ]);
            } catch (err) {
              setMessages((prev) => [
                ...prev,
                {
                  id: `bot-${Date.now()}`,
                  sender: 'bot',
                  text: err instanceof Error ? err.message : 'Não foi possível protocolar agora. Tente abrir a Guia de Denúncia.',
                  actions: [{ label: 'Abrir Guia de Denúncia', type: 'OPEN_REPORT' }],
                },
              ]);
              setReportStep('NONE');
            }
          } else {
            setMessages((prev) => [
              ...prev,
              {
                id: `bot-${Date.now()}`,
                sender: 'bot',
                text: 'Sem a confirmação da ciência legal não podemos protocolar. Clique em "Sim, confirmo e protocolar" ou "Cancelar denúncia".',
                suggestions: ['Sim, confirmo e protocolar', 'Cancelar denúncia'],
              },
            ]);
          }
        }

        setIsThinking(false);
        thinkTimerRef.current = null;
        return;
      }

      const reply = getSiteChatbotReply(trimmed);
      const botMsg: ChatMessage = {
        id: `bot-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        sender: 'bot',
        text: reply.text,
        actions: reply.actions,
        suggestions: reply.suggestions,
        blockedManualDisclosure: reply.blockedManualDisclosure,
      };
      setMessages((prev) => [...prev, botMsg]);
      setIsThinking(false);
      thinkTimerRef.current = null;
    }, 650);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleSendQuestion(inputValue);
  };

  const handleResetChat = () => {
    if (thinkTimerRef.current) {
      window.clearTimeout(thinkTimerRef.current);
      thinkTimerRef.current = null;
    }
    setIsThinking(false);
    setReportStep('NONE');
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
        closeToTopCar();
        onScrollToPlans();
        break;
      case 'OPEN_MAP':
        closeToTopCar();
        onOpenFindInstructorMap();
        break;
      case 'OPEN_INSTRUCTOR_REGISTER':
        closeToTopCar();
        onOpenInstructorRegister();
        break;
      case 'OPEN_LOGIN':
        closeToTopCar();
        onOpenLogin();
        break;
      case 'OPEN_WHATSAPP':
        window.open(CHATBOT_WHATSAPP_URL, '_blank', 'noopener,noreferrer');
        break;
      case 'OPEN_REPORT':
        closeToTopCar();
        onOpenReportModal?.();
        break;
      case 'OPEN_POLICY':
        closeToTopCar();
        onOpenPolicyModal?.();
        break;
      case 'START_BOT_REPORT':
        startBotReportWizard();
        break;
    }
  };

  const activeIdleGif = MASCOT_ANIMATED_STYLES[styleIndex];
  const currentMascotGif =
    mode === 'PROMPT'
      ? MASCOT_WELCOME_GIF
      : mode === 'CHAT'
        ? isThinking
          ? MASCOT_THINKING_GIF
          : MASCOT_REPLY_GIF
        : activeIdleGif;

  // Decide lado do balão de convite para não sair da tela
  const promptOpensLeft =
    typeof window !== 'undefined' ? mascotPos.x > window.innerWidth * 0.45 : true;

  return (
    <>
      {/* Live region acessível para movimentos por teclado (Modern Web Guidance: drag) */}
      <div className="sr-only" aria-live="polite">
        {liveStatus}
      </div>

      {/* MODO LIVRE ('IDLE') e BALÃO DE CONVITE ('PROMPT'): somente o mascote 3D transparente no topo (arrastável) */}
      {mode !== 'CHAT' && (
        <div
          ref={mascotRef}
          style={{ left: `${mascotPos.x}px`, top: `${mascotPos.y}px` }}
          className="fixed z-40 select-none"
        >
          {/* Balão de fala saindo do mascote ao clicar nele */}
          {mode === 'PROMPT' && (
            <div
              role="dialog"
              aria-label="Convite do assistente Turbo AD"
              className={`absolute top-2 ${
                promptOpensLeft ? 'right-[calc(100%+10px)]' : 'left-[calc(100%+10px)]'
              } w-64 sm:w-72 rounded-2xl bg-white text-slate-900 border border-slate-200 shadow-2xl shadow-slate-950/25 p-3.5 z-50`}
            >
              {/* Pontinha do balão apontando para o carro */}
              <span
                aria-hidden="true"
                className={`absolute top-8 w-3.5 h-3.5 bg-white border-slate-200 rotate-45 ${
                  promptOpensLeft
                    ? '-right-2 border-t border-r'
                    : '-left-2 border-b border-l'
                }`}
              />
              <div className="relative flex items-start justify-between gap-2">
                <p className="text-xs sm:text-sm font-bold text-slate-900 leading-snug">
                  Olá! Deseja saber de algo ou tirar alguma dúvida?
                </p>
                <button
                  type="button"
                  onClick={closeToTopCar}
                  aria-label="Fechar balão do mascote"
                  className="p-1 rounded-lg text-slate-400 hover:text-slate-700 hover:bg-slate-100 shrink-0 cursor-pointer"
                >
                  <X className="w-3.5 h-3.5" aria-hidden="true" />
                </button>
              </div>
              <div className="mt-3 flex items-center gap-2">
                <button
                  type="button"
                  onClick={openChatFromPrompt}
                  className="flex-1 px-3 py-2 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-extrabold transition-colors cursor-pointer"
                >
                  Tirar dúvida
                </button>
                <button
                  type="button"
                  onClick={closeToTopCar}
                  className="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors cursor-pointer"
                >
                  Agora não
                </button>
              </div>
            </div>
          )}

          {/* Somente a imagem transparente animada do mascote 3D (.gif), sem caixa nem texto */}
          <button
            type="button"
            onPointerDown={handleMascotPointerDown}
            onPointerMove={handleMascotPointerMove}
            onPointerUp={handleMascotPointerUp}
            onPointerCancel={handleMascotPointerUp}
            onKeyDown={handleMascotKeyDown}
            aria-expanded={mode === 'PROMPT'}
            aria-label="Assistente Turbo AD. Clique para conversar ou arraste (ou use as setas) para mover pela tela."
            title="Clique para conversar ou arraste pela tela"
            className={`mwg-drag-handle ${isDraggingMascot ? 'is-dragging scale-105' : 'hover:scale-105'} relative block bg-transparent border-0 p-0 focus-visible:outline-2 focus-visible:outline-sky-400 rounded-full transition-transform`}
          >
            <img
              src={currentMascotGif}
              alt="Mascote 3D animado Turbo AD do Gestão AD"
              width={280}
              height={280}
              draggable={false}
              className="w-28 h-28 sm:w-32 sm:h-32 object-contain pointer-events-none drop-shadow-[0_10px_18px_rgba(15,23,42,0.45)]"
            />
          </button>
        </div>
      )}

      {/* MODO CHAT ('CHAT'): caixa de conversa arrastável pela tela com mascote maior e balão "pensando..." */}
      <dialog
        ref={chatRef}
        open={mode === 'CHAT'}
        aria-labelledby="turbo-ad-chat-title"
        style={mode === 'CHAT' ? { left: `${chatPos.x}px`, top: `${chatPos.y}px` } : undefined}
        className="mwg-chat-dialog fixed z-50 w-[min(calc(100vw-1.5rem),24.5rem)] max-h-[min(82dvh,580px)] rounded-3xl overflow-hidden shadow-2xl shadow-slate-950/35 border border-slate-200 bg-white text-slate-900"
      >
        {/* Cabeçalho arrastável + mascote 3D animado maior */}
        <div
          onPointerDown={handleChatDragStart}
          onPointerMove={handleChatDragMove}
          onPointerUp={handleChatDragEnd}
          onPointerCancel={handleChatDragEnd}
          className={`mwg-drag-handle ${isDraggingChat ? 'is-dragging' : ''} shrink-0 bg-gradient-to-r from-slate-950 via-slate-900 to-blue-950 text-white px-4 py-3 flex items-center justify-between gap-2.5 border-b border-white/10`}
        >
          <div className="flex items-center gap-2.5 min-w-0">
            <img
              src={currentMascotGif}
              alt="Mascote 3D animado Turbo AD"
              width={280}
              height={280}
              draggable={false}
              className="w-16 h-16 sm:w-20 sm:h-20 -my-2 object-contain shrink-0 pointer-events-none drop-shadow-[0_6px_12px_rgba(0,0,0,0.45)]"
            />
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <h2 id="turbo-ad-chat-title" className="text-sm font-extrabold truncate">
                  Turbo AD
                </h2>
                <button
                  type="button"
                  data-drag-handle="true"
                  onKeyDown={handleChatHandleKeyDown}
                  aria-label="Mover caixa do assistente. Arraste ou use as setas do teclado."
                  title="Arraste para mover a caixa pela tela"
                  className="p-1 rounded-lg text-sky-300/80 hover:text-white hover:bg-white/10"
                >
                  <GripHorizontal className="w-4 h-4" aria-hidden="true" />
                </button>
              </div>
              <p className="text-[11px] text-sky-200/90 truncate">
                {isThinking ? 'Pensando na melhor resposta...' : 'Arraste pela barra para mover'}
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
              onClick={closeToTopCar}
              title="Fechar e voltar mascote para o topo (Esc)"
              aria-label="Fechar assistente Turbo AD"
              className="p-2 rounded-xl text-slate-300 hover:text-white hover:bg-white/10 transition-colors cursor-pointer"
            >
              <X className="w-4 h-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Faixa discreta de segurança */}
        <div className="shrink-0 px-4 py-1.5 bg-slate-100 border-b border-slate-200 flex items-center gap-1.5 text-[11px] text-slate-600">
          <ShieldCheck className="w-3.5 h-3.5 text-blue-600 shrink-0" aria-hidden="true" />
          <span className="truncate">
            Tira-dúvidas do site · Manuais completos exclusivos para assinantes
          </span>
        </div>

        {/* Histórico enxuto de mensagens */}
        <div
          className="mwg-chat-scroll flex-1 min-h-0 overflow-y-auto px-3.5 py-3.5 space-y-3 bg-slate-50/70"
          aria-live="polite"
        >
          {messages.map((msg, idx) => {
            const isBot = msg.sender === 'bot';
            const isLatestBot = isBot && idx === messages.length - 1 && !isThinking;
            return (
              <div key={msg.id} className={`flex flex-col ${isBot ? 'items-start' : 'items-end'}`}>
                <div
                  className={`max-w-[88%] rounded-2xl px-3.5 py-2.5 text-xs sm:text-[13px] leading-relaxed whitespace-pre-line shadow-xs ${
                    isBot
                      ? msg.blockedManualDisclosure
                        ? 'bg-amber-50 text-amber-950 border border-amber-300 rounded-tl-sm'
                        : 'bg-white text-slate-800 border border-slate-200 rounded-tl-sm'
                      : 'bg-blue-600 text-white rounded-tr-sm'
                  }`}
                >
                  {msg.text}
                </div>

                {/* Ações objetivas (até 2 quando for denúncia: chat guiado ou formulário) */}
                {isBot && msg.actions && msg.actions.length > 0 && (
                  <div className="mt-1.5 flex flex-wrap gap-1.5">
                    {msg.actions.slice(0, 2).map((action) => {
                      const isWa = action.type === 'OPEN_WHATSAPP';
                      const isReport = action.type === 'OPEN_REPORT' || action.type === 'START_BOT_REPORT';
                      return (
                        <button
                          key={`${msg.id}-${action.label}`}
                          type="button"
                          onClick={() => handleActionClick(action)}
                          className={`inline-flex items-center gap-1 px-3 py-1.5 rounded-xl text-[11px] font-bold transition-colors cursor-pointer ${
                            isWa
                              ? 'bg-emerald-600 hover:bg-emerald-700 text-white'
                              : isReport
                                ? 'bg-amber-600 hover:bg-amber-700 text-white'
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

                {/* Sugestões rápidas apenas na última mensagem do bot para não poluir */}
                {isLatestBot && msg.suggestions && msg.suggestions.length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5 max-w-[95%]">
                    {msg.suggestions.slice(0, 3).map((suggestion) => (
                      <button
                        key={`${msg.id}-sug-${suggestion}`}
                        type="button"
                        onClick={() => handleSendQuestion(suggestion)}
                        className="px-2.5 py-1 rounded-full bg-white hover:bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold transition-colors cursor-pointer text-left"
                      >
                        {suggestion}
                      </button>
                    ))}
                  </div>
                )}
              </div>
            );
          })}

          {/* Balão estilo "pensando..." saindo do mascote enquanto processa a dúvida */}
          {isThinking && (
            <div className="flex items-end gap-2">
              <img
                src={MASCOT_THINKING_GIF}
                alt="Turbo AD pensando"
                width={280}
                height={280}
                className="w-11 h-11 object-contain shrink-0"
              />
              <div className="relative flex items-center gap-2 px-3.5 py-2.5 rounded-2xl bg-sky-50 border border-sky-200 text-sky-900 shadow-xs">
                {/* Bolinhas de pensamento saindo do mascote */}
                <span
                  aria-hidden="true"
                  className="absolute -left-2 bottom-2.5 w-2 h-2 rounded-full bg-sky-200"
                />
                <span
                  aria-hidden="true"
                  className="absolute -left-3.5 bottom-1.5 w-1.5 h-1.5 rounded-full bg-sky-200"
                />
                <span className="text-xs font-bold">Pensando</span>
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
            placeholder="Escreva sua dúvida..."
            aria-label="Digite sua dúvida para o assistente Turbo AD"
            maxLength={240}
            className="flex-1 min-w-0 px-3.5 py-2.5 rounded-xl border border-slate-300 bg-slate-50 text-xs sm:text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:bg-white"
          />
          <button
            type="submit"
            disabled={!inputValue.trim() || isThinking}
            aria-label="Enviar pergunta"
            className="inline-flex items-center justify-center w-10 h-10 rounded-xl bg-blue-600 hover:bg-blue-700 disabled:bg-slate-300 text-white transition-colors shrink-0 cursor-pointer disabled:cursor-not-allowed"
          >
            <Send className="w-4 h-4" aria-hidden="true" />
          </button>
        </form>
      </dialog>

      {/* Botão flutuante do Atendimento WhatsApp (+55 31 99396-3275) separado no canto inferior direito */}
      <a
        href={CHATBOT_WHATSAPP_URL}
        target="_blank"
        rel="noopener noreferrer"
        aria-label="Falar com o atendimento do Gestão AD no WhatsApp"
        className="fixed bottom-5 right-5 z-40 inline-flex items-center gap-2 px-4 py-3 rounded-full bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-extrabold text-xs sm:text-sm shadow-xl shadow-emerald-950/35 border border-emerald-300/60 min-h-12"
      >
        <MessageCircle className="w-5 h-5 shrink-0" aria-hidden="true" />
        <span className="hidden sm:inline">Atendimento WhatsApp</span>
      </a>
    </>
  );
};
