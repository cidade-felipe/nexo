import { useState, type FormEvent } from "react";

interface MessageInputProps {
  onSend: (message: string) => void | Promise<void>;
}

export function MessageInput({ onSend }: MessageInputProps) {
  const [value, setValue] = useState("");
  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = value.trim();
    if (!text) return;
    setValue("");
    void onSend(text);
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
      <button type="submit" disabled={!value.trim()}>Enviar</button>
    </form>
  );
}
