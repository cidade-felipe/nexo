import { getCopy, type VoiceLanguage } from "../../i18n";

interface VoiceToggleProps {
  available: boolean;
  enabled: boolean;
  onToggle: () => void;
  language: VoiceLanguage;
}

export function VoiceToggle({ available, enabled, onToggle, language }: VoiceToggleProps) {
  const copy = getCopy(language);
  const label = !available
    ? copy.voiceUnavailable
    : enabled
      ? copy.disableVoice
      : copy.enableVoice;
  return (
    <button
      type="button"
      className={`voice-toggle ${enabled ? "is-active" : ""}`}
      aria-label={label}
      aria-pressed={enabled}
      disabled={!available}
      onClick={onToggle}
    >
      <span aria-hidden="true">{enabled ? "◉" : "○"}</span>
      <span className="voice-label">{available ? enabled ? copy.voiceOn : copy.voiceOff : copy.voiceUnavailable}</span>
    </button>
  );
}
