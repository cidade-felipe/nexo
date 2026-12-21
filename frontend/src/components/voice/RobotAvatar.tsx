export type RobotMode = "idle" | "thinking" | "speaking" | "error";

interface RobotAvatarProps {
  mode: RobotMode;
}

const MODE_LABELS: Record<RobotMode, string> = {
  idle: "NEXO em espera",
  thinking: "NEXO processando uma resposta",
  speaking: "NEXO falando",
  error: "NEXO encontrou um erro",
};

export function RobotAvatar({ mode }: RobotAvatarProps) {
  return (
    <div className={`robot-avatar robot-mode-${mode}`} role="img" aria-label={MODE_LABELS[mode]}>
      <div className="robot-aura robot-aura-outer" />
      <div className="robot-aura robot-aura-inner" />
      <svg viewBox="0 0 520 560" aria-hidden="true">
        <defs>
          <linearGradient id="metal" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0" stopColor="#1b3440" />
            <stop offset="0.48" stopColor="#071219" />
            <stop offset="1" stopColor="#254553" />
          </linearGradient>
          <linearGradient id="face" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#102630" />
            <stop offset="1" stopColor="#02070b" />
          </linearGradient>
          <radialGradient id="core" cx="50%" cy="45%" r="55%">
            <stop offset="0" stopColor="#f0fdff" />
            <stop offset="0.28" stopColor="#65e7ff" />
            <stop offset="1" stopColor="#087b9e" stopOpacity="0" />
          </radialGradient>
          <filter id="cyanGlow" x="-80%" y="-80%" width="260%" height="260%">
            <feGaussianBlur stdDeviation="7" result="blur" />
            <feMerge><feMergeNode in="blur" /><feMergeNode in="SourceGraphic" /></feMerge>
          </filter>
        </defs>

        <g className="robot-hud">
          <circle cx="260" cy="245" r="208" className="hud-ring hud-ring-one" />
          <circle cx="260" cy="245" r="183" className="hud-ring hud-ring-two" />
          <path d="M73 245a187 187 0 0 1 50-127M397 118a187 187 0 0 1 50 127" className="hud-arc" />
        </g>

        <g className="robot-body">
          <path d="M106 548c8-80 58-130 126-147h56c68 17 118 67 126 147" fill="url(#metal)" stroke="#315b69" strokeWidth="3" />
          <path d="M135 548c8-51 41-89 91-105l34 43 34-43c50 16 83 54 91 105" fill="#061016" stroke="#183844" strokeWidth="2" />
          <path d="M211 394v59l49 33 49-33v-59" fill="url(#metal)" stroke="#315b69" strokeWidth="3" />
          <path d="M189 463l71 36 71-36" fill="none" stroke="#4bcfe9" strokeOpacity=".35" strokeWidth="2" />
          <circle cx="260" cy="505" r="35" className="core-halo" fill="url(#core)" />
          <circle cx="260" cy="505" r="14" className="robot-core" />
          <path d="M154 526h54M312 526h54" stroke="#2a6878" strokeWidth="5" strokeLinecap="round" />
        </g>

        <g className="robot-head">
          <path d="M165 104l51-42h88l51 42 30 83-18 158-65 62h-84l-65-62-18-158z" fill="url(#metal)" stroke="#416c79" strokeWidth="4" />
          <path d="M182 129l48-35h60l48 35 18 72-16 119-53 48h-54l-53-48-16-119z" fill="url(#face)" stroke="#142f39" strokeWidth="3" />
          <path d="M216 62l15 32h58l15-32M165 104l44 25M355 104l-44 25" fill="none" stroke="#5c8792" strokeWidth="3" />
          <path d="M164 207l-30 20 11 82 28 13M356 207l30 20-11 82-28 13" fill="#102832" stroke="#426c78" strokeWidth="3" />
          <path d="M191 191l54-12-17 42-43-3zM329 191l-54-12 17 42 43-3z" className="eye-socket" />
          <path d="M196 199l38-8-11 19-28-1zM324 199l-38-8 11 19 28-1z" className="robot-eye" filter="url(#cyanGlow)" />
          <path d="M260 210l-18 72 18 12 18-12z" fill="#0b1c23" stroke="#284752" strokeWidth="2" />
          <path d="M215 318l24 14h42l24-14-18 35h-54z" fill="#03080b" stroke="#244852" strokeWidth="2" />
          <g className="robot-mouth" filter="url(#cyanGlow)">
            <rect x="231" y="329" width="5" height="8" rx="2" />
            <rect x="241" y="326" width="5" height="14" rx="2" />
            <rect x="251" y="324" width="5" height="18" rx="2" />
            <rect x="261" y="324" width="5" height="18" rx="2" />
            <rect x="271" y="326" width="5" height="14" rx="2" />
            <rect x="281" y="329" width="5" height="8" rx="2" />
          </g>
          <path d="M199 249h30M291 249h30M190 272h35M295 272h35" stroke="#1d4d5a" strokeWidth="3" strokeLinecap="round" />
        </g>
      </svg>
      <div className="robot-ground" />
    </div>
  );
}
