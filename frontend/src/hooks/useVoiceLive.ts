import { useCallback, useEffect, useRef, useState } from "react";

export function useVoiceLive() {
  const [available, setAvailable] = useState(false);
  const [active, setActive] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal }).then((r) => r.json()).then((data: { voiceLiveConfigured?: boolean }) => {
      setAvailable(data.voiceLiveConfigured === true);
    }).catch(() => setAvailable(false));
    return () => controller.abort();
  }, []);

  const stop = useCallback(() => {
    pcRef.current?.close();
    pcRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    setActive(false);
  }, []);

  const toggle = useCallback(async () => {
    if (active) { stop(); return; }
    setError(null);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const pc = new RTCPeerConnection();
      stream.getTracks().forEach((track) => pc.addTrack(track, stream));
      pc.ontrack = (event) => {
        const audio = new Audio();
        audio.srcObject = event.streams[0];
        void audio.play().catch(() => setError("Permita a reprodução de áudio no navegador."));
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
      await pc.setRemoteDescription({ type: "answer", sdp: await response.text() });
      pcRef.current = pc;
      streamRef.current = stream;
      setActive(true);
    } catch (caught) {
      stop();
      setError(caught instanceof Error ? caught.message : "Não foi possível iniciar a conversa ao vivo.");
    }
  }, [active, stop]);

  useEffect(() => stop, [stop]);
  return { available, active, error, toggle, stop };
}
