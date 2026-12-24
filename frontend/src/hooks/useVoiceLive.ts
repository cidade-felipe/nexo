import { useCallback, useEffect, useRef, useState } from "react";
import type { VoiceLanguage } from "../i18n";
import { completeChatQuestion } from "../services/chatApi";

export type { VoiceLanguage } from "../i18n";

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

export type LiveImageStatus = "idle" | "queued" | "sending" | "ready";

async function captureOpeningUtterance(stream: MediaStream, signal: AbortSignal): Promise<Blob | null> {
  if (!window.MediaRecorder) return null;
  const mimeType = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((type) => MediaRecorder.isTypeSupported(type));
  const recorder = mimeType ? new MediaRecorder(stream, { mimeType }) : new MediaRecorder(stream);
  const chunks: BlobPart[] = [];
  const context = new AudioContext();
  await context.resume();
  const analyser = context.createAnalyser();
  analyser.fftSize = 512;
  context.createMediaStreamSource(stream).connect(analyser);
  const samples = new Uint8Array(analyser.fftSize);

  return await new Promise<Blob | null>((resolve) => {
    let hasSpeech = false;
    let speechStartedAt = 0;
    let utteranceStartedAt = 0;
    let quietStartedAt = 0;
    let frame = 0;
    let finished = false;
    const startedAt = performance.now();
    const finish = () => {
      if (finished) return;
      finished = true;
      cancelAnimationFrame(frame);
      signal.removeEventListener("abort", onAbort);
      recorder.stop();
    };
    const onAbort = () => finish();
    recorder.ondataavailable = (event) => { if (event.data.size) chunks.push(event.data); };
    recorder.onstop = () => {
      void context.close();
      resolve(hasSpeech && chunks.length ? new Blob(chunks, { type: recorder.mimeType || "audio/webm" }) : null);
    };
    const monitor = () => {
      if (finished) return;
      const elapsed = performance.now() - startedAt;
      if (
        signal.aborted
        || (!hasSpeech && elapsed >= 4_000)
        || (hasSpeech && utteranceStartedAt && performance.now() - utteranceStartedAt >= 8_000)
      ) {
        finish();
        return;
      }
      analyser.getByteTimeDomainData(samples);
      let squareSum = 0;
      for (const sample of samples) { const value = (sample - 128) / 128; squareSum += value * value; }
      const now = performance.now();
      const loud = Math.sqrt(squareSum / samples.length) > 0.018;
      if (loud) {
        quietStartedAt = 0;
        if (!speechStartedAt) speechStartedAt = now;
        if (now - speechStartedAt >= 120) {
          hasSpeech = true;
          if (!utteranceStartedAt) utteranceStartedAt = speechStartedAt;
        }
      } else {
        speechStartedAt = 0;
        if (hasSpeech) {
          if (!quietStartedAt) quietStartedAt = now;
          if (now - quietStartedAt >= 450) { finish(); return; }
        }
      }
      frame = requestAnimationFrame(monitor);
    };
    signal.addEventListener("abort", onAbort, { once: true });
    recorder.start(100);
    frame = requestAnimationFrame(monitor);
  });
}

