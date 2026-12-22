import { useState } from "react";
import { ChatWindow } from "./components/chat/ChatWindow";
import { useChat } from "./hooks/useChat";
import { useTextToSpeech } from "./hooks/useTextToSpeech";
import { useVoiceLive, type VoiceLanguage } from "./hooks/useVoiceLive";

export default function App() {
  const voice = useTextToSpeech();
  const [language, setLanguage] = useState<VoiceLanguage>("pt-BR");
  const live = useVoiceLive(language);
  const chat = useChat({
    onBeforeSend: voice.stop,
    onAssistantComplete: (message) => void voice.speak(message.id, message.content),
  });
  return (
    <ChatWindow
      messages={chat.messages}
      isResponding={chat.isResponding}
      onSend={chat.sendMessage}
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
