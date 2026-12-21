import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLanguage = "pt-BR" | "en-US" | "es-ES";

export function useVoiceLive(language: VoiceLanguage) {
  const [available, setAvailable] = useState(false);
  const [active, setActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelFrameRef = useRef<number | null>(null);
  const attemptRef = useRef(0);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal }).then((r) => r.json()).then((data: { voiceLiveConfigured?: boolean }) => {
      setAvailable(data.voiceLiveConfigured === true);
    }).catch(() => setAvailable(false));
    return () => controller.abort();
  }, []);

  const stop = useCallback(() => {
    attemptRef.current += 1;
    pcRef.current?.close();
    pcRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.srcObject = null;
      audioRef.current.remove();
      audioRef.current = null;
    }
    if (levelFrameRef.current !== null) cancelAnimationFrame(levelFrameRef.current);
    levelFrameRef.current = null;
    void audioContextRef.current?.close();
    audioContextRef.current = null;
    analyserRef.current = null;
    setSpeaking(false);
    setActive(false);
    setConnecting(false);
  }, []);

  const toggle = useCallback(async () => {
    if (active) { stop(); return; }
    if (connecting || pcRef.current) return;
    const attempt = ++attemptRef.current;
    setConnecting(true);
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: {
        echoCancellation: true,
        noiseSuppression: true,
        autoGainControl: true,
        channelCount: 1,
      } });
      const pc = new RTCPeerConnection();
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      pc.ontrack = (event) => {
        if (attempt !== attemptRef.current || pcRef.current !== pc) return;
        const remoteStream = event.streams[0] ?? new MediaStream([event.track]);
        if (!audioRef.current) {
          const audio = new Audio();
          audio.autoplay = true;
          audio.setAttribute("playsinline", "true");
          audioRef.current = audio;
        }
        if (audioRef.current.srcObject !== remoteStream) audioRef.current.srcObject = remoteStream;
        if (!analyserRef.current) {
          const context = new AudioContext();
          const analyser = context.createAnalyser();
          analyser.fftSize = 512;
          context.createMediaStreamSource(remoteStream).connect(analyser);
          audioContextRef.current = context;
          analyserRef.current = analyser;
          const samples = new Uint8Array(analyser.fftSize);
          const detectLevel = () => {
            analyser.getByteTimeDomainData(samples);
            let sum = 0;
            for (const sample of samples) { const normalized = (sample - 128) / 128; sum += normalized * normalized; }
            setSpeaking(Math.sqrt(sum / samples.length) > 0.035);
            levelFrameRef.current = requestAnimationFrame(detectLevel);
          };
          levelFrameRef.current = requestAnimationFrame(detectLevel);
        }
        void audioRef.current.play().catch(() => setError("Permita a reprodução de áudio no navegador."));
      };
      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      await new Promise<void>((resolve) => {
        if (pc.iceGatheringState === "complete") { resolve(); return; }
        pc.addEventListener("icegatheringstatechange", () => {
          if (pc.iceGatheringState === "complete") resolve();
        }, { once: true });
        window.setTimeout(resolve, 3000);
      });
      const response = await fetch("/api/voicelive/offer", { method: "POST", headers: { "Content-Type": "application/sdp", "X-Nexo-Language": language }, body: offer.sdp });
      if (!response.ok) throw new Error("O Voice Live recusou a conexão.");
      pcRef.current = pc;
      streamRef.current = stream;
      await pc.setRemoteDescription({ type: "answer", sdp: await response.text() });
      if (attempt !== attemptRef.current) {
        pc.close();
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      setActive(true);
      setConnecting(false);
    } catch (caught) {
      stop();
      setConnecting(false);
      setError(caught instanceof Error ? caught.message : "Não foi possível iniciar a conversa ao vivo.");
    }
  }, [active, connecting, language, stop]);

  const sendImage = useCallback((imageData: string) => {
    void imageData;
    return false;
  }, []);

  useEffect(() => stop, [stop]);
  return { available, active, connecting, speaking, error, toggle, stop, sendImage };
}
