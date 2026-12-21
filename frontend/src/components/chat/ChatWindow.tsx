import { useEffect, useRef } from "react";

import type { ChatMessage } from "../../types/chat";
import type { TTSStatus } from "../../types/tts";
import { SpeakingIndicator } from "../voice/SpeakingIndicator";
import { VoiceToggle } from "../voice/VoiceToggle";
import { MessageBubble } from "./MessageBubble";
import { MessageInput } from "./MessageInput";

interface ChatWindowProps {
  messages: ChatMessage[];
  isResponding: boolean;
  onSend: (message: string) => Promise<void>;
  onStopResponse: () => void;
  voiceEnabled: boolean;
  voiceStatus: TTSStatus;
  voiceError: string | null;
  onVoiceToggle: () => void;
  onStopVoice: () => void;
}

export function ChatWindow(props: ChatWindowProps) {
  const endRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [props.messages]);
  return (
    <main className="chat-shell">
      <header className="chat-header">
        <div>
          <span className="eyebrow">ASSISTENTE PESSOAL</span>
          <h1>NEXO</h1>
        </div>
        <VoiceToggle enabled={props.voiceEnabled} onToggle={props.onVoiceToggle} />
      </header>
      <SpeakingIndicator status={props.voiceStatus} error={props.voiceError} onStop={props.onStopVoice} />
      <section className="messages" aria-live="polite" aria-busy={props.isResponding}>
        {props.messages.length === 0 && (
          <div className="empty-state"><strong>Sistemas online.</strong><p>Como posso ajudar?</p></div>
        )}
        {props.messages.map((message) => <MessageBubble key={message.id} message={message} />)}
        <div ref={endRef} />
      </section>
      {props.isResponding && (
        <button type="button" className="stop-response" onClick={props.onStopResponse}>
          Interromper resposta
        </button>
      )}
      <MessageInput onSend={props.onSend} />
    </main>
  );
}
