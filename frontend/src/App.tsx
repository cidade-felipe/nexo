import { ChatWindow } from "./components/chat/ChatWindow";
import { useChat } from "./hooks/useChat";
import { useTextToSpeech } from "./hooks/useTextToSpeech";

export default function App() {
  const voice = useTextToSpeech();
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
    />
  );
}
