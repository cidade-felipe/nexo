import type { ChatMessage } from "../../types/chat";
import { MarkdownText } from "./MarkdownText";

export function MessageBubble({ message }: { message: ChatMessage }) {
  return (
    <article className={`message message-${message.role} ${message.status === "error" ? "message-error" : ""}`}>
      <span className="message-author">{message.role === "user" ? "Você" : "NEXO"}</span>
      <div className="message-content"><MarkdownText text={message.content || (message.status === "streaming" ? "Pensando…" : "")} /></div>
      {message.status === "streaming" && message.content && <span className="stream-cursor" aria-label="Resposta em andamento" />}
    </article>
  );
}
