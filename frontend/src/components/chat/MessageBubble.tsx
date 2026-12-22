import type { ChatMessage } from "../../types/chat";
import { MarkdownText } from "./MarkdownText";
import { getCopy, getImageCopy, type VoiceLanguage } from "../../i18n";

export function MessageBubble({ message, language }: { message: ChatMessage; language: VoiceLanguage }) {
  const copy = getCopy(language);
  const imageCopy = getImageCopy(language);
  return (
    <article className={`message message-${message.role} ${message.status === "error" ? "message-error" : ""}`}>
      <span className="message-author">{message.role === "user" ? copy.user : "NEXO"}</span>
      <div className="message-content">
        <MarkdownText text={message.content || (message.status === "streaming" ? copy.thinking : "")} />
        {message.imageData && <img className="generated-image" src={message.imageData} alt={message.role === "assistant" ? imageCopy.generatedImageAlt : copy.imageAlt} />}
      </div>
      {message.status === "streaming" && message.content && <span className="stream-cursor" aria-label={copy.responseProgress} />}
    </article>
  );
}
