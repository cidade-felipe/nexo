import { useEffect, useRef } from "react";

import type { ChatMessage } from "../../types/chat";
import type { TTSStatus } from "../../types/tts";
import { RobotAvatar, type RobotMode } from "../voice/RobotAvatar";
import { SpeakingIndicator } from "../voice/SpeakingIndicator";
import { VoiceToggle } from "../voice/VoiceToggle";
import { MessageBubble } from "./MessageBubble";
import { MessageInput } from "./MessageInput";
import { MarkdownText } from "./MarkdownText";
import type { VoiceLanguage } from "../../hooks/useVoiceLive";
import type { LiveConversation, LiveImageStatus, LiveTranscriptMessage } from "../../hooks/useVoiceLive";

interface ChatWindowProps {
  messages: ChatMessage[];
  isResponding: boolean;
  onSend: (message: string, imageData?: string) => Promise<void>;
  onStopResponse: () => void;
  voiceAvailable: boolean;
  voiceEnabled: boolean;
  voiceStatus: TTSStatus;
  voiceError: string | null;
  onVoiceToggle: () => void;
  onStopVoice: () => void;
  liveAvailable: boolean;
  liveActive: boolean;
  liveConnecting: boolean;
  liveSpeaking: boolean;
  liveImageStatus: LiveImageStatus;
  onLiveToggle: () => void;
  liveMessages: LiveTranscriptMessage[];
  liveSessions: LiveConversation[];
  selectedLiveSessionId: string | null;
  onSelectLiveConversation: (id: string) => void;
  onNewLiveConversation: () => void;
  language: VoiceLanguage;
  onLanguageChange: (language: VoiceLanguage) => void;
  onImageSelected?: (imageData: string) => void;
}

