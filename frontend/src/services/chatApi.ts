import type { ChatMessage, ChatStreamEvent } from "../types/chat";
import type { VoiceLanguage } from "../i18n";

export class ChatApiError extends Error {}

export async function completeChatQuestion(question: string, language: VoiceLanguage, signal?: AbortSignal): Promise<string> {
  let answer = "";
  const prompt = `Responda diretamente e de forma concisa, como numa conversa falada. Se não souber, diga isso sem prometer pesquisar ou confirmar depois.\n\nPergunta: ${question}`;
  await streamChat(
    [{ id: crypto.randomUUID(), role: "user", content: prompt, status: "complete" }],
    language,
    (event) => {
      if (event.type === "delta") answer += event.text;
      else if (event.type === "done") answer = event.text || answer;
      else throw new ChatApiError(event.message || event.code);
    },
    signal,
  );
  const normalized = answer.trim();
  if (!normalized) throw new ChatApiError("empty_response");
  return normalized;
}

const CHAT_STREAM_IDLE_TIMEOUT_MS = 75_000;

export async function streamChat(
  messages: ChatMessage[],
  language: VoiceLanguage,
  onEvent: (event: ChatStreamEvent) => void,
  signal?: AbortSignal,
): Promise<void> {
  const requestController = new AbortController();
  let timedOut = false;
  let timeoutHandle = setTimeout(() => {
    timedOut = true;
    requestController.abort();
  }, CHAT_STREAM_IDLE_TIMEOUT_MS);
  const resetIdleTimeout = () => {
    clearTimeout(timeoutHandle);
    timeoutHandle = setTimeout(() => {
      timedOut = true;
      requestController.abort();
    }, CHAT_STREAM_IDLE_TIMEOUT_MS);
  };
  const abortFromCaller = () => requestController.abort(signal?.reason);
  if (signal?.aborted) abortFromCaller();
  else signal?.addEventListener("abort", abortFromCaller, { once: true });

  try {
    const response = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "text/event-stream" },
      body: JSON.stringify({
        language,
        messages: messages.map(({ role, content, imageData }) => ({ role, content, ...(role === "user" && imageData ? { image_data: imageData } : {}) })),
      }),
      signal: requestController.signal,
    });
    if (!response.ok || !response.body) {
      throw new ChatApiError("chat_unavailable");
    }

    const reader = response.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";
    while (true) {
      resetIdleTimeout();
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, "\n");
      const frames = buffer.split("\n\n");
      buffer = frames.pop() ?? "";
      for (const frame of frames) {
        const eventName = frame.match(/^event:\s*(.+)$/m)?.[1];
        const data = frame.match(/^data:\s*(.+)$/m)?.[1];
        if (!eventName || !data) continue;
        const payload = JSON.parse(data) as Record<string, string>;
        if (eventName === "delta") onEvent({ type: "delta", text: payload.text ?? "" });
        if (eventName === "done") onEvent({ type: "done", text: payload.text ?? "" });
        if (eventName === "error") {
          onEvent({
            type: "error",
            code: payload.code ?? "unknown_error",
            message: payload.message ?? "Não foi possível gerar a resposta.",
          });
        }
      }
      if (done) break;
    }
  } catch (error) {
    if (timedOut) throw new ChatApiError("chat_timeout");
    throw error;
  } finally {
    clearTimeout(timeoutHandle);
    signal?.removeEventListener("abort", abortFromCaller);
  }
}
