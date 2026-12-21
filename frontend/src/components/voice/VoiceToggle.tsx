interface VoiceToggleProps {
  available: boolean;
  enabled: boolean;
  onToggle: () => void;
}

export function VoiceToggle({ available, enabled, onToggle }: VoiceToggleProps) {
  const label = !available
    ? "Voz indisponível"
    : enabled
      ? "Desativar leitura em voz alta"
      : "Ativar leitura em voz alta";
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
      <span className="voice-label">{available ? `Voz ${enabled ? "ativada" : "desativada"}` : "Voz indisponível"}</span>
    </button>
  );
}
