import { useEffect, useRef } from "react";

import type { ChatMessage } from "../../types/chat";
import type { TTSStatus } from "../../types/tts";
import { RobotAvatar, type RobotMode } from "../voice/RobotAvatar";
import { SpeakingIndicator } from "../voice/SpeakingIndicator";
import { VoiceToggle } from "../voice/VoiceToggle";
import { MessageBubble } from "./MessageBubble";
import { MessageInput } from "./MessageInput";
import { MarkdownText } from "./MarkdownText";
import { MemoryPanel } from "./MemoryPanel";
import { LanguagePicker } from "../LanguagePicker";
import type { VoiceLanguage } from "../../hooks/useVoiceLive";
import type { LiveConversation, LiveImageStatus, LiveTranscriptMessage } from "../../hooks/useVoiceLive";
import { getCopy, getImageCopy, getVideoCopy } from "../../i18n";

interface ChatWindowProps {
  messages: ChatMessage[];
  isResponding: boolean;
  onSend: (message: string, imageData?: string) => Promise<void>;
  onGenerateImage: (prompt: string, imageData?: string) => Promise<boolean>;
  onGenerateVideo: (prompt: string, imageData?: string) => Promise<boolean>;
  isGeneratingImage: boolean;
  isGeneratingVideo: boolean;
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
  const copy = getCopy(props.language);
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
      : props.isResponding || props.isGeneratingImage || props.isGeneratingVideo || props.voiceStatus === "generating"
        ? "thinking"
        : "idle";
  const responseText = latestAssistant?.content
    || (props.isResponding ? copy.requestProcessing : copy.welcome);
  const statusLabel = mode === "speaking"
    ? copy.transmitting
    : mode === "thinking"
      ? copy.processing
      : mode === "error"
        ? copy.attention
        : copy.online;

