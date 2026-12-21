import { useCallback, useEffect, useRef, useState } from "react";

export function useVoiceLive() {
  const [available, setAvailable] = useState(false);
  const [active, setActive] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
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
    setSpeaking(false);
    setActive(false);
  }, []);

  const toggle = useCallback(async () => {
    if (active) { stop(); return; }
    if (pcRef.current) return;
    const attempt = ++attemptRef.current;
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
          audio.onplaying = () => setSpeaking(true);
          audio.onpause = () => setSpeaking(false);
          audio.onended = () => setSpeaking(false);
          audioRef.current = audio;
        }
        if (audioRef.current.srcObject !== remoteStream) audioRef.current.srcObject = remoteStream;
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
      const response = await fetch("/api/voicelive/offer", { method: "POST", headers: { "Content-Type": "application/sdp" }, body: offer.sdp });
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
    } catch (caught) {
      stop();
      setError(caught instanceof Error ? caught.message : "Não foi possível iniciar a conversa ao vivo.");
    }
  }, [active, stop]);

  useEffect(() => stop, [stop]);
  return { available, active, speaking, error, toggle, stop };
}
