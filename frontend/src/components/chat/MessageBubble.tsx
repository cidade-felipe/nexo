import type { ChatMessage } from "../../types/chat";
import { MarkdownText } from "./MarkdownText";
import { getCopy, type VoiceLanguage } from "../../i18n";

export function MessageBubble({ message, language }: { message: ChatMessage; language: VoiceLanguage }) {
  const copy = getCopy(language);
  return (
    <article className={`message message-${message.role} ${message.status === "error" ? "message-error" : ""}`}>
      <span className="message-author">{message.role === "user" ? copy.user : "NEXO"}</span>
      <div className="message-content"><MarkdownText text={message.content || (message.status === "streaming" ? copy.thinking : "")} /></div>
      {message.status === "streaming" && message.content && <span className="stream-cursor" aria-label={copy.responseProgress} />}
    </article>
  );
}
