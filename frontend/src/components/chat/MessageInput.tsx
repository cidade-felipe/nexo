import { useEffect, useRef, useState, type FormEvent } from "react";

interface MessageInputProps {
  onSend: (message: string, imageData?: string) => void | Promise<void>;
  onImageSelected?: (imageData: string) => void;
}

export function MessageInput({ onSend, onImageSelected }: MessageInputProps) {
  const [value, setValue] = useState("");
  const [imageData, setImageData] = useState<string>();
  const [screenLive, setScreenLive] = useState(false);
  const [captureError, setCaptureError] = useState("");
  const screenStream = useRef<MediaStream | undefined>(undefined);
  const screenTimer = useRef<number | undefined>(undefined);
  const stopScreen = () => {
    if (screenTimer.current !== undefined) window.clearInterval(screenTimer.current);
    screenTimer.current = undefined;
    screenStream.current?.getTracks().forEach((track) => track.stop());
    screenStream.current = undefined;
    setScreenLive(false);
  };
  const captureFrame = (video: HTMLVideoElement) => {
    if (!video.videoWidth || !video.videoHeight) return;
    const scale = Math.min(1, 1920 / video.videoWidth, 1080 / video.videoHeight);
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    canvas.getContext("2d")?.drawImage(video, 0, 0, canvas.width, canvas.height);
    const data = canvas.toDataURL("image/jpeg", 0.75);
    setImageData(data);
    onImageSelected?.(data);
  };
  const startScreen = async () => {
    try {
      setCaptureError("");
      const stream = await navigator.mediaDevices.getDisplayMedia({ video: { frameRate: 1 }, audio: false });
      screenStream.current = stream;
      const video = document.createElement("video");
      video.srcObject = stream;
      await video.play();
      captureFrame(video);
      screenTimer.current = window.setInterval(() => captureFrame(video), 1000);
      stream.getVideoTracks()[0].addEventListener("ended", stopScreen, { once: true });
      setScreenLive(true);
    } catch (error) {
      setCaptureError(error instanceof Error ? error.message : "Não foi possível compartilhar a tela.");
    }
  };
  useEffect(() => {
    return () => {
      if (screenTimer.current !== undefined) window.clearInterval(screenTimer.current);
      screenStream.current?.getTracks().forEach((track) => track.stop());
    };
  }, []);
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = value.trim();
    if (!text) return;
    setValue("");
    void onSend(text, imageData);
    setImageData(undefined);
  };
  return (
    <div className="message-composer">
      {captureError && <div className="capture-error" role="status">Captura de tela indisponível: {captureError}</div>}
      {imageData && (
        <div className="image-preview" role="status">
          <img src={imageData} alt="Miniatura da imagem anexada" />
          <span>Imagem anexada</span>
          <button type="button" aria-label="Remover imagem anexada" onClick={() => setImageData(undefined)}>×</button>
        </div>
      )}
    <form className="message-input" onSubmit={submit}>
      <label className="sr-only" htmlFor="message">Mensagem para o NEXO</label>
      <textarea
        id="message"
        value={value}
        rows={1}
        placeholder="Pergunte algo ao NEXO…"
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <button type="button" className="screen-capture" title={screenLive ? "Parar compartilhamento da tela" : "Compartilhar tela com o NEXO"} aria-label={screenLive ? "Parar compartilhamento da tela" : "Compartilhar tela com o NEXO"} onClick={() => { if (screenLive) stopScreen(); else void startScreen(); }}>{screenLive ? "◉" : "▣"}</button>
      <label className="image-attach" title="Anexar imagem">
        <span aria-hidden="true">▧</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file || file.size > 6_000_000) return;
          const reader = new FileReader();
          reader.onload = () => {
            const data = String(reader.result);
            setImageData(data);
            onImageSelected?.(data);
          };
          reader.readAsDataURL(file);
        }} />
      </label>
      <button type="submit" disabled={!value.trim()}>Enviar</button>
    </form>
    </div>
  );
}