  return (
    <main className={`nexo-shell nexo-mode-${mode}`}>
      <div className="ambient-grid" aria-hidden="true" />
      <header className="nexo-header">
        <div className="brand-lockup">
          <span className="brand-mark" aria-hidden="true">N</span>
          <div>
            <span className="eyebrow">{copy.eyebrow}</span>
            <h1>NEXO <small>OS 01</small></h1>
          </div>
        </div>
        <div className="header-controls">
          <span className="system-status"><i />{statusLabel}</span>
          <VoiceToggle available={props.voiceAvailable} enabled={props.voiceEnabled} onToggle={props.onVoiceToggle} language={props.language} />
          <button type="button" className={`voice-toggle ${props.liveActive ? "is-active" : ""}`} disabled={!props.liveAvailable || props.liveConnecting} onClick={props.onLiveToggle} aria-pressed={props.liveActive}>
            <span aria-hidden="true">{props.liveConnecting ? "⋯" : props.liveActive ? "◉" : "◌"}</span><span className="voice-label">{props.liveConnecting ? copy.liveConnecting : props.liveActive ? copy.liveOn : copy.liveOff}</span>
          </button>
          <LanguagePicker value={props.language} disabled={props.liveActive || props.liveConnecting} label={copy.language} onChange={props.onLanguageChange} />
        </div>
      </header>

      <section className="robot-stage" aria-live="polite" aria-busy={props.isResponding}>
        <div className="stage-data stage-data-left" aria-hidden="true">
          <span>{copy.core}</span><strong>NEXO</strong><i />
          <span>{copy.session}</span><strong>{copy.local}</strong><i />
        </div>
        <RobotAvatar mode={mode} />
        <div className="stage-data stage-data-right" aria-hidden="true">
          <span>{copy.voice}</span><strong>{!props.voiceAvailable ? copy.voiceUnavailable : props.voiceEnabled ? copy.active : copy.standby}</strong><i />
          <span>{copy.response}</span><strong>{props.isResponding ? copy.active : copy.ready}</strong><i />
        </div>
        <div className={`nexo-caption ${latestAssistant?.status === "error" ? "caption-error" : ""}`}>
          {latestUser && <span className="last-command">{copy.you} &nbsp;·&nbsp; {latestUser.content}</span>}
          <div className="caption-speaker"><i /> NEXO</div>
          <MarkdownText text={responseText} />
          {latestAssistant?.imageData && <img className="caption-generated-image" src={latestAssistant.imageData} alt={getImageCopy(props.language).generatedImageAlt} />}
          {latestAssistant?.videoUrl && <video className="caption-generated-video" src={latestAssistant.videoUrl} controls playsInline aria-label={getVideoCopy(props.language).generatedVideoAlt} />}
          {latestAssistant?.status === "streaming" && <span className="stream-cursor" aria-label={copy.responseProgress} />}
        </div>
        <SpeakingIndicator status={props.voiceStatus} error={props.voiceError} onStop={props.onStopVoice} language={props.language} />
      </section>

      {(props.isResponding || props.isGeneratingImage || props.isGeneratingVideo) && (
        <button type="button" className="stop-response" onClick={props.onStopResponse}>
          <span aria-hidden="true">■</span> {props.isGeneratingImage || props.isGeneratingVideo ? copy.stop : copy.stopProcessing}
        </button>
      )}

      <div className="interaction-dock">
        {props.messages.length === 0 && (
          <div className="suggestion-row" aria-label={copy.suggestions}>
            <button type="button" onClick={() => void props.onSend(copy.organizeDay)}>{copy.organizeDay}</button>
            <button type="button" onClick={() => void props.onSend(copy.explainTopic)}>{copy.explainTopic}</button>
            <button type="button" onClick={() => void props.onSend(copy.analyzeDecision)}>{copy.analyzeDecision}</button>
          </div>
        )}
        {props.liveImageStatus !== "idle" && (
          <div className={`image-analysis-progress is-${props.liveImageStatus}`} role={props.liveImageStatus === "sending" ? "progressbar" : "status"} aria-label={props.liveImageStatus === "queued" ? copy.imageQueued : props.liveImageStatus === "sending" ? copy.imageSending : copy.imageReady} aria-busy={props.liveImageStatus === "sending"}>
            <span className="image-progress-label">
              {props.liveImageStatus === "queued" ? copy.imageQueued : props.liveImageStatus === "sending" ? copy.imageSending : copy.imageReady}
            </span>
            {props.liveImageStatus === "sending" && <span className="image-progress-track" aria-hidden="true"><i /></span>}
          </div>
        )}
        {props.isGeneratingImage && <div className="image-analysis-progress is-sending" role="status" aria-live="polite" aria-busy="true"><span>{getImageCopy(props.language).generatingImage}</span><span className="image-progress-track" aria-hidden="true"><i /></span></div>}
        {props.isGeneratingVideo && <div className="image-analysis-progress is-sending" role="status" aria-live="polite" aria-busy="true"><span>{getVideoCopy(props.language).generatingVideo}</span><span className="image-progress-track" aria-hidden="true"><i /></span></div>}
        <MessageInput onSend={props.onSend} onGenerateImage={props.onGenerateImage} onGenerateVideo={props.onGenerateVideo} onImageSelected={props.onImageSelected} language={props.language} isGeneratingImage={props.isGeneratingImage} isGeneratingVideo={props.isGeneratingVideo} />
      </div>

      <details className="history-panel">
        <summary>
          <span>{copy.history}</span>
          <b>{props.messages.length + props.liveMessages.length}</b>
        </summary>
        <div className="live-history-controls">
          <button type="button" onClick={props.onNewLiveConversation}>{copy.newLive}</button>
          {props.liveSessions.length > 0 && (
            <select aria-label={copy.savedLive} disabled={props.liveActive || props.liveConnecting} value={props.selectedLiveSessionId ?? ""} onChange={(event) => props.onSelectLiveConversation(event.target.value)}>
              <option value="" disabled>{copy.savedLive}</option>
              {props.liveSessions.map((session) => <option key={session.id} value={session.id}>{session.title === "Conversa ao vivo" ? copy.newLive : session.title} · {new Date(session.started_at).toLocaleString(props.language)}</option>)}
            </select>
          )}
        </div>
        <MemoryPanel language={props.language} />
        <div className="history-list" ref={historyRef}>
          {props.messages.length === 0 && props.liveMessages.length === 0
            ? <p className="history-empty">{copy.noInteractions}</p>
            : <>
                {props.messages.map((message) => <MessageBubble key={message.id} message={message} language={props.language} />)}
                {props.liveMessages.map((message) => <MessageBubble key={`live-${message.id}`} message={{ id: `live-${message.id}`, role: message.role, content: message.content, status: "complete" }} language={props.language} />)}
              </>}
        </div>
      </details>
    </main>
  );
}
