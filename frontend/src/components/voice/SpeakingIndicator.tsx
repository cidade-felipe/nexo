import type { TTSStatus } from "../../types/tts";

interface SpeakingIndicatorProps {
  status: TTSStatus;
  error: string | null;
  onStop: () => void;
}

export function SpeakingIndicator({ status, error, onStop }: SpeakingIndicatorProps) {
  if (status === "disabled" || status === "idle") return null;
  if (status === "error") return <p className="voice-error" role="status">{error}</p>;
  return (
    <div className="speaking-indicator" role="status" aria-live="polite">
      <span className="pulse" aria-hidden="true" />
      {status === "generating" ? "Gerando áudio…" : "NEXO está falando…"}
      <button type="button" onClick={onStop}>Parar</button>
    </div>
  );
}
