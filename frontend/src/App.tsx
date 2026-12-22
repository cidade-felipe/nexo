import { useEffect, useState } from "react";
import { ChatWindow } from "./components/chat/ChatWindow";
import { useChat } from "./hooks/useChat";
import { useTextToSpeech } from "./hooks/useTextToSpeech";
import { useVoiceLive, type VoiceLanguage } from "./hooks/useVoiceLive";
import { isRightToLeft, languageOptions } from "./i18n";

export default function App() {
  const voice = useTextToSpeech();
  const [language, setLanguage] = useState<VoiceLanguage>(() => {
    const saved = localStorage.getItem("nexo:language");
    return languageOptions.some(([code]) => code === saved) ? saved as VoiceLanguage : "pt-BR";
  });
  useEffect(() => {
    localStorage.setItem("nexo:language", language);
    document.documentElement.lang = language;
    document.documentElement.dir = isRightToLeft(language) ? "rtl" : "ltr";
  }, [language]);
  const live = useVoiceLive(language);
  const chat = useChat({
    language,
    onBeforeSend: voice.stop,
    onAssistantComplete: (message) => void voice.speak(message.id, message.content, language),
  });
  return (
    <ChatWindow
      messages={chat.messages}
      isResponding={chat.isResponding}
      isGeneratingImage={chat.isGeneratingImage}
      isGeneratingVideo={chat.isGeneratingVideo}
      onSend={chat.sendMessage}
      onGenerateImage={chat.generateImage}
      onGenerateVideo={chat.generateVideo}
      onStopResponse={chat.stopGeneration}
      voiceAvailable={voice.available}
      voiceEnabled={voice.enabled}
      voiceStatus={voice.status}
      voiceError={voice.error}
      onVoiceToggle={voice.toggle}
      onStopVoice={voice.stop}
      liveAvailable={live.available}
      liveActive={live.active}
      liveConnecting={live.connecting}
      liveSpeaking={live.speaking}
      liveImageStatus={live.imageStatus}
      onLiveToggle={() => void live.toggle()}
      liveMessages={live.liveMessages}
      liveSessions={live.liveSessions}
      selectedLiveSessionId={live.selectedSessionId}
      onSelectLiveConversation={(id) => void live.selectConversation(id)}
      onNewLiveConversation={live.newConversation}
      onImageSelected={(imageData) => { void live.sendImage(imageData); }}
      language={language}
      onLanguageChange={setLanguage}
    />
  );
}
