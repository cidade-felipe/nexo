import { useCallback, useEffect, useRef, useState } from "react";

import { streamChat } from "../services/chatApi";
import { generateImage as requestImage } from "../services/imageApi";
import { generateVideo as requestVideo } from "../services/videoApi";
import type { ChatMessage, ChatStreamEvent } from "../types/chat";
import { getCopy, getImageCopy, getVideoCopy, type VoiceLanguage } from "../i18n";

interface UseChatOptions {
  language?: VoiceLanguage;
  onBeforeSend?: () => void;
  onAssistantComplete?: (message: ChatMessage) => void;
}

export function useChat(options: UseChatOptions = {}) {
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [isResponding, setIsResponding] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const controllerRef = useRef<AbortController | null>(null);
  const imageControllerRef = useRef<AbortController | null>(null);
  const videoControllerRef = useRef<AbortController | null>(null);
  const videoUrlsRef = useRef<string[]>([]);
  const optionsRef = useRef(options);
  optionsRef.current = options;

  const stopGeneration = useCallback(() => {
    controllerRef.current?.abort();
    controllerRef.current = null;
    imageControllerRef.current?.abort();
    imageControllerRef.current = null;
    videoControllerRef.current?.abort();
    videoControllerRef.current = null;
    setMessages((current) => current.map((message) => message.status === "streaming"
      ? {
          ...message,
          content: message.kind === "image-generation"
            ? getImageCopy(optionsRef.current.language ?? "pt-BR").imageGenerationInterrupted
            : message.kind === "video-generation"
              ? getVideoCopy(optionsRef.current.language ?? "pt-BR").videoGenerationInterrupted
            : message.content || getCopy(optionsRef.current.language ?? "pt-BR").chatInterrupted,
          status: "error",
        }
      : message));
    setIsResponding(false);
    setIsGeneratingImage(false);
    setIsGeneratingVideo(false);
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

  const generateVideo = useCallback(async (content: string, imageData?: string): Promise<boolean> => {
    const prompt = content.trim();
    if (!prompt) return false;
    stopGeneration();
    optionsRef.current.onBeforeSend?.();
    const language = optionsRef.current.language ?? "pt-BR";
    const videoCopy = getVideoCopy(language);
    const userMessage: ChatMessage = { id: crypto.randomUUID(), role: "user", content: prompt, imageData, status: "complete" };
    const assistantMessage: ChatMessage = {
      id: crypto.randomUUID(), role: "assistant", content: videoCopy.generatingVideo,
      kind: "video-generation", status: "streaming",
    };
    setMessages((current) => [...current, userMessage, assistantMessage]);
    setIsGeneratingVideo(true);
    const controller = new AbortController();
    videoControllerRef.current = controller;
    try {
      const video = await requestVideo(prompt, imageData, controller.signal);
      if (controller.signal.aborted) return false;
      const videoUrl = URL.createObjectURL(video);
      videoUrlsRef.current.push(videoUrl);
      setMessages((current) => current.map((message) => message.id === assistantMessage.id
        ? { ...assistantMessage, content: videoCopy.videoCreated, videoUrl, status: "complete" }
        : message));
      return true;
    } catch {
      if (!controller.signal.aborted) {
        setMessages((current) => current.map((message) => message.id === assistantMessage.id
          ? { ...assistantMessage, content: videoCopy.videoGenerationFailed, status: "error" }
          : message));
      }
      return false;
    } finally {
      if (videoControllerRef.current === controller) {
        videoControllerRef.current = null;
        setIsGeneratingVideo(false);
      }
    }
  }, [stopGeneration]);

  useEffect(() => () => {
    controllerRef.current?.abort();
    imageControllerRef.current?.abort();
    videoControllerRef.current?.abort();
    videoUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
  }, []);

  return { messages, isResponding, isGeneratingImage, isGeneratingVideo, sendMessage, generateImage, generateVideo, stopGeneration };
}
