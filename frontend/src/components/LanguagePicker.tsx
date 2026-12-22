import { useEffect, useRef, useState } from "react";

import { languageOptions, type VoiceLanguage } from "../i18n";

interface LanguagePickerProps {
  value: VoiceLanguage;
  disabled: boolean;
  label: string;
  onChange: (language: VoiceLanguage) => void;
}

function FlagIcon({ language }: { language: VoiceLanguage }) {
  const country = language.slice(-2);
  return (
    <svg className="language-flag" viewBox="0 0 24 16" aria-hidden="true">
      {country === "BR" && <><rect width="24" height="16" fill="#169b62" /><path d="M12 2 22 8 12 14 2 8Z" fill="#ffdf00" /><circle cx="12" cy="8" r="3.6" fill="#002776" /><path d="M8.7 7.1c2.1-.7 4.4-.4 6.2.4" fill="none" stroke="#fff" strokeWidth=".65" /></>}
      {country === "US" && <>{Array.from({ length: 7 }, (_, index) => <rect key={index} y={index * 2.46} width="24" height="1.23" fill="#b22234" />)}<rect width="10.5" height="8.6" fill="#3c3b6e" />{[2, 5, 8].map((x) => [1.6, 4.2, 6.8].map((y) => <circle key={`${x}-${y}`} cx={x} cy={y} r=".42" fill="#fff" />))}</>}
      {country === "ES" && <><rect width="24" height="16" fill="#aa151b" /><rect y="4" width="24" height="8" fill="#f1bf00" /></>}
      {country === "FR" && <><rect width="8" height="16" fill="#002395" /><rect x="8" width="8" height="16" fill="#fff" /><rect x="16" width="8" height="16" fill="#ed2939" /></>}
      {country === "DE" && <><rect width="24" height="5.34" fill="#111" /><rect y="5.33" width="24" height="5.34" fill="#d00" /><rect y="10.66" width="24" height="5.34" fill="#ffce00" /></>}
      {country === "JP" && <><rect width="24" height="16" fill="#fff" /><circle cx="12" cy="8" r="4.5" fill="#bc002d" /></>}
      {country === "CN" && <><rect width="24" height="16" fill="#de2910" /><path d="m5 2 1 2.5 2.6.1-2 1.6.7 2.5L5 7.3 2.7 8.7l.7-2.5-2-1.6L4 4.5Z" fill="#ffde00" /><circle cx="10.2" cy="3" r=".65" fill="#ffde00" /><circle cx="12" cy="5" r=".65" fill="#ffde00" /><circle cx="11.8" cy="8" r=".65" fill="#ffde00" /><circle cx="9.8" cy="10" r=".65" fill="#ffde00" /></>}
      {country === "KR" && <><rect width="24" height="16" fill="#fff" /><path d="M12 3.2a4.8 4.8 0 0 1 0 9.6 2.4 2.4 0 0 0 0-4.8 2.4 2.4 0 0 1 0-4.8Z" fill="#cd2e3a" /><path d="M12 12.8a4.8 4.8 0 0 1 0-9.6 2.4 2.4 0 0 0 0 4.8 2.4 2.4 0 0 1 0 4.8Z" fill="#0047a0" /><path d="m3 3 4 2M2.5 5 6.5 7M17.5 9l4 2m-4.5 0 4 2" stroke="#111" strokeWidth="1.2" /></>}
      {country === "TR" && <><rect width="24" height="16" fill="#e30a17" /><circle cx="9" cy="8" r="4.2" fill="#fff" /><circle cx="10.3" cy="8" r="3.35" fill="#e30a17" /><path d="m15.1 5.2.8 1.7 1.9.2-1.4 1.3.4 1.9-1.7-1-1.7 1 .4-1.9-1.4-1.3 1.9-.2Z" fill="#fff" /></>}
      {country === "EG" && <><rect width="24" height="5.34" fill="#ce1126" /><rect y="5.33" width="24" height="5.34" fill="#fff" /><rect y="10.66" width="24" height="5.34" fill="#111" /><path d="M10.4 6.5h3.2l.6 1.3-.6 1.5h-3.2l-.6-1.5Z" fill="#c09300" /><path d="M9.8 7 8.8 6v3l1-.5m4.4-1.5 1-1v3l-1-.5" fill="none" stroke="#c09300" strokeWidth=".6" /></>}
      <rect x=".4" y=".4" width="23.2" height="15.2" rx="1.8" fill="none" stroke="rgba(210,245,250,.5)" strokeWidth=".8" />
    </svg>
  );
}

export function LanguagePicker({ value, disabled, label, onChange }: LanguagePickerProps) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const currentName = languageOptions.find(([code]) => code === value)?.[1] ?? value;

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (event.target instanceof Node && !rootRef.current?.contains(event.target)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  return (
    <div className="language-picker" ref={rootRef}>
      <button ref={triggerRef} type="button" className="language-trigger" disabled={disabled} aria-label={`${label}: ${currentName}`} aria-haspopup="listbox" aria-expanded={open} onClick={() => setOpen((current) => !current)}>
        <FlagIcon language={value} /><span>{value}</span><i aria-hidden="true" />
      </button>
      {open && <div className="language-options" role="listbox" aria-label={label}>
        {languageOptions.map(([code, name]) => <button key={code} type="button" role="option" aria-selected={value === code} className={value === code ? "is-selected" : ""} onClick={() => { onChange(code); setOpen(false); }}>
          <FlagIcon language={code} /><span>{name}</span><small>{code}</small>
        </button>)}
      </div>}
    </div>
  );
}
