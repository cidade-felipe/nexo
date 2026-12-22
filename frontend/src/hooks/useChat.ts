import { useCallback, useEffect, useRef, useState } from "react";

import { streamChat } from "../services/chatApi";
import type { ChatMessage, ChatStreamEvent } from "../types/chat";
import { getCopy, type VoiceLanguage } from "../i18n";

interface UseChatOptions {
  language?: VoiceLanguage;
  onBeforeSend?: () => void;
  onAssistantComplete?: (message: ChatMessage) => void;
}

export function useChat(options: UseChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isResponding, setIsResponding] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stopGeneration = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    setMessages((current) => current.map((message) => message.status === "streaming"
      ? { ...message, content: message.content || getCopy(optionsRef.current.language ?? "pt-BR").chatInterrupted, status: "error" }
      : message));
    setIsResponding(false);
  }, []);

  const sendMessage = useCallback(async (content: string, imageData?: string) => {
    const text = content.trim();
    if (!text) return;
    stopGeneration();
    optionsRef.current.onBeforeSend?.();
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: text, imageData, status: "complete" };
    const assistantId = crypto.randomUUID();
    const assistantMessage: ChatMessage = { id: assistantId, role: "assistant", content: "", status: "streaming" };
    const history = [...messages.filter((message) => message.status === "complete"), userMessage];
    setMessages((current) => [...current, userMessage, assistantMessage]);
    setIsResponding(true);
    const controller = new AbortController();
    controllerRef.current = controller;
    const language = optionsRef.current.language ?? "pt-BR";
    const copy = getCopy(language);
    let finalText = "";
    let receivedTerminalEvent = false;
    try {
      const onEvent = (event: ChatStreamEvent) => {
        if (controller.signal.aborted) return;
        if (event.type === "delta") {
          finalText += event.text;
          setMessages((current) => current.map((message) =>
            message.id === assistantId ? { ...message, content: finalText } : message
          ));
        } else if (event.type === "done") {
          receivedTerminalEvent = true;
          finalText = event.text || finalText;
          const completed: ChatMessage = { ...assistantMessage, content: finalText, status: "complete" };
          setMessages((current) => current.map((message) => message.id === assistantId ? completed : message));
          optionsRef.current.onAssistantComplete?.(completed);
        } else {
          receivedTerminalEvent = true;
          setMessages((current) => current.map((message) => message.id === assistantId
            ? { ...message, content: copy.chatUnavailable, status: "error" }
            : message));
        }
      };
      await streamChat(history, language, onEvent, controller.signal);
      if (!receivedTerminalEvent && !controller.signal.aborted) {
        setMessages((current) => current.map((message) => message.id === assistantId
          ? { ...message, content: copy.chatConnectionEnded, status: "error" }
          : message));
      }
    } catch (error) {
      if (!(error instanceof DOMException && error.name === "AbortError")) {
        setMessages((current) => current.map((message) => message.id === assistantId
          ? { ...message, content: copy.chatUnavailable, status: "error" }
          : message));
      }
    } finally {
      if (controllerRef.current === controller) {
        controllerRef.current = null;
        setIsResponding(false);
      }
    }
  }, [messages, stopGeneration]);

  useEffect(() => () => controllerRef.current?.abort(), []);

  return { messages, isResponding, sendMessage, stopGeneration };
}