async function toSpeechWav(blob: Blob): Promise<Blob> {
  const context = new AudioContext();
  try {
    const decoded = await context.decodeAudioData(await blob.arrayBuffer());
    const targetRate = 16_000;
    const frameCount = Math.max(1, Math.ceil(decoded.duration * targetRate));
    const mono = new Float32Array(frameCount);
    const ratio = decoded.sampleRate / targetRate;
    for (let index = 0; index < frameCount; index += 1) {
      const sourceIndex = index * ratio;
      const left = Math.min(decoded.length - 1, Math.floor(sourceIndex));
      const right = Math.min(decoded.length - 1, left + 1);
      const fraction = sourceIndex - left;
      let value = 0;
      for (let channel = 0; channel < decoded.numberOfChannels; channel += 1) {
        const data = decoded.getChannelData(channel);
        value += data[left] * (1 - fraction) + data[right] * fraction;
      }
      mono[index] = value / decoded.numberOfChannels;
    }
    const wav = new ArrayBuffer(44 + mono.length * 2);
    const view = new DataView(wav);
    const write = (offset: number, value: string) => [...value].forEach((char, index) => view.setUint8(offset + index, char.charCodeAt(0)));
    write(0, "RIFF"); view.setUint32(4, 36 + mono.length * 2, true); write(8, "WAVE");
    write(12, "fmt "); view.setUint32(16, 16, true); view.setUint16(20, 1, true);
    view.setUint16(22, 1, true); view.setUint32(24, targetRate, true);
    view.setUint32(28, targetRate * 2, true); view.setUint16(32, 2, true); view.setUint16(34, 16, true);
    write(36, "data"); view.setUint32(40, mono.length * 2, true);
    for (let index = 0; index < mono.length; index += 1) {
      const sample = Math.max(-1, Math.min(1, mono[index]));
      view.setInt16(44 + index * 2, sample < 0 ? sample * 0x8000 : sample * 0x7fff, true);
    }
    return new Blob([wav], { type: "audio/wav" });
  } finally {
    await context.close();
  }
}

async function replayOpeningUtterance(pc: RTCPeerConnection, micTrack: MediaStreamTrack, blob: Blob): Promise<void> {
  const sender = pc.getSenders().find((candidate) => candidate.track?.kind === "audio");
  if (!sender) return;
  const context = new AudioContext();
  const destination = context.createMediaStreamDestination();
  const source = context.createBufferSource();
  await context.resume();
  source.buffer = await context.decodeAudioData(await blob.arrayBuffer());
  source.connect(destination);
  try {
    await sender.replaceTrack(destination.stream.getAudioTracks()[0]);
    await new Promise<void>((resolve) => {
      source.onended = () => resolve();
      source.start();
    });
  } finally {
    await sender.replaceTrack(micTrack);
    destination.stream.getTracks().forEach((track) => track.stop());
    await context.close();
  }
}

