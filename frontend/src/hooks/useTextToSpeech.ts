import { useCallback, useEffect, useRef, useState } from "react";

import { requestSpeech, TTSApiError } from "../services/ttsApi";
import type { TTSStatus } from "../types/tts";

const STORAGE_KEY = "nexo:read-aloud";

export function useTextToSpeech() {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");
  const [status, setStatus] = useState<TTSStatus>(enabled ? "idle" : "disabled");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const generationRef = useRef(0);
  const spokenIdsRef = useRef(new Set<string>());

  const stop = useCallback(() => {
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setStatus(enabled ? "idle" : "disabled");
  }, [enabled]);

  const playBlob = useCallback((blob: Blob, generation: number) => {
    return new Promise<void>((resolve, reject) => {
      if (generation !== generationRef.current) return reject(new DOMException("Cancelado", "AbortError"));
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      urlRef.current = url;
      audioRef.current = audio;
      const cleanup = () => {
        URL.revokeObjectURL(url);
        if (urlRef.current === url) urlRef.current = null;
        if (audioRef.current === audio) audioRef.current = null;
      };
      audio.onended = () => { cleanup(); resolve(); };
      audio.onerror = () => { cleanup(); reject(new Error("Falha ao reproduzir o áudio.")); };
      audio.play().catch((playError) => { cleanup(); reject(playError); });
    });
  }, []);

  const speak = useCallback(async (messageId: string, text: string) => {
    if (!enabled || spokenIdsRef.current.has(messageId)) return;
    spokenIdsRef.current.add(messageId);
    stop();
    const generation = generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setStatus("generating");
    try {
      const chunks = await requestSpeech(text, controller.signal);
      if (generation !== generationRef.current) return;
      for (const chunk of chunks) {
        setStatus("speaking");
        await playBlob(chunk, generation);
      }
      if (generation === generationRef.current) setStatus("idle");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      if (generation !== generationRef.current) return;
      setError(caught instanceof TTSApiError || caught instanceof Error ? caught.message : "Falha no áudio.");
      setStatus("error");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [enabled, playBlob, stop]);

  const toggle = useCallback(() => {
    const next = !enabled;
    if (!next) stop();
    localStorage.setItem(STORAGE_KEY, String(next));
    setEnabled(next);
    setError(null);
    setStatus(next ? "idle" : "disabled");
  }, [enabled, stop]);

  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape" && (status === "generating" || status === "speaking")) stop();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [status, stop]);

  useEffect(() => () => {
    generationRef.current += 1;
    abortRef.current?.abort();
    audioRef.current?.pause();
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
  }, []);

  return { enabled, status, error, toggle, stop, speak };
}
