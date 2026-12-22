import { useState, type FormEvent } from "react";
import { getCopy, getImageCopy, type VoiceLanguage } from "../../i18n";

interface MessageInputProps {
  onSend: (message: string, imageData?: string) => void | Promise<void>;
  onGenerateImage: (prompt: string, imageData?: string) => Promise<boolean>;
  onImageSelected?: (imageData: string) => void;
  language: VoiceLanguage;
  isGeneratingImage: boolean;
}

export function MessageInput({ onSend, onGenerateImage, onImageSelected, language, isGeneratingImage }: MessageInputProps) {
  const copy = getCopy(language);
  const imageCopy = getImageCopy(language);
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
    if (!value.trim() || isGeneratingImage) return;
    if (await onGenerateImage(value, imageData)) {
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
      <button type="button" className="image-generate-button" title={imageData ? imageCopy.editImage : imageCopy.createImage} aria-label={imageData ? imageCopy.editImage : imageCopy.createImage} disabled={!value.trim() || isGeneratingImage} onClick={() => void createImage()}><span aria-hidden="true">{imageData ? "✎" : "✦"}</span></button>
      <button type="submit" disabled={!value.trim() || isGeneratingImage}>{copy.send}</button>
    </form>
    </div>
  );
}
