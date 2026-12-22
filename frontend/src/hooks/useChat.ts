import { useCallback, useEffect, useRef, useState } from "react";

import { streamChat } from "../services/chatApi";
import { generateImage as requestImage } from "../services/imageApi";
import type { ChatMessage, ChatStreamEvent } from "../types/chat";
import { getCopy, getImageCopy, type VoiceLanguage } from "../i18n";

interface UseChatOptions {
  language?: VoiceLanguage;
  onBeforeSend?: () => void;
  onAssistantComplete?: (message: ChatMessage) => void;
}

export function useChat(options: UseChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isResponding, setIsResponding] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const imageControllerRef = useRef<AbortController | null>(null);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stopGeneration = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    imageControllerRef.current?.abort();
    imageControllerRef.current = null;
    setMessages((current) => current.map((message) => message.status === "streaming"
      ? {
          ...message,
          content: message.kind === "image-generation"
            ? getImageCopy(optionsRef.current.language ?? "pt-BR").imageGenerationInterrupted
            : message.content || getCopy(optionsRef.current.language ?? "pt-BR").chatInterrupted,
          status: "error",
        }
      : message));
    setIsResponding(false);
    setIsGeneratingImage(false);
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

  const generateImage = useCallback(async (content: string, imageData?: string): Promise<boolean> => {
    const prompt = content.trim();
    if (!prompt) return false;
    stopGeneration();
    optionsRef.current.onBeforeSend?.();
    const language = optionsRef.current.language ?? "pt-BR";
    const imageCopy = getImageCopy(language);
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: prompt, imageData, status: "complete" };
    const assistantMessage: ChatMessage = {
      id: crypto.randomUUID(), role: "assistant", content: imageCopy.generatingImage,
      kind: "image-generation", status: "streaming",
    };
    setMessages((current) => [...current, userMessage, assistantMessage]);
    setIsGeneratingImage(true);
    const controller = new AbortController();
    imageControllerRef.current = controller;
    try {
      const resultImage = await requestImage(prompt, imageData, controller.signal);
      if (controller.signal.aborted) return false;
      setMessages((current) => current.map((message) => message.id === assistantMessage.id
        ? { ...assistantMessage, content: imageCopy.imageCreated, imageData: resultImage, status: "complete" }
        : message));
      return true;
    } catch {
      if (!controller.signal.aborted) {
        setMessages((current) => current.map((message) => message.id === assistantMessage.id
          ? { ...message, content: imageCopy.imageGenerationFailed, status: "error" }
          : message));
      }
      return false;
    } finally {
      if (imageControllerRef.current === controller) {
        imageControllerRef.current = null;
        setIsGeneratingImage(false);
      }
    }
  }, [stopGeneration]);

  useEffect(() => () => {
    controllerRef.current?.abort();
    imageControllerRef.current?.abort();
  }, []);

  return { messages, isResponding, isGeneratingImage, sendMessage, generateImage, stopGeneration };
}
