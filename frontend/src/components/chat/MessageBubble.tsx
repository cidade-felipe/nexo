import type { ChatMessage } from "../../types/chat";

export function MessageBubble({ message }: { message: ChatMessage }) {
  return (
    <article className={`message message-${message.role} ${message.status === "error" ? "message-error" : ""}`}>
      <span className="message-author">{message.role === "user" ? "Você" : "NEXO"}</span>
      <p>{message.content || (message.status === "streaming" ? "Pensando…" : "")}</p>
      {message.status === "streaming" && message.content && <span className="stream-cursor" aria-label="Resposta em andamento" />}
    </article>
  );
}
