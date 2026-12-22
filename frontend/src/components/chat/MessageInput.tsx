import { useEffect, useState, type FormEvent } from "react";

interface MessageInputProps {
  onSend: (message: string, imageData?: string) => void | Promise<void>;
  onImageSelected?: (imageData: string) => void;
}

export function MessageInput({ onSend, onImageSelected }: MessageInputProps) {
  const [value, setValue] = useState("");
  const [imageData, setImageData] = useState<string>();
  const [screenLive, setScreenLive] = useState(false);
  const captureScreen = async () => {
    try {
      const response = await fetch("/api/computer/screenshot");
      if (!response.ok) return;
      const payload = (await response.json()) as { dataUrl?: string };
      if (!payload.dataUrl) return;
      setImageData(payload.dataUrl);
      onImageSelected?.(payload.dataUrl);
    } catch {
      // A captura é opcional; falhas não interrompem a conversa.
    }
  };
  useEffect(() => {
    if (!screenLive) return;
    const timer = window.setInterval(() => void captureScreen(), 1000);
    return () => window.clearInterval(timer);
  }, [screenLive]);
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
      <button type="button" className="screen-capture" title={screenLive ? "Parar atualização da tela" : "Acompanhar tela em tempo real"} aria-label={screenLive ? "Parar atualização da tela" : "Acompanhar tela em tempo real"} onClick={() => { setScreenLive((current) => !current); void captureScreen(); }}>{screenLive ? "◉" : "▣"}</button>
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
