import { useCallback, useEffect, useRef, useState } from "react";

import { getTTSAvailability, requestSpeech, TTSApiError } from "../services/ttsApi";
import type { TTSStatus } from "../types/tts";
import type { VoiceLanguage } from "../i18n";

const STORAGE_KEY = "nexo:read-aloud";

export function useTextToSpeech() {
  const [enabled, setEnabled] = useState(() => localStorage.getItem(STORAGE_KEY) === "true");
  const [available, setAvailable] = useState(false);
  const [roboticity, setRoboticity] = useState(0);
  const [status, setStatus] = useState<TTSStatus>("disabled");
  const [error, setError] = useState<string | null>(null);
  const abortRef = useRef<AbortController | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlRef = useRef<string | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const audioCleanupRef = useRef<(() => void) | null>(null);
  const generationRef = useRef(0);
  const spokenIdsRef = useRef(new Set<string>());

  const stop = useCallback(() => {
    generationRef.current += 1;
    abortRef.current?.abort();
    abortRef.current = null;
    audioCleanupRef.current?.();
    audioCleanupRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.src = "";
      audioRef.current = null;
    }
    if (urlRef.current) URL.revokeObjectURL(urlRef.current);
    urlRef.current = null;
    setStatus(enabled ? "idle" : "disabled");
  }, [enabled]);

  const playBlob = useCallback((blob: Blob, generation: number, intensity: number) => {
    return new Promise<void>((resolve, reject) => {
      if (generation !== generationRef.current) return reject(new DOMException("Cancelado", "AbortError"));
      const url = URL.createObjectURL(blob);
      const audio = new Audio(url);
      urlRef.current = url;
      audioRef.current = audio;
      let source: MediaElementAudioSourceNode | null = null;
      let dryGain: GainNode | null = null;
      let ringModulator: GainNode | null = null;
      let wetGain: GainNode | null = null;
      let oscillator: OscillatorNode | null = null;
      let oscillatorStarted = false;
      let cleaned = false;
      const cleanup = () => {
        if (cleaned) return;
        cleaned = true;
        if (oscillatorStarted) {
          try { oscillator?.stop(); } catch { /* O oscilador pode já ter parado. */ }
        }
        source?.disconnect();
        dryGain?.disconnect();
        ringModulator?.disconnect();
        wetGain?.disconnect();
        oscillator?.disconnect();
        URL.revokeObjectURL(url);
        if (urlRef.current === url) urlRef.current = null;
        if (audioRef.current === audio) audioRef.current = null;
        if (audioCleanupRef.current === cleanup) audioCleanupRef.current = null;
      };
      audioCleanupRef.current = cleanup;
      audio.onended = () => { cleanup(); resolve(); };
      audio.onerror = () => { cleanup(); reject(new Error("Falha ao reproduzir o áudio.")); };
      void (async () => {
        try {
          const AudioContextConstructor = window.AudioContext;
          if (intensity > 0 && AudioContextConstructor) {
            const context = audioContextRef.current ?? new AudioContextConstructor();
            audioContextRef.current = context;
            source = context.createMediaElementSource(audio);
            dryGain = context.createGain();
            ringModulator = context.createGain();
            wetGain = context.createGain();
            oscillator = context.createOscillator();

            const mix = intensity / 100;
            dryGain.gain.value = 1 - mix * 0.72;
            wetGain.gain.value = mix * 0.82;
            ringModulator.gain.value = 0;
            oscillator.type = "sine";
            oscillator.frequency.value = 34;

            source.connect(dryGain);
            dryGain.connect(context.destination);
            source.connect(ringModulator);
            ringModulator.connect(wetGain);
            wetGain.connect(context.destination);
            oscillator.connect(ringModulator.gain);
            oscillator.start();
            oscillatorStarted = true;
            if (context.state === "suspended") await context.resume();
          }
          if (generation !== generationRef.current) throw new DOMException("Cancelado", "AbortError");
          await audio.play();
        } catch (playError) {
          cleanup();
          reject(playError);
        }
      })();
    });
  }, []);

  const speak = useCallback(async (messageId: string, text: string, language: VoiceLanguage) => {
    if (!available || !enabled || spokenIdsRef.current.has(messageId)) return;
    spokenIdsRef.current.add(messageId);
    stop();
    const generation = generationRef.current;
    const controller = new AbortController();
    abortRef.current = controller;
    setError(null);
    setStatus("generating");
    try {
      const chunks = await requestSpeech(text, language, controller.signal);
      if (generation !== generationRef.current) return;
      for (const chunk of chunks) {
        setStatus("speaking");
        await playBlob(chunk, generation, roboticity);
      }
      if (generation === generationRef.current) setStatus("idle");
    } catch (caught) {
      if (caught instanceof DOMException && caught.name === "AbortError") return;
      if (generation !== generationRef.current) return;
      if (caught instanceof TTSApiError && caught.code === "tts_not_configured") {
        localStorage.setItem(STORAGE_KEY, "false");
        setAvailable(false);
        setEnabled(false);
        setStatus("disabled");
        return;
      }
      setError(caught instanceof TTSApiError || caught instanceof Error ? caught.message : "Falha no áudio.");
      setStatus("error");
    } finally {
      if (abortRef.current === controller) abortRef.current = null;
    }
  }, [available, enabled, playBlob, roboticity, stop]);

  const toggle = useCallback(() => {
    if (!available) return;
    const next = !enabled;
    if (next && typeof window !== "undefined" && window.AudioContext) {
      const context = audioContextRef.current ?? new window.AudioContext();
      audioContextRef.current = context;
      void context.resume().catch(() => undefined);
    }
    if (!next) stop();
    localStorage.setItem(STORAGE_KEY, String(next));
    setEnabled(next);
    setError(null);
    setStatus(next ? "idle" : "disabled");
  }, [available, enabled, stop]);

  useEffect(() => {
    const controller = new AbortController();
    void getTTSAvailability(controller.signal)
      .then((availability) => {
        setAvailable(availability.available);
        setRoboticity(availability.roboticity);
        if (!availability.available) {
          localStorage.setItem(STORAGE_KEY, "false");
          setEnabled(false);
          setStatus("disabled");
          return;
        }
        setStatus(enabled ? "idle" : "disabled");
      })
      .catch((error: unknown) => {
        if (!(error instanceof DOMException && error.name === "AbortError")) {
          setAvailable(false);
          setEnabled(false);
          setStatus("disabled");
        }
      });
    return () => controller.abort();
  }, []);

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
    audioCleanupRef.current?.();
    if (audioContextRef.current && audioContextRef.current.state !== "closed") {
      void audioContextRef.current.close();
    }
  }, []);

  return { available, enabled, status, error, toggle, stop, speak };
}
