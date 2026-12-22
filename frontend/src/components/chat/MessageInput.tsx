import { useState, type FormEvent } from "react";
import { getCopy, getImageCopy, getVideoCopy, type VoiceLanguage } from "../../i18n";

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
  const isGenerating = isGeneratingImage || isGeneratingVideo;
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
  const createImage = async () => {
    if (!value.trim() || isGenerating) return;
    if (await onGenerateImage(value, imageData)) {
      setValue("");
      setImageData(undefined);
    }
  };
  const createVideo = async () => {
    if (!value.trim() || isGenerating) return;
    if (await onGenerateVideo(value, imageData)) {
      setValue("");
      setImageData(undefined);
    }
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
        id="message"
        value={value}
        rows={1}
        placeholder={copy.placeholder}
        onChange={(event) => setValue(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter" && !event.shiftKey) {
            event.preventDefault();
            event.currentTarget.form?.requestSubmit();
          }
        }}
      />
      <label className="image-attach" title={copy.attachImage}>
        <span aria-hidden="true">▧</span>
        <input type="file" accept="image/png,image/jpeg,image/webp" onChange={(event) => {
          const file = event.target.files?.[0];
          if (!file || file.size > 6_000_000) return;
          const reader = new FileReader();
          reader.onload = () => {
            const data = String(reader.result);
            setImageData(data);
            onImageSelected?.(data);
          };
          reader.readAsDataURL(file);
        }} />
      </label>
      <button type="button" className="image-generate-button" title={imageData ? imageCopy.editImage : imageCopy.createImage} aria-label={imageData ? imageCopy.editImage : imageCopy.createImage} disabled={!value.trim() || isGenerating} onClick={() => void createImage()}><span aria-hidden="true">{imageData ? "✎" : "✦"}</span></button>
      <button type="button" className="video-generate-button" title={videoCopy.createVideo} aria-label={videoCopy.createVideo} disabled={!value.trim() || isGenerating} onClick={() => void createVideo()}><span aria-hidden="true">▶</span></button>
      <button type="submit" disabled={!value.trim() || isGenerating}>{copy.send}</button>
    </form>
    </div>
  );
}