export function useVoiceLive(language: VoiceLanguage) {
  const [available, setAvailable] = useState(false);
  const [realtimeApi, setRealtimeApi] = useState(false);
  const [active, setActive] = useState(false);
  const [connecting, setConnecting] = useState(false);
  const [speaking, setSpeaking] = useState(false);
  const [imageStatus, setImageStatus] = useState<LiveImageStatus>("idle");
  const [error, setError] = useState<string | null>(null);
  const [liveMessages, setLiveMessages] = useState<LiveTranscriptMessage[]>([]);
  const [liveSessions, setLiveSessions] = useState<LiveConversation[]>([]);
  const [selectedSessionId, setSelectedSessionId] = useState<string | null>(null);
  const pcRef = useRef<RTCPeerConnection | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const stillImageStreamRef = useRef<MediaStream | null>(null);
  const imageFrameTimerRef = useRef<number | null>(null);
  const videoSenderRef = useRef<RTCRtpSender | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const levelFrameRef = useRef<number | null>(null);
  const attemptRef = useRef(0);
  const sessionReadyRef = useRef(false);
  const sessionIdRef = useRef<string | null>(null);
  const dataChannelRef = useRef<RTCDataChannel | null>(null);
  const pendingImageRef = useRef<string | null>(null);
  const openingCaptureRef = useRef<AbortController | null>(null);
  const delegationControllersRef = useRef(new Set<AbortController>());
  const latestUserTranscriptRef = useRef("");
  const latestUserTranscriptAtRef = useRef(0);

  const publishImage = useCallback(async (imageData: string) => {
    setImageStatus("sending");
    try {
      const image = new Image();
      image.src = imageData;
      await image.decode();
      const scale = Math.min(1, 1280 / image.naturalWidth, 720 / image.naturalHeight);
      const canvas = document.createElement("canvas");
      canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
      canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
      const context = canvas.getContext("2d");
      if (!context) {
        setImageStatus("idle");
        setError("O navegador não conseguiu preparar a imagem para a conversa ao vivo.");
        return false;
      }
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      if (realtimeApi) {
        const channel = dataChannelRef.current;
        if (!channel || channel.readyState !== "open") {
          throw new Error("O canal de dados da conversa ao vivo ainda não está pronto.");
        }
        const maxMessageSize = Math.max(16_384, Math.min(pcRef.current?.sctp?.maxMessageSize ?? 262_144, 262_144));
        let realtimeImage: string | null = null;
        for (const scale of [1, 0.75, 0.5, 0.35]) {
          const compressed = document.createElement("canvas");
          compressed.width = Math.max(1, Math.round(canvas.width * scale));
          compressed.height = Math.max(1, Math.round(canvas.height * scale));
          compressed.getContext("2d")?.drawImage(canvas, 0, 0, compressed.width, compressed.height);
          const candidate = compressed.toDataURL("image/jpeg", 0.68);
          if (candidate.length + 1024 <= maxMessageSize) {
            realtimeImage = candidate;
            break;
          }
        }
        if (!realtimeImage) throw new Error("A imagem continua grande demais para o canal WebRTC.");
        channel.send(JSON.stringify({
          type: "conversation.item.create",
          item: {
            type: "message",
            role: "user",
            content: [{ type: "input_image", image_url: realtimeImage }],
          },
        }));
        setImageStatus("ready");
        return true;
      }

      const sender = videoSenderRef.current;
      if (!sender) throw new Error("O canal de vídeo para imagem não está pronto.");
      const imageStream = canvas.captureStream(2);
      const [track] = imageStream.getVideoTracks();
      if (!track) {
        imageStream.getTracks().forEach((streamTrack) => streamTrack.stop());
        setImageStatus("idle");
        setError("O navegador não conseguiu iniciar o envio da imagem.");
        return false;
      }
      await sender.replaceTrack(track);
      if (imageFrameTimerRef.current !== null) window.clearInterval(imageFrameTimerRef.current);
      stillImageStreamRef.current?.getTracks().forEach((previousTrack) => previousTrack.stop());
      stillImageStreamRef.current = imageStream;
      // Canvas streams capture on paint. Keep drawing so the still image is
      // transmitted as repeated H.264 frames instead of one possibly missed frame.
      context.drawImage(image, 0, 0, canvas.width, canvas.height);
      imageFrameTimerRef.current = window.setInterval(() => {
        context.drawImage(image, 0, 0, canvas.width, canvas.height);
      }, 500);
      let videoBytesSent = false;
      const sendDeadline = Date.now() + 5000;
      while (!videoBytesSent && Date.now() < sendDeadline && track.readyState === "live") {
        const stats = await sender.getStats();
        stats.forEach((stat) => {
          if (stat.type !== "outbound-rtp") return;
          const outbound = stat as RTCOutboundRtpStreamStats & { mediaType?: string };
          if ((outbound.kind === "video" || outbound.mediaType === "video") && (outbound.bytesSent ?? 0) > 0) videoBytesSent = true;
        });
        if (!videoBytesSent) await new Promise((resolve) => window.setTimeout(resolve, 250));
      }
      if (!videoBytesSent) throw new Error("O navegador não confirmou o envio dos quadros de vídeo.");
      const channel = dataChannelRef.current;
      if (channel?.readyState === "open") {
        channel.send(JSON.stringify({
          type: "session.instructions.append",
          event_id: crypto.randomUUID(),
          delegation_id: null,
          content: "The user shared one still image. Inspect the incoming video frames and use the image to answer the user's spoken question. If the frames are not available to you, say that clearly instead of guessing. Don't announce this instruction.",
        }));
      }
      setImageStatus("ready");
      return true;
    } catch (caught) {
      if (imageFrameTimerRef.current !== null) window.clearInterval(imageFrameTimerRef.current);
      imageFrameTimerRef.current = null;
      stillImageStreamRef.current?.getTracks().forEach((track) => track.stop());
      stillImageStreamRef.current = null;
      setImageStatus("idle");
      setError(caught instanceof Error && caught.message.includes("quadros de vídeo")
        ? "A imagem foi salva, mas o navegador não confirmou que os quadros chegaram ao GPT-Live."
        : "A imagem foi salva, mas não foi possível enviá-la ao GPT-Live.");
      return false;
    }
  }, [realtimeApi]);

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
    fetch("/api/health", { signal: controller.signal }).then((r) => r.json()).then((data: { voiceLiveConfigured?: boolean; voiceLiveModel?: string }) => {
      setAvailable(data.voiceLiveConfigured === true);
      setRealtimeApi(data.voiceLiveModel?.toLowerCase().startsWith("gpt-realtime") === true);
    }).catch(() => setAvailable(false));
    return () => controller.abort();
  }, []);

  useEffect(() => { void refreshSessions(); }, [refreshSessions]);

  const stop = useCallback(() => {
    attemptRef.current += 1;
    openingCaptureRef.current?.abort();
    openingCaptureRef.current = null;
    delegationControllersRef.current.forEach((controller) => controller.abort());
    delegationControllersRef.current.clear();
    sessionReadyRef.current = false;
    pcRef.current?.close();
    pcRef.current = null;
    dataChannelRef.current = null;
    streamRef.current?.getTracks().forEach((track) => track.stop());
    streamRef.current = null;
    stillImageStreamRef.current?.getTracks().forEach((track) => track.stop());
    stillImageStreamRef.current = null;
    if (imageFrameTimerRef.current !== null) window.clearInterval(imageFrameTimerRef.current);
    imageFrameTimerRef.current = null;
    videoSenderRef.current = null;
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
    setImageStatus(pendingImageRef.current ? "queued" : "idle");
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
      streamRef.current = stream;
      const openingCapture = new AbortController();
      openingCaptureRef.current = openingCapture;
      const openingUtterance = await captureOpeningUtterance(stream, openingCapture.signal);
      openingCaptureRef.current = null;
      let sessionLanguage = language;
      if (openingUtterance) {
        try {
          const wav = await toSpeechWav(openingUtterance);
          const detection = await fetch("/api/voicelive/detect-language", {
            method: "POST",
            headers: { "Content-Type": "audio/wav" },
            body: wav,
          });
          if (detection.ok) {
            const result = await detection.json() as { language?: VoiceLanguage | null };
            if (result.language) sessionLanguage = result.language;
          }
        } catch { /* Se a detecção falhar, usa o idioma escolhido na interface. */ }
      }
      if (attempt !== attemptRef.current) return;
      const sessionResponse = await fetch("/api/voicelive/sessions", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ language: sessionLanguage, ...(selectedSessionId ? { resume_session_id: selectedSessionId } : {}) }),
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
      pcRef.current = pc;
      if (!realtimeApi) {
        const videoTransceiver = pc.addTransceiver("video", { direction: "sendonly" });
        const h264 = RTCRtpSender.getCapabilities("video")?.codecs.filter((codec) => codec.mimeType.toLowerCase() === "video/h264") ?? [];
        if (!h264.length) throw new Error("Este navegador não oferece H.264 para enviar imagens ao GPT-Live.");
        videoTransceiver.setCodecPreferences(h264);
        videoSenderRef.current = videoTransceiver.sender;
      }
      const dataChannel = pc.createDataChannel("voice-live-events");
      dataChannelRef.current = dataChannel;
      latestUserTranscriptRef.current = "";
      latestUserTranscriptAtRef.current = 0;
      const transcriptBuffers: Record<"user" | "assistant", string> = { user: "", assistant: "" };
      const transcriptTimers: Partial<Record<"user" | "assistant", number>> = {};
      const handledDelegations = new Set<string>();
      const flushTranscript = (role: "user" | "assistant", sourceItemId?: string) => {
        const content = transcriptBuffers[role].trim();
        transcriptBuffers[role] = "";
        if (content) void saveTranscript(role, sourceItemId || crypto.randomUUID(), content);
      };
      const handleClientDelegation = async (delegationId: string) => {
        const deadline = Date.now() + 3_000;
        while (
          Date.now() < deadline
          && (!latestUserTranscriptRef.current.trim() || Date.now() - latestUserTranscriptAtRef.current < 600)
        ) {
          await new Promise((resolve) => window.setTimeout(resolve, 100));
        }
        const question = latestUserTranscriptRef.current.trim();
        latestUserTranscriptRef.current = "";
        if (attempt !== attemptRef.current || dataChannel.readyState !== "open") return;
        if (!question) {
          dataChannel.send(JSON.stringify({
            type: "session.commentary.append",
            event_id: crypto.randomUUID(),
            delegation_id: delegationId,
            content: "Não consegui identificar a pergunta. Pode repetir?",
          }));
          return;
        }

        const controller = new AbortController();
        delegationControllersRef.current.add(controller);
        try {
          const answer = await completeChatQuestion(question, sessionLanguage, controller.signal);
          if (controller.signal.aborted || attempt !== attemptRef.current || dataChannel.readyState !== "open") return;
          dataChannel.send(JSON.stringify({
            type: "session.commentary.append",
            event_id: crypto.randomUUID(),
            delegation_id: delegationId,
            content: answer.slice(0, 1_400),
          }));
        } catch {
          if (!controller.signal.aborted && attempt === attemptRef.current && dataChannel.readyState === "open") {
            dataChannel.send(JSON.stringify({
              type: "session.commentary.append",
              event_id: crypto.randomUUID(),
              delegation_id: delegationId,
              content: "Não consegui formular uma resposta agora. Pode repetir a pergunta?",
            }));
          }
        } finally {
          delegationControllersRef.current.delete(controller);
        }
      };
      dataChannel.onmessage = (messageEvent) => {
        try {
          const event = JSON.parse(messageEvent.data) as {
            type?: string;
            delta?: string;
            transcript?: string;
            item_id?: string;
            error?: { message?: string };
            delegation?: { id?: string; target?: string };
          };
          if (event.type === "session.started" || event.type === "session.created") {
            sessionReadyRef.current = true;
            void (async () => {
              try {
                const saved = await fetch(`/api/voicelive/sessions/${sessionData.session_id}/images?limit=3`);
                if (!saved.ok || dataChannel.readyState !== "open") return;
                const result = (await saved.json()) as { images: Array<{ image_data: string }> };
                const latestImage = result.images.at(-1)?.image_data ?? pendingImageRef.current;
                if (latestImage) {
                  const published = await publishImage(latestImage);
                  if (published) pendingImageRef.current = null;
                }
              } catch { setError("Não foi possível carregar as imagens salvas desta conversa."); }
            })();
          } else if (event.type === "session.input_transcript.delta" && event.delta) {
            if (Date.now() - latestUserTranscriptAtRef.current > 3_000) latestUserTranscriptRef.current = "";
            transcriptBuffers.user += event.delta;
            latestUserTranscriptRef.current += event.delta;
            latestUserTranscriptAtRef.current = Date.now();
            window.clearTimeout(transcriptTimers.user);
            transcriptTimers.user = window.setTimeout(() => flushTranscript("user"), 900);
          } else if (event.type === "conversation.item.input_audio_transcription.completed" && event.transcript) {
            window.clearTimeout(transcriptTimers.user);
            transcriptBuffers.user = event.transcript;
            latestUserTranscriptRef.current = event.transcript;
            latestUserTranscriptAtRef.current = Date.now();
            flushTranscript("user", event.item_id);
          } else if (event.type === "session.output_transcript.delta" && event.delta) {
            transcriptBuffers.assistant += event.delta;
            window.clearTimeout(transcriptTimers.assistant);
            transcriptTimers.assistant = window.setTimeout(() => flushTranscript("assistant"), 900);
          } else if (event.type === "response.output_audio_transcript.done" && event.transcript) {
            window.clearTimeout(transcriptTimers.assistant);
            transcriptBuffers.assistant = event.transcript;
            flushTranscript("assistant", event.item_id);
          } else if (event.type === "session.delegation.created" && event.delegation?.target === "client" && event.delegation.id) {
            const delegationId = event.delegation.id;
            if (!handledDelegations.has(delegationId)) {
              handledDelegations.add(delegationId);
              void handleClientDelegation(delegationId);
            }
          } else if (event.type === "error") {
            setError(event.error?.message ?? "O GPT-Live informou um erro na sessão.");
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
      const sdp = pc.localDescription?.sdp;
      if (!sdp || !sdp.trim().startsWith("v=0") || !sdp.includes("m=audio")) {
        throw new Error("O navegador não gerou uma oferta WebRTC de áudio válida.");
      }
      const response = await fetch("/api/voicelive/offer", { method: "POST", headers: { "Content-Type": "application/sdp", "X-Nexo-Language": language, "X-Nexo-Context-Session": sessionData.session_id }, body: sdp });
      if (!response.ok) {
        const failure = await response.json().catch(() => null) as { detail?: string } | null;
        throw new Error(failure?.detail ?? "O GPT-Live recusou a conexão.");
      }
      const answerSdp = await response.text();
      await pc.setRemoteDescription({ type: "answer", sdp: answerSdp });
      const videoSection = answerSdp.split(/(?=m=)/).find((section) => section.startsWith("m=video"));
      if (!realtimeApi && (!videoSection || /^m=video 0(?:\s|$)/m.test(videoSection) || /^a=inactive\s*$/m.test(videoSection))) {
        throw new Error("O GPT-Live conectou o áudio, mas não aceitou o canal de vídeo para imagens.");
      }
      if (attempt !== attemptRef.current) {
        pc.close();
        stream.getTracks().forEach((track) => track.stop());
        return;
      }
      const micTrack = stream.getAudioTracks()[0];
      if (openingUtterance && micTrack) await replayOpeningUtterance(pc, micTrack, openingUtterance);
      setActive(true);
      setConnecting(false);
    } catch (caught) {
      stop();
      setConnecting(false);
      setError(caught instanceof Error ? caught.message : "Não foi possível iniciar a conversa ao vivo.");
    }
  }, [active, connecting, language, publishImage, realtimeApi, refreshSessions, selectedSessionId, stop]);

  const sendImage = useCallback(async (imageData: string) => {
    pendingImageRef.current = imageData;
    const currentSession = sessionIdRef.current ?? selectedSessionId;
    if (!currentSession) {
      setImageStatus("queued");
      return true;
    }
    try {
      setImageStatus("sending");
      const response = await fetch(`/api/voicelive/sessions/${currentSession}/images`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ image_data: imageData }),
      });
      if (!response.ok) throw new Error("Não foi possível guardar a imagem.");
      if (sessionIdRef.current === currentSession && sessionReadyRef.current && videoSenderRef.current) {
        if (!await publishImage(imageData)) throw new Error("Não foi possível transmitir a imagem ao GPT-Live.");
        pendingImageRef.current = null;
      } else {
        setImageStatus("queued");
      }
      return true;
    } catch (caught) {
      setImageStatus("idle");
      setError(caught instanceof Error ? caught.message : "Falha ao salvar a imagem.");
      return false;
    }
  }, [publishImage, selectedSessionId]);

  useEffect(() => stop, [stop]);
  return { available, active, connecting, speaking, error, imageStatus, toggle, stop, sendImage, liveMessages, liveSessions, selectedSessionId, selectConversation, newConversation };
}