export function ChatWindow(props: ChatWindowProps) {
  const historyRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (historyRef.current) historyRef.current.scrollTop = historyRef.current.scrollHeight;
  }, [props.messages, props.liveMessages]);

  const latestAssistant = [...props.messages].reverse().find((message) => message.role === "assistant");
  const latestUser = [...props.messages].reverse().find((message) => message.role === "user");
  const mode: RobotMode = latestAssistant?.status === "error" || props.voiceStatus === "error"
    ? "error"
    : props.voiceStatus === "speaking" || props.liveSpeaking
      ? "speaking"
      : props.isResponding || props.voiceStatus === "generating"
        ? "thinking"
        : "idle";
  const responseText = latestAssistant?.content
    || (props.isResponding ? "Analisando sua solicitação…" : "Sistemas online. Como posso ajudar?");
  const statusLabel = mode === "speaking"
    ? "TRANSMITINDO"
    : mode === "thinking"
      ? "PROCESSANDO"
      : mode === "error"
        ? "ATENÇÃO NECESSÁRIA"
        : "SISTEMAS ONLINE";

  return (
    <main className={`nexo-shell nexo-mode-${mode}`}>
      <div className="ambient-grid" aria-hidden="true" />
      <header className="nexo-header">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">N</span>
          <div>
            <span className="eyebrow">ASSISTENTE COGNITIVO</span>
            <h1>NEXO <small>OS 01</small></h1>
          </div>
        </div>
        <div className="header-controls">
          <span className="system-status"><i />{statusLabel}</span>
          <VoiceToggle available={props.voiceAvailable} enabled={props.voiceEnabled} onToggle={props.onVoiceToggle} />
          <button type="button" className={`voice-toggle ${props.liveActive ? "is-active" : ""}`} disabled={!props.liveAvailable || props.liveConnecting} onClick={props.onLiveToggle} aria-pressed={props.liveActive}>
            <span aria-hidden="true">{props.liveConnecting ? "⋯" : props.liveActive ? "◉" : "◌"}</span><span className="voice-label">{props.liveConnecting ? "Conectando…" : props.liveActive ? "Ao vivo" : "Conversa ao vivo"}</span>
          </button>
          <label className="language-picker">
            <span className="sr-only">Idioma da conversa ao vivo</span>
            <select value={props.language} disabled={props.liveActive || props.liveConnecting} onChange={(event) => props.onLanguageChange(event.target.value as VoiceLanguage)}>
              <option value="pt-BR">PT-BR</option>
              <option value="en-US">EN-US</option>
              <option value="es-ES">ES-ES</option>
            </select>
          </label>
        </div>
      </header>

      <section className="robot-stage" aria-live="polite" aria-busy={props.isResponding}>
        <div className="stage-data stage-data-left" aria-hidden="true">
          <span>NÚCLEO</span><strong>NEXO</strong><i />
          <span>SESSÃO</span><strong>LOCAL</strong><i />
        </div>
        <RobotAvatar mode={mode} />
        <div className="stage-data stage-data-right" aria-hidden="true">
          <span>VOZ</span><strong>{!props.voiceAvailable ? "INDISP." : props.voiceEnabled ? "ATIVA" : "STANDBY"}</strong><i />
          <span>RESPOSTA</span><strong>{props.isResponding ? "ATIVA" : "PRONTA"}</strong><i />
        </div>
        <div className={`nexo-caption ${latestAssistant?.status === "error" ? "caption-error" : ""}`}>
          {latestUser && <span className="last-command">VOCÊ &nbsp;·&nbsp; {latestUser.content}</span>}
          <div className="caption-speaker"><i /> NEXO</div>
          <MarkdownText text={responseText} />
          {latestAssistant?.status === "streaming" && <span className="stream-cursor" aria-label="Resposta em andamento" />}
        </div>
        <SpeakingIndicator status={props.voiceStatus} error={props.voiceError} onStop={props.onStopVoice} />
      </section>

      {props.isResponding && (
        <button type="button" className="stop-response" onClick={props.onStopResponse}>
          <span aria-hidden="true">■</span> Interromper processamento
        </button>
      )}

      <div className="interaction-dock">
        {props.messages.length === 0 && (
          <div className="suggestion-row" aria-label="Sugestões de conversa">
            <button type="button" onClick={() => void props.onSend("Organize as prioridades do meu dia.")}>Organizar meu dia</button>
            <button type="button" onClick={() => void props.onSend("Explique um assunto complexo de forma simples.")}>Explicar um tema</button>
            <button type="button" onClick={() => void props.onSend("Ajude-me a tomar uma decisão.")}>Analisar uma decisão</button>
          </div>
        )}
        {props.liveImageStatus !== "idle" && (
          <div className={`image-analysis-progress is-${props.liveImageStatus}`} role={props.liveImageStatus === "sending" ? "progressbar" : "status"} aria-label={props.liveImageStatus === "queued" ? "Imagem aguardando conversa ao vivo" : props.liveImageStatus === "sending" ? "Enviando imagem ao NEXO" : "Imagem enviada para a conversa ao vivo"} aria-busy={props.liveImageStatus === "sending"}>
            <span className="image-progress-label">
              {props.liveImageStatus === "queued" ? "Imagem aguardando conexão ao vivo" : props.liveImageStatus === "sending" ? "Enviando imagem para o NEXO…" : "Imagem enviada. Pergunte sobre ela na conversa ao vivo."}
            </span>
            {props.liveImageStatus === "sending" && <span className="image-progress-track" aria-hidden="true"><i /></span>}
          </div>
        )}
        <MessageInput onSend={props.onSend} onImageSelected={props.onImageSelected} />
      </div>

      <details className="history-panel">
        <summary>
          <span>Conversas e memória</span>
          <b>{props.messages.length + props.liveMessages.length}</b>
        </summary>
        <div className="live-history-controls">
          <button type="button" onClick={props.onNewLiveConversation}>Nova conversa ao vivo</button>
          {props.liveSessions.length > 0 && (
            <select aria-label="Abrir conversa ao vivo salva" disabled={props.liveActive || props.liveConnecting} value={props.selectedLiveSessionId ?? ""} onChange={(event) => props.onSelectLiveConversation(event.target.value)}>
              <option value="" disabled>Conversas ao vivo salvas</option>
              {props.liveSessions.map((session) => <option key={session.id} value={session.id}>{session.title} · {new Date(session.started_at).toLocaleString()}</option>)}
            </select>
          )}
        </div>
        <div className="history-list" ref={historyRef}>
          {props.messages.length === 0 && props.liveMessages.length === 0
            ? <p className="history-empty">Nenhuma interação registrada.</p>
            : <>
                {props.messages.map((message) => <MessageBubble key={message.id} message={message} />)}
                {props.liveMessages.map((message) => <MessageBubble key={`live-${message.id}`} message={{ id: `live-${message.id}`, role: message.role, content: message.content, status: "complete" }} />)}
              </>}
        </div>
      </details>
    </main>
  );
}
