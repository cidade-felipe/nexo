import { useCallback, useEffect, useRef, useState } from "react";

export type VoiceLanguage = "pt-BR" | "en-US" | "es-ES";

export interface LiveTranscriptMessage {
  id: number;
  session_id: string;
  role: "user" | "assistant";
  content: string;
  created_at: string;
}

export interface LiveConversation {
  id: string;
  language: VoiceLanguage;
  started_at: string;
  title: string;
}

export function useVoiceLive(language: VoiceLanguage) {
  const [available, setAvailable] = useState(false);
  const [active, setActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [liveMessages, setLiveMessages] = useState<LiveTranscriptMessage[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveConversation[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelFrameRef = useRef<number | null>(null);
  const attemptRef = useRef(0);
  const sessionIdRef = useRef<string | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const pendingImageRef = useRef<string | null>(null);

  const refreshSessions = useCallback(async () => {
    try {
      const response = await fetch("/api/voicelive/sessions");
      if (!response.ok) return;
      const data = (await response.json()) as { sessions: LiveConversation[] };
      setLiveSessions(data.sessions);
    } catch { /* Histórico indisponível não impede o Voice Live. */ }
  }, []);

  const selectConversation = useCallback(async (sessionId: string) => {
    try {
      const response = await fetch("/api/voicelive/messages?limit=500");
      if (!response.ok) return;
      const data = (await response.json()) as { messages: LiveTranscriptMessage[] };
      sessionIdRef.current = null;
      setSelectedSessionId(sessionId);
      setLiveMessages(data.messages.filter((message) => message.session_id === sessionId));
    } catch { setError("Não foi possível carregar essa conversa."); }
  }, []);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/health", { signal: controller.signal }).then((r) => r.json()).then((data: { voiceLiveConfigured?: boolean }) => {
      setAvailable(data.voiceLiveConfigured === true);
    }).catch(() => setAvailable(false));
    return () => controller.abort();
  }, []);

  useEffect(() => { void refreshSessions(); }, [refreshSessions]);

  const stop = useCallback(() => {
    attemptRef.current += 1;
    pcRef.current?.close();
    pcRef.current = null;
    dataChannelRef.current = null;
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

  const newConversation = useCallback(() => {
    stop();
    sessionIdRef.current = null;
    setSelectedSessionId(null);
    setLiveMessages([]);
    setError(null);
  }, [stop]);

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
      const sessionResponse = await fetch("/api/voicelive/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language, ...(selectedSessionId ? { resume_session_id: selectedSessionId } : {}) }),
      });
      if (!sessionResponse.ok) throw new Error("Não foi possível criar a conversa ao vivo.");
      const sessionData = (await sessionResponse.json()) as { session_id: string };
      sessionIdRef.current = sessionData.session_id;
      setSelectedSessionId(sessionData.session_id);
      setLiveMessages([]);
      if (pendingImageRef.current) {
        const imageSaveResponse = await fetch(`/api/voicelive/sessions/${sessionData.session_id}/images`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ image_data: pendingImageRef.current }),
        });
        if (!imageSaveResponse.ok) throw new Error("Não foi possível guardar a imagem na conversa.");
      }
      const saveTranscript = async (role: "user" | "assistant", itemId: string, content: string) => {
        const cleanText = content.trim();
        const currentSession = sessionIdRef.current;
        if (!cleanText || !currentSession) return;
        try {
          const saved = await fetch(`/api/voicelive/sessions/${currentSession}/messages`, {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ role, source_item_id: itemId, content: cleanText }),
          });
          if (!saved.ok) return;
          const message = (await saved.json()) as LiveTranscriptMessage;
          setLiveMessages((current) => current.some((item) => item.id === message.id) ? current : [...current, message]);
          void refreshSessions();
        } catch { setError("A conversa está ativa, mas não foi possível salvar uma transcrição."); }
      };
      const pc = new RTCPeerConnection();
      const dataChannel = pc.createDataChannel("voice-live-events");
      dataChannelRef.current = dataChannel;
      dataChannel.onopen = () => {
        void (async () => {
          try {
            const saved = await fetch(`/api/voicelive/sessions/${sessionData.session_id}/images?limit=3`);
            if (!saved.ok || dataChannel.readyState !== "open") return;
            const result = (await saved.json()) as { images: Array<{ image_data: string }> };
            for (const image of result.images) {
              dataChannel.send(JSON.stringify({
                type: "conversation.item.create",
                item: { type: "message", role: "user", content: [
                  { type: "input_text", text: "Considere esta imagem como contexto visual da conversa. O usuário poderá perguntar sobre ela." },
                  { type: "input_image", image_url: image.image_data, detail: "low" },
                ] },
              }));
            }
            if (result.images.length) dataChannel.send(JSON.stringify({ type: "response.create" }));
            pendingImageRef.current = null;
          } catch { setError("Não foi possível carregar as imagens salvas desta conversa."); }
        })();
      };
      dataChannel.onmessage = (messageEvent) => {
        try {
          const event = JSON.parse(messageEvent.data) as { type?: string; transcript?: string; text?: string; item_id?: string; response_id?: string };
          if (event.type === "conversation.item.input_audio_transcription.completed" && event.transcript) {
            void saveTranscript("user", event.item_id ?? crypto.randomUUID(), event.transcript);
          } else if ((event.type === "response.audio_transcript.done" || event.type === "response.text.done") && (event.transcript || event.text)) {
            void saveTranscript("assistant", event.item_id ?? event.response_id ?? crypto.randomUUID(), event.transcript ?? event.text ?? "");
          }
        } catch { /* Ignora eventos não JSON do canal de controle. */ }
      };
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
      const response = await fetch("/api/voicelive/offer", { method: "POST", headers: { "Content-Type": "application/sdp", "X-Nexo-Language": language, "X-Nexo-Context-Session": sessionData.session_id }, body: offer.sdp });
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
  }, [active, connecting, language, refreshSessions, selectedSessionId, stop]);

  const sendImage = useCallback(async (imageData: string) => {
    pendingImageRef.current = imageData;
    const currentSession = sessionIdRef.current ?? selectedSessionId;
    if (!currentSession) return false;
    try {
      const response = await fetch(`/api/voicelive/sessions/${currentSession}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_data: imageData }),
      });
      if (!response.ok) throw new Error("Não foi possível guardar a imagem.");
      if (sessionIdRef.current === currentSession && dataChannelRef.current?.readyState === "open") {
        dataChannelRef.current.send(JSON.stringify({
          type: "conversation.item.create",
          item: { type: "message", role: "user", content: [
            { type: "input_text", text: "Analise esta imagem e considere-a como contexto visual para a conversa." },
            { type: "input_image", image_url: imageData, detail: "low" },
          ] },
        }));
        dataChannelRef.current.send(JSON.stringify({ type: "response.create" }));
        pendingImageRef.current = null;
      }
      return true;
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Falha ao salvar a imagem.");
      return false;
    }
  }, [selectedSessionId]);

  useEffect(() => stop, [stop]);
  return { available, active, connecting, speaking, error, toggle, stop, sendImage, liveMessages, liveSessions, selectedSessionId, selectConversation, newConversation };
}
