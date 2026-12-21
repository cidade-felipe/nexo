interface VoiceToggleProps {
  enabled: boolean;
  onToggle: () => void;
}

export function VoiceToggle({ enabled, onToggle }: VoiceToggleProps) {
  return (
    <button
      type="button"
      className={`voice-toggle ${enabled ? "is-active" : ""}`}
      aria-label={enabled ? "Desativar leitura em voz alta" : "Ativar leitura em voz alta"}
      aria-pressed={enabled}
      onClick={onToggle}
    >
      <span aria-hidden="true">{enabled ? "◉" : "○"}</span>
      Voz {enabled ? "ativada" : "desativada"}
    </button>
  );
}
