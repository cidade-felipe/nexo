import { useState, type FormEvent } from "react";

interface MessageInputProps {
  onSend: (message: string, imageData?: string) => void | Promise<void>;
}

export function MessageInput({ onSend }: MessageInputProps) {
  const [value, setValue] = useState("");
  const [imageData, setImageData] = useState<string>();
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = value.trim();
    if (!text) return;
    setValue("");
    void onSend(text, imageData);
    setImageData(undefined);
  };
  return (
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
      <label className="image-attach" title="Anexar imagem">
        <span aria-hidden="true">▧</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file || file.size > 6_000_000) return;
          const reader = new FileReader();
          reader.onload = () => setImageData(String(reader.result));
          reader.readAsDataURL(file);
        }} />
      </label>
      <button type="submit" disabled={!value.trim()}>Enviar</button>
    </form>
  );
}
