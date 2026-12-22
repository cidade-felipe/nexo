import type { TTSResponse } from "../types/tts";
import type { VoiceLanguage } from "../i18n";

export class TTSApiError extends Error {
  constructor(message: string, public readonly code = "tts_error") {
    super(message);
  }
}

export async function getTTSAvailability(signal?: AbortSignal): Promise<boolean> {
  const response = await fetch("/api/health", { signal });
  if (!response.ok) return false;
  const payload = await response.json() as { ttsConfigured?: boolean };
  return payload.ttsConfigured === true;
}

export async function requestSpeech(text: string, language: VoiceLanguage, signal?: AbortSignal): Promise<Blob[]> {
  const response = await fetch("/api/tts", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ text, language }),
    signal,
  });
  if (!response.ok) {
    const payload = (await response.json().catch(() => null)) as
      | { error?: { code?: string; message?: string } }
      | null;
    throw new TTSApiError(
      payload?.error?.message ?? "Não foi possível gerar a leitura em voz alta.",
      payload?.error?.code,
    );
  }
  const payload = (await response.json()) as TTSResponse;
  return payload.chunks.map((chunk) => {
    const binary = atob(chunk.data);
    const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
    return new Blob([bytes], { type: chunk.contentType });
  });
}
