import type { TTSStatus } from "../../types/tts";
import { getCopy, type VoiceLanguage } from "../../i18n";

interface SpeakingIndicatorProps {
  status: TTSStatus;
  error: string | null;
  onStop: () => void;
  language: VoiceLanguage;
}

export function SpeakingIndicator({ status, error, onStop, language }: SpeakingIndicatorProps) {
  const copy = getCopy(language);
  if (status === "disabled" || status === "idle") return null;
  if (status === "error") return <p className="voice-error" role="status">{language === "pt-BR" && error ? error : copy.voiceError}</p>;
  return (
    <div className="speaking-indicator" role="status" aria-live="polite">
      <span className="pulse" aria-hidden="true" />
      {status === "generating" ? copy.generatingAudio : copy.speaking}
      <button type="button" onClick={onStop}>{copy.stop}</button>
    </div>
  );
}
