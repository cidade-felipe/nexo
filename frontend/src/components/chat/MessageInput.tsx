import { useEffect, useLayoutEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import { actionMenuLabels, getCopy, getImageCopy, getVideoCopy, type VoiceLanguage } from "../../i18n";

interface MessageInputProps {
  onSend: (message: string, imageData?: string) => void | Promise<void>;
  onGenerateImage: (prompt: string, imageData?: string) => Promise<boolean>;
  onGenerateVideo: (prompt: string, imageData?: string) => Promise<boolean>;
  onImageSelected?: (imageData: string) => void;
  language: VoiceLanguage;
  isGeneratingImage: boolean;
  isGeneratingVideo: boolean;
}

export function MessageInput({ onSend, onGenerateImage, onGenerateVideo, onImageSelected, language, isGeneratingImage, isGeneratingVideo }: MessageInputProps) {
  const copy = getCopy(language);
  const imageCopy = getImageCopy(language);
  const videoCopy = getVideoCopy(language);
  const menuLabel = actionMenuLabels[language];
  const isGenerating = isGeneratingImage || isGeneratingVideo;
  const [value, setValue] = useState("");
  const [imageData, setImageData] = useState<string>();
  const [actionsOpen, setActionsOpen] = useState(false);
  const actionsRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const textareaRef = useRef<HTMLTextAreaElement>(null);

  useLayoutEffect(() => {
    const textarea = textareaRef.current;
    if (!textarea) return;
    textarea.style.height = "auto";
    const maxHeight = 180;
    textarea.style.height = `${Math.min(textarea.scrollHeight, maxHeight)}px`;
    textarea.style.overflowY = textarea.scrollHeight > maxHeight ? "auto" : "hidden";
  }, [value]);

  useEffect(() => {
    if (!actionsOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!actionsRef.current?.contains(event.target as Node)) setActionsOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActionsOpen(false);
    };
    document.addEventListener("pointerdown", closeOnOutsideClick);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutsideClick);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [actionsOpen]);

  const submit = (event: FormEvent) => {
    event.preventDefault();
    const text = value.trim();
    if (!text) return;
    setValue("");
    void onSend(text, imageData);
    setImageData(undefined);
  };

  const createImage = async () => {
    if (isGenerating) return;
    if (!value.trim()) {
      setActionsOpen(false);
      textareaRef.current?.focus();
      return;
    }
    if (await onGenerateImage(value, imageData)) {
      setValue("");
      setImageData(undefined);
      setActionsOpen(false);
    }
  };

  const createVideo = async () => {
    if (isGenerating) return;
    if (!value.trim()) {
      setActionsOpen(false);
      textareaRef.current?.focus();
      return;
    }
    if (await onGenerateVideo(value, imageData)) {
      setValue("");
      setImageData(undefined);
      setActionsOpen(false);
    }
  };

  const handleFileSelected = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = "";
    if (!file || file.size > 6_000_000) return;
    const reader = new FileReader();
    reader.onload = () => {
      const data = String(reader.result);
      setImageData(data);
      onImageSelected?.(data);
    };
    reader.readAsDataURL(file);
    setActionsOpen(false);
  };

  return (
    <div className="message-composer">
      {imageData && (
        <div className="image-preview" role="status">
          <img src={imageData} alt={copy.imageAlt} />
          <span>{copy.imageAttached}</span>
          <button type="button" aria-label={copy.removeImage} onClick={() => setImageData(undefined)}>×</button>
        </div>
      )}
      <form className="message-input" onSubmit={submit}>
        <label className="sr-only" htmlFor="message">{copy.messageLabel}</label>
        <textarea
          ref={textareaRef}
          id="message"
          value={value}
          rows={1}
          placeholder={copy.placeholder}
          onChange={(event) => setValue(event.target.value)}
          onKeyDown={(event) => {
            if (event.key === "Enter" && !event.shiftKey) {
              event.preventDefault();
              if (value.trim()) event.currentTarget.form?.requestSubmit();
            }
          }}
        />
        <div className="composer-actions" ref={actionsRef}>
          <button
            type="button"
            className="composer-actions-trigger"
            aria-label={menuLabel}
            aria-expanded={actionsOpen}
            title={menuLabel}
            onClick={() => setActionsOpen((open) => !open)}
          >
            <span aria-hidden="true">＋</span>
          </button>
          {actionsOpen && (
            <div className="composer-actions-menu" role="group" aria-label={menuLabel}>
              <button type="button" className="composer-action-item" onClick={() => fileInputRef.current?.click()}>
                <span className="composer-action-icon" aria-hidden="true">↥</span>
                <span>{copy.attachImage}</span>
              </button>
              <input
                ref={fileInputRef}
                className="composer-file-input"
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleFileSelected}
              />
              <button type="button" className="composer-action-item" disabled={isGenerating} onClick={() => void createImage()}>
                <span className="composer-action-icon" aria-hidden="true">✦</span>
                <span>{imageData ? imageCopy.editImage : imageCopy.createImage}</span>
              </button>
              <button type="button" className="composer-action-item" disabled={isGenerating} onClick={() => void createVideo()}>
                <span className="composer-action-icon" aria-hidden="true">▣</span>
                <span>{videoCopy.createVideo}</span>
              </button>
            </div>
          )}
        </div>
        <button type="submit" disabled={!value.trim() || isGenerating}>{copy.send}</button>
      </form>
    </div>
  );
}
