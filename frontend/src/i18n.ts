export const languageOptions = [
  ["pt-BR", "Português"],
  ["en-US", "English"],
  ["es-ES", "Español"],
  ["fr-FR", "Français"],
  ["de-DE", "Deutsch"],
  ["ja-JP", "日本語"],
  ["zh-CN", "中文"],
  ["ko-KR", "한국어"],
  ["tr-TR", "Türkçe"],
  ["ar-EG", "العربية"],
] as const;

export type VoiceLanguage = (typeof languageOptions)[number][0];

export const actionMenuLabels: Record<VoiceLanguage, string> = {
  "pt-BR": "Mais ações",
  "en-US": "More actions",
  "es-ES": "Más acciones",
  "fr-FR": "Plus d’actions",
  "de-DE": "Weitere Aktionen",
  "ja-JP": "その他の操作",
  "zh-CN": "更多操作",
  "ko-KR": "추가 작업",
  "tr-TR": "Diğer işlemler",
  "ar-EG": "إجراءات أخرى",
};

const translations = {
  "pt-BR": {
    language: "Idioma da interface e da conversa", eyebrow: "ASSISTENTE COGNITIVO", online: "SISTEMAS ONLINE", transmitting: "TRANSMITINDO", processing: "PROCESSANDO", attention: "ATENÇÃO NECESSÁRIA",
    voiceUnavailable: "Voz indisponível", voiceError: "Não foi possível gerar o áudio agora.", enableVoice: "Ativar leitura em voz alta", disableVoice: "Desativar leitura em voz alta", voiceOn: "Voz ativada", voiceOff: "Voz desativada",
    liveConnecting: "Fale uma frase para escolher a voz…", liveOn: "Ao vivo", liveOff: "Conversa ao vivo", core: "NÚCLEO", session: "SESSÃO", local: "LOCAL", voice: "VOZ", active: "ATIVA", standby: "STANDBY", response: "RESPOSTA", ready: "PRONTA", you: "VOCÊ", thinking: "Pensando…", requestProcessing: "Analisando sua solicitação…", welcome: "Sistemas online. Como posso ajudar?", responseProgress: "Resposta em andamento", stopProcessing: "Interromper processamento",
    suggestions: "Sugestões de conversa", organizeDay: "Organizar meu dia", explainTopic: "Explicar um tema", analyzeDecision: "Analisar uma decisão", imageQueued: "Imagem aguardando conexão ao vivo", imageSending: "Enviando imagem para o NEXO…", imageReady: "Imagem enviada. Pergunte sobre ela na conversa ao vivo.", chatInterrupted: "Resposta interrompida.", chatConnectionEnded: "A conexão terminou antes da resposta ser concluída.", chatUnavailable: "Não foi possível conectar ao NEXO.",
    history: "Conversas e memória", newLive: "Nova conversa ao vivo", savedLive: "Conversas ao vivo salvas", noInteractions: "Nenhuma interação registrada.", user: "Você", imageAlt: "Miniatura da imagem anexada", imageAttached: "Imagem anexada", removeImage: "Remover imagem anexada", messageLabel: "Mensagem para o NEXO", placeholder: "Pergunte algo ao NEXO…", attachImage: "Anexar imagem", send: "Enviar", generatingAudio: "Gerando áudio…", speaking: "NEXO está falando…", stop: "Parar",
  },
  "en-US": {
    language: "Interface and conversation language", eyebrow: "COGNITIVE ASSISTANT", online: "SYSTEMS ONLINE", transmitting: "SPEAKING", processing: "PROCESSING", attention: "ATTENTION REQUIRED",
    voiceUnavailable: "Voice unavailable", voiceError: "Audio could not be generated right now.", enableVoice: "Turn on text-to-speech", disableVoice: "Turn off text-to-speech", voiceOn: "Voice on", voiceOff: "Voice off",
    liveConnecting: "Say a phrase to choose the voice…", liveOn: "Live", liveOff: "Live conversation", core: "CORE", session: "SESSION", local: "LOCAL", voice: "VOICE", active: "ACTIVE", standby: "STANDBY", response: "RESPONSE", ready: "READY", you: "YOU", thinking: "Thinking…", requestProcessing: "Working on your request…", welcome: "Systems online. How can I help?", responseProgress: "Response in progress", stopProcessing: "Stop response",
    suggestions: "Conversation suggestions", organizeDay: "Plan my day", explainTopic: "Explain a topic", analyzeDecision: "Review a decision", imageQueued: "Image waiting for live connection", imageSending: "Sending image to NEXO…", imageReady: "Image sent. Ask about it in the live conversation.", chatInterrupted: "Response interrupted.", chatConnectionEnded: "The connection ended before the response was complete.", chatUnavailable: "Could not connect to NEXO.",
    history: "Conversations and memory", newLive: "New live conversation", savedLive: "Saved live conversations", noInteractions: "No interactions yet.", user: "You", imageAlt: "Attached image thumbnail", imageAttached: "Image attached", removeImage: "Remove attached image", messageLabel: "Message for NEXO", placeholder: "Ask NEXO something…", attachImage: "Attach image", send: "Send", generatingAudio: "Generating audio…", speaking: "NEXO is speaking…", stop: "Stop",
  },
  "es-ES": {
    language: "Idioma de la interfaz y la conversación", eyebrow: "ASISTENTE COGNITIVO", online: "SISTEMAS EN LÍNEA", transmitting: "HABLANDO", processing: "PROCESANDO", attention: "ATENCIÓN NECESARIA",
    voiceUnavailable: "Voz no disponible", voiceError: "No se pudo generar el audio ahora.", enableVoice: "Activar lectura en voz alta", disableVoice: "Desactivar lectura en voz alta", voiceOn: "Voz activada", voiceOff: "Voz desactivada",
    liveConnecting: "Di una frase para elegir la voz…", liveOn: "En directo", liveOff: "Conversación en directo", core: "NÚCLEO", session: "SESIÓN", local: "LOCAL", voice: "VOZ", active: "ACTIVA", standby: "EN ESPERA", response: "RESPUESTA", ready: "LISTA", you: "TÚ", thinking: "Pensando…", requestProcessing: "Analizando tu solicitud…", welcome: "Sistemas en línea. ¿En qué puedo ayudarte?", responseProgress: "Respuesta en curso", stopProcessing: "Detener respuesta",
    suggestions: "Sugerencias de conversación", organizeDay: "Organizar mi día", explainTopic: "Explicar un tema", analyzeDecision: "Analizar una decisión", imageQueued: "Imagen en espera de conexión en directo", imageSending: "Enviando imagen a NEXO…", imageReady: "Imagen enviada. Pregunta sobre ella en la conversación en directo.", chatInterrupted: "Respuesta interrumpida.", chatConnectionEnded: "La conexión terminó antes de completar la respuesta.", chatUnavailable: "No se pudo conectar con NEXO.",
    history: "Conversaciones y memoria", newLive: "Nueva conversación en directo", savedLive: "Conversaciones guardadas", noInteractions: "Todavía no hay interacciones.", user: "Tú", imageAlt: "Miniatura de la imagen adjunta", imageAttached: "Imagen adjunta", removeImage: "Eliminar imagen adjunta", messageLabel: "Mensaje para NEXO", placeholder: "Pregúntale algo a NEXO…", attachImage: "Adjuntar imagen", send: "Enviar", generatingAudio: "Generando audio…", speaking: "NEXO está hablando…", stop: "Detener",
  },
  "fr-FR": {
    language: "Langue de l’interface et de la conversation", eyebrow: "ASSISTANT COGNITIF", online: "SYSTÈMES EN LIGNE", transmitting: "EN TRAIN DE PARLER", processing: "TRAITEMENT", attention: "ATTENTION REQUISE",
    voiceUnavailable: "Voix indisponible", voiceError: "Impossible de générer l’audio pour le moment.", enableVoice: "Activer la lecture audio", disableVoice: "Désactiver la lecture audio", voiceOn: "Voix activée", voiceOff: "Voix désactivée",
    liveConnecting: "Dites une phrase pour choisir la voix…", liveOn: "En direct", liveOff: "Conversation en direct", core: "NOYAU", session: "SESSION", local: "LOCALE", voice: "VOIX", active: "ACTIVE", standby: "EN ATTENTE", response: "RÉPONSE", ready: "PRÊTE", you: "VOUS", thinking: "Réflexion…", requestProcessing: "Analyse de votre demande…", welcome: "Systèmes en ligne. Comment puis-je vous aider ?", responseProgress: "Réponse en cours", stopProcessing: "Arrêter la réponse",
    suggestions: "Suggestions de conversation", organizeDay: "Organiser ma journée", explainTopic: "Expliquer un sujet", analyzeDecision: "Analyser une décision", imageQueued: "Image en attente de connexion", imageSending: "Envoi de l’image à NEXO…", imageReady: "Image envoyée. Posez une question à son sujet en direct.", chatInterrupted: "Réponse interrompue.", chatConnectionEnded: "La connexion s’est terminée avant la fin de la réponse.", chatUnavailable: "Impossible de se connecter à NEXO.",
    history: "Conversations et mémoire", newLive: "Nouvelle conversation en direct", savedLive: "Conversations enregistrées", noInteractions: "Aucune interaction pour le moment.", user: "Vous", imageAlt: "Miniature de l’image jointe", imageAttached: "Image jointe", removeImage: "Supprimer l’image jointe", messageLabel: "Message pour NEXO", placeholder: "Posez une question à NEXO…", attachImage: "Joindre une image", send: "Envoyer", generatingAudio: "Génération audio…", speaking: "NEXO parle…", stop: "Arrêter",
  },
  "de-DE": {
    language: "Sprache der Oberfläche und des Gesprächs", eyebrow: "KOGNITIVER ASSISTENT", online: "SYSTEME ONLINE", transmitting: "SPRICHT", processing: "VERARBEITUNG", attention: "ACHTUNG ERFORDERLICH",
    voiceUnavailable: "Sprachausgabe nicht verfügbar", voiceError: "Audio kann gerade nicht erstellt werden.", enableVoice: "Sprachausgabe aktivieren", disableVoice: "Sprachausgabe deaktivieren", voiceOn: "Sprache aktiviert", voiceOff: "Sprache deaktiviert",
    liveConnecting: "Sag einen Satz, um die Stimme zu wählen…", liveOn: "Live", liveOff: "Livegespräch", core: "KERN", session: "SITZUNG", local: "LOKAL", voice: "SPRACHE", active: "AKTIV", standby: "BEREIT", response: "ANTWORT", ready: "BEREIT", you: "DU", thinking: "Denke nach…", requestProcessing: "Anfrage wird bearbeitet…", welcome: "Systeme online. Wie kann ich helfen?", responseProgress: "Antwort wird erstellt", stopProcessing: "Antwort abbrechen",
    suggestions: "Gesprächsvorschläge", organizeDay: "Meinen Tag planen", explainTopic: "Ein Thema erklären", analyzeDecision: "Eine Entscheidung prüfen", imageQueued: "Bild wartet auf Live-Verbindung", imageSending: "Bild wird an NEXO gesendet…", imageReady: "Bild gesendet. Frage im Livegespräch danach.", chatInterrupted: "Antwort unterbrochen.", chatConnectionEnded: "Die Verbindung endete, bevor die Antwort fertig war.", chatUnavailable: "Verbindung zu NEXO nicht möglich.",
    history: "Gespräche und Verlauf", newLive: "Neues Livegespräch", savedLive: "Gespeicherte Livegespräche", noInteractions: "Noch keine Interaktionen.", user: "Du", imageAlt: "Vorschaubild des Anhangs", imageAttached: "Bild angehängt", removeImage: "Bildanhang entfernen", messageLabel: "Nachricht an NEXO", placeholder: "Frag NEXO etwas…", attachImage: "Bild anhängen", send: "Senden", generatingAudio: "Audio wird erstellt…", speaking: "NEXO spricht…", stop: "Stoppen",
  },
  "ja-JP": {
    language: "画面と会話の言語", eyebrow: "コグニティブアシスタント", online: "システムオンライン", transmitting: "発話中", processing: "処理中", attention: "確認が必要です",
    voiceUnavailable: "音声を利用できません", voiceError: "現在、音声を生成できません。", enableVoice: "読み上げをオンにする", disableVoice: "読み上げをオフにする", voiceOn: "音声オン", voiceOff: "音声オフ",
    liveConnecting: "声を選ぶために話してください…", liveOn: "ライブ中", liveOff: "ライブ会話", core: "コア", session: "セッション", local: "ローカル", voice: "音声", active: "有効", standby: "待機中", response: "応答", ready: "準備完了", you: "あなた", thinking: "考え中…", requestProcessing: "リクエストを処理しています…", welcome: "システムはオンラインです。どのようにお手伝いできますか？", responseProgress: "応答中", stopProcessing: "応答を停止",
    suggestions: "会話の候補", organizeDay: "今日の予定を整理", explainTopic: "テーマを説明", analyzeDecision: "決定を分析", imageQueued: "ライブ接続を待っています", imageSending: "NEXOに画像を送信中…", imageReady: "画像を送信しました。ライブ会話で質問してください。", chatInterrupted: "応答を中断しました。", chatConnectionEnded: "応答が完了する前に接続が終了しました。", chatUnavailable: "NEXOに接続できませんでした。",
    history: "会話とメモリ", newLive: "新しいライブ会話", savedLive: "保存したライブ会話", noInteractions: "まだやり取りはありません。", user: "あなた", imageAlt: "添付画像のサムネイル", imageAttached: "画像を添付しました", removeImage: "添付画像を削除", messageLabel: "NEXOへのメッセージ", placeholder: "NEXOに質問…", attachImage: "画像を添付", send: "送信", generatingAudio: "音声を生成中…", speaking: "NEXOが話しています…", stop: "停止",
  },
  "zh-CN": {
    language: "界面和对话语言", eyebrow: "认知助手", online: "系统在线", transmitting: "正在讲话", processing: "处理中", attention: "需要注意",
    voiceUnavailable: "语音不可用", voiceError: "暂时无法生成音频。", enableVoice: "开启语音朗读", disableVoice: "关闭语音朗读", voiceOn: "语音已开启", voiceOff: "语音已关闭",
    liveConnecting: "请说一句话以选择语音…", liveOn: "实时通话中", liveOff: "实时对话", core: "核心", session: "会话", local: "本地", voice: "语音", active: "已启用", standby: "待机", response: "回复", ready: "就绪", you: "你", thinking: "思考中…", requestProcessing: "正在处理你的请求…", welcome: "系统已上线。有什么可以帮你？", responseProgress: "正在回复", stopProcessing: "停止回复",
    suggestions: "对话建议", organizeDay: "安排我的一天", explainTopic: "解释一个主题", analyzeDecision: "分析一个决定", imageQueued: "图片正在等待实时连接", imageSending: "正在向 NEXO 发送图片…", imageReady: "图片已发送。请在实时对话中提问。", chatInterrupted: "回复已中断。", chatConnectionEnded: "回复完成前连接已断开。", chatUnavailable: "无法连接到 NEXO。",
    history: "对话与记忆", newLive: "新建实时对话", savedLive: "已保存的实时对话", noInteractions: "暂无互动记录。", user: "你", imageAlt: "附件图片缩略图", imageAttached: "已附加图片", removeImage: "移除附件图片", messageLabel: "发送给 NEXO 的消息", placeholder: "向 NEXO 提问…", attachImage: "附加图片", send: "发送", generatingAudio: "正在生成音频…", speaking: "NEXO 正在讲话…", stop: "停止",
  },
  "ko-KR": {
    language: "인터페이스 및 대화 언어", eyebrow: "인지형 어시스턴트", online: "시스템 온라인", transmitting: "말하는 중", processing: "처리 중", attention: "확인 필요",
    voiceUnavailable: "음성을 사용할 수 없음", voiceError: "지금은 음성을 생성할 수 없습니다.", enableVoice: "음성 읽기 켜기", disableVoice: "음성 읽기 끄기", voiceOn: "음성 켜짐", voiceOff: "음성 꺼짐",
    liveConnecting: "음성을 선택하려면 한 문장 말하세요…", liveOn: "실시간", liveOff: "실시간 대화", core: "코어", session: "세션", local: "로컬", voice: "음성", active: "활성", standby: "대기", response: "응답", ready: "준비 완료", you: "나", thinking: "생각 중…", requestProcessing: "요청을 처리하는 중…", welcome: "시스템이 온라인 상태입니다. 무엇을 도와드릴까요?", responseProgress: "응답 중", stopProcessing: "응답 중지",
    suggestions: "대화 제안", organizeDay: "하루 계획하기", explainTopic: "주제 설명하기", analyzeDecision: "결정 분석하기", imageQueued: "실시간 연결 대기 중", imageSending: "NEXO에 이미지 전송 중…", imageReady: "이미지를 보냈습니다. 실시간 대화에서 질문하세요.", chatInterrupted: "응답이 중단되었습니다.", chatConnectionEnded: "응답이 완료되기 전에 연결이 종료되었습니다.", chatUnavailable: "NEXO에 연결할 수 없습니다.",
    history: "대화 및 메모리", newLive: "새 실시간 대화", savedLive: "저장된 실시간 대화", noInteractions: "아직 기록된 대화가 없습니다.", user: "나", imageAlt: "첨부 이미지 미리보기", imageAttached: "이미지 첨부됨", removeImage: "첨부 이미지 삭제", messageLabel: "NEXO에 보낼 메시지", placeholder: "NEXO에게 질문하세요…", attachImage: "이미지 첨부", send: "보내기", generatingAudio: "오디오 생성 중…", speaking: "NEXO가 말하는 중…", stop: "중지",
  },
  "tr-TR": {
    language: "Arayüz ve konuşma dili", eyebrow: "BİLİŞSEL ASİSTAN", online: "SİSTEMLER ÇEVRİM İÇİ", transmitting: "KONUŞUYOR", processing: "İŞLENİYOR", attention: "DİKKAT GEREKLİ",
    voiceUnavailable: "Ses kullanılamıyor", voiceError: "Ses şu anda oluşturulamadı.", enableVoice: "Sesli okumayı aç", disableVoice: "Sesli okumayı kapat", voiceOn: "Ses açık", voiceOff: "Ses kapalı",
    liveConnecting: "Sesi seçmek için bir cümle söyleyin…", liveOn: "Canlı", liveOff: "Canlı sohbet", core: "ÇEKİRDEK", session: "OTURUM", local: "YEREL", voice: "SES", active: "ETKİN", standby: "BEKLEMEDE", response: "YANIT", ready: "HAZIR", you: "SİZ", thinking: "Düşünüyor…", requestProcessing: "İsteğiniz işleniyor…", welcome: "Sistemler çevrim içi. Size nasıl yardımcı olabilirim?", responseProgress: "Yanıt hazırlanıyor", stopProcessing: "Yanıtı durdur",
    suggestions: "Sohbet önerileri", organizeDay: "Günümü planla", explainTopic: "Bir konuyu açıkla", analyzeDecision: "Bir kararı değerlendir", imageQueued: "Görsel canlı bağlantıyı bekliyor", imageSending: "Görsel NEXO'ya gönderiliyor…", imageReady: "Görsel gönderildi. Canlı sohbette onunla ilgili soru sorun.", chatInterrupted: "Yanıt kesildi.", chatConnectionEnded: "Yanıt tamamlanmadan bağlantı kesildi.", chatUnavailable: "NEXO'ya bağlanılamadı.",
    history: "Sohbetler ve bellek", newLive: "Yeni canlı sohbet", savedLive: "Kaydedilmiş canlı sohbetler", noInteractions: "Henüz etkileşim yok.", user: "Siz", imageAlt: "Ekli görsel küçük resmi", imageAttached: "Görsel eklendi", removeImage: "Ekli görseli kaldır", messageLabel: "NEXO'ya mesaj", placeholder: "NEXO'ya bir şey sorun…", attachImage: "Görsel ekle", send: "Gönder", generatingAudio: "Ses oluşturuluyor…", speaking: "NEXO konuşuyor…", stop: "Durdur",
  },
  "ar-EG": {
    language: "لغة الواجهة والمحادثة", eyebrow: "مساعد معرفي", online: "الأنظمة متصلة", transmitting: "يتحدث", processing: "جارٍ المعالجة", attention: "يلزم الانتباه",
    voiceUnavailable: "الصوت غير متاح", voiceError: "تعذر إنشاء الصوت الآن.", enableVoice: "تشغيل القراءة الصوتية", disableVoice: "إيقاف القراءة الصوتية", voiceOn: "الصوت يعمل", voiceOff: "الصوت متوقف",
    liveConnecting: "تحدث بجملة لاختيار الصوت…", liveOn: "مباشر", liveOff: "محادثة مباشرة", core: "النواة", session: "الجلسة", local: "محلي", voice: "الصوت", active: "نشط", standby: "استعداد", response: "الرد", ready: "جاهز", you: "أنت", thinking: "جارٍ التفكير…", requestProcessing: "جارٍ معالجة طلبك…", welcome: "الأنظمة متصلة. كيف يمكنني مساعدتك؟", responseProgress: "جارٍ إعداد الرد", stopProcessing: "إيقاف الرد",
    suggestions: "اقتراحات للمحادثة", organizeDay: "نظّم يومي", explainTopic: "اشرح موضوعًا", analyzeDecision: "حلّل قرارًا", imageQueued: "الصورة بانتظار الاتصال المباشر", imageSending: "جارٍ إرسال الصورة إلى NEXO…", imageReady: "تم إرسال الصورة. اسأل عنها في المحادثة المباشرة.", chatInterrupted: "تم إيقاف الرد.", chatConnectionEnded: "انتهى الاتصال قبل اكتمال الرد.", chatUnavailable: "تعذر الاتصال بـ NEXO.",
    history: "المحادثات والذاكرة", newLive: "محادثة مباشرة جديدة", savedLive: "المحادثات المباشرة المحفوظة", noInteractions: "لا توجد تفاعلات بعد.", user: "أنت", imageAlt: "صورة مصغّرة للمرفق", imageAttached: "تم إرفاق صورة", removeImage: "إزالة الصورة المرفقة", messageLabel: "رسالة إلى NEXO", placeholder: "اسأل NEXO…", attachImage: "إرفاق صورة", send: "إرسال", generatingAudio: "جارٍ إنشاء الصوت…", speaking: "NEXO يتحدث…", stop: "إيقاف",
  },
} as const;

export type AppCopy = (typeof translations)[VoiceLanguage];

export function getCopy(language: VoiceLanguage): AppCopy {
  return translations[language];
}

export function isRightToLeft(language: VoiceLanguage): boolean {
  return language === "ar-EG";
}

export const imageGenerationCopy: Record<VoiceLanguage, {
  createImage: string;
  editImage: string;
  generatingImage: string;
  imageCreated: string;
  imageGenerationFailed: string;
  imageGenerationInterrupted: string;
  generatedImageAlt: string;
}> = {
  "pt-BR": { createImage: "Criar imagem", editImage: "Editar imagem anexada", generatingImage: "NEXO está criando sua imagem…", imageCreated: "Imagem criada.", imageGenerationFailed: "Não foi possível criar a imagem agora.", imageGenerationInterrupted: "Geração da imagem interrompida.", generatedImageAlt: "Imagem criada pelo NEXO" },
  "en-US": { createImage: "Create image", editImage: "Edit attached image", generatingImage: "NEXO is creating your image…", imageCreated: "Image created.", imageGenerationFailed: "Could not create the image right now.", imageGenerationInterrupted: "Image generation stopped.", generatedImageAlt: "Image created by NEXO" },
  "es-ES": { createImage: "Crear imagen", editImage: "Editar imagen adjunta", generatingImage: "NEXO está creando tu imagen…", imageCreated: "Imagen creada.", imageGenerationFailed: "No se pudo crear la imagen ahora.", imageGenerationInterrupted: "Generación de imagen interrumpida.", generatedImageAlt: "Imagen creada por NEXO" },
  "fr-FR": { createImage: "Créer une image", editImage: "Modifier l’image jointe", generatingImage: "NEXO crée votre image…", imageCreated: "Image créée.", imageGenerationFailed: "Impossible de créer l’image pour le moment.", imageGenerationInterrupted: "Création de l’image interrompue.", generatedImageAlt: "Image créée par NEXO" },
  "de-DE": { createImage: "Bild erstellen", editImage: "Angehängtes Bild bearbeiten", generatingImage: "NEXO erstellt dein Bild…", imageCreated: "Bild erstellt.", imageGenerationFailed: "Das Bild konnte gerade nicht erstellt werden.", imageGenerationInterrupted: "Bilderstellung abgebrochen.", generatedImageAlt: "Von NEXO erstelltes Bild" },
  "ja-JP": { createImage: "画像を作成", editImage: "添付画像を編集", generatingImage: "NEXOが画像を作成しています…", imageCreated: "画像を作成しました。", imageGenerationFailed: "現在、画像を作成できません。", imageGenerationInterrupted: "画像の作成を中断しました。", generatedImageAlt: "NEXOが作成した画像" },
  "zh-CN": { createImage: "创建图片", editImage: "编辑附加图片", generatingImage: "NEXO 正在创建图片…", imageCreated: "图片已创建。", imageGenerationFailed: "暂时无法创建图片。", imageGenerationInterrupted: "图片生成已中断。", generatedImageAlt: "NEXO 创建的图片" },
  "ko-KR": { createImage: "이미지 만들기", editImage: "첨부 이미지 편집", generatingImage: "NEXO가 이미지를 만들고 있습니다…", imageCreated: "이미지를 만들었습니다.", imageGenerationFailed: "지금은 이미지를 만들 수 없습니다.", imageGenerationInterrupted: "이미지 생성이 중단되었습니다.", generatedImageAlt: "NEXO가 만든 이미지" },
  "tr-TR": { createImage: "Görsel oluştur", editImage: "Ekli görseli düzenle", generatingImage: "NEXO görselinizi oluşturuyor…", imageCreated: "Görsel oluşturuldu.", imageGenerationFailed: "Görsel şu anda oluşturulamadı.", imageGenerationInterrupted: "Görsel oluşturma durduruldu.", generatedImageAlt: "NEXO tarafından oluşturulan görsel" },
  "ar-EG": { createImage: "إنشاء صورة", editImage: "تعديل الصورة المرفقة", generatingImage: "يقوم NEXO بإنشاء الصورة…", imageCreated: "تم إنشاء الصورة.", imageGenerationFailed: "تعذر إنشاء الصورة الآن.", imageGenerationInterrupted: "تم إيقاف إنشاء الصورة.", generatedImageAlt: "صورة أنشأها NEXO" },
};

export function getImageCopy(language: VoiceLanguage) {
  return imageGenerationCopy[language];
}

export const videoGenerationCopy: Record<VoiceLanguage, {
  createVideo: string;
  generatingVideo: string;
  videoCreated: string;
  videoGenerationFailed: string;
  videoGenerationInterrupted: string;
  generatedVideoAlt: string;
}> = {
  "pt-BR": { createVideo: "Gerar vídeo com áudio", generatingVideo: "NEXO está gerando seu vídeo com áudio…", videoCreated: "Vídeo criado com áudio.", videoGenerationFailed: "Não foi possível gerar o vídeo agora.", videoGenerationInterrupted: "Geração do vídeo interrompida.", generatedVideoAlt: "Vídeo criado pelo NEXO" },
  "en-US": { createVideo: "Generate video with audio", generatingVideo: "NEXO is generating your video with audio…", videoCreated: "Video with audio created.", videoGenerationFailed: "Could not generate the video right now.", videoGenerationInterrupted: "Video generation stopped.", generatedVideoAlt: "Video created by NEXO" },
  "es-ES": { createVideo: "Generar vídeo con audio", generatingVideo: "NEXO está generando tu vídeo con audio…", videoCreated: "Vídeo con audio creado.", videoGenerationFailed: "No se pudo generar el vídeo ahora.", videoGenerationInterrupted: "Generación de vídeo interrumpida.", generatedVideoAlt: "Vídeo creado por NEXO" },
  "fr-FR": { createVideo: "Générer une vidéo avec audio", generatingVideo: "NEXO génère votre vidéo avec audio…", videoCreated: "Vidéo avec audio créée.", videoGenerationFailed: "Impossible de générer la vidéo pour le moment.", videoGenerationInterrupted: "Génération vidéo interrompue.", generatedVideoAlt: "Vidéo créée par NEXO" },
  "de-DE": { createVideo: "Video mit Audio erstellen", generatingVideo: "NEXO erstellt dein Video mit Audio…", videoCreated: "Video mit Audio erstellt.", videoGenerationFailed: "Das Video konnte gerade nicht erstellt werden.", videoGenerationInterrupted: "Videogenerierung abgebrochen.", generatedVideoAlt: "Von NEXO erstelltes Video" },
  "ja-JP": { createVideo: "音声付き動画を作成", generatingVideo: "NEXOが音声付き動画を作成しています…", videoCreated: "音声付き動画を作成しました。", videoGenerationFailed: "現在、動画を作成できません。", videoGenerationInterrupted: "動画の作成を中断しました。", generatedVideoAlt: "NEXOが作成した動画" },
  "zh-CN": { createVideo: "生成带音频的视频", generatingVideo: "NEXO 正在生成带音频的视频…", videoCreated: "带音频的视频已生成。", videoGenerationFailed: "暂时无法生成视频。", videoGenerationInterrupted: "视频生成已中断。", generatedVideoAlt: "NEXO 生成的视频" },
  "ko-KR": { createVideo: "오디오가 포함된 동영상 생성", generatingVideo: "NEXO가 오디오가 포함된 동영상을 생성하고 있습니다…", videoCreated: "오디오가 포함된 동영상을 만들었습니다.", videoGenerationFailed: "지금은 동영상을 생성할 수 없습니다.", videoGenerationInterrupted: "동영상 생성을 중단했습니다.", generatedVideoAlt: "NEXO가 만든 동영상" },
  "tr-TR": { createVideo: "Sesli video oluştur", generatingVideo: "NEXO sesli videonuzu oluşturuyor…", videoCreated: "Sesli video oluşturuldu.", videoGenerationFailed: "Video şu anda oluşturulamadı.", videoGenerationInterrupted: "Video oluşturma durduruldu.", generatedVideoAlt: "NEXO tarafından oluşturulan video" },
  "ar-EG": { createVideo: "إنشاء فيديو مع صوت", generatingVideo: "يقوم NEXO بإنشاء فيديو مع صوت…", videoCreated: "تم إنشاء الفيديو مع الصوت.", videoGenerationFailed: "تعذر إنشاء الفيديو الآن.", videoGenerationInterrupted: "تم إيقاف إنشاء الفيديو.", generatedVideoAlt: "فيديو أنشأه NEXO" },
};

export function getVideoCopy(language: VoiceLanguage) {
  return videoGenerationCopy[language];
}

const memoryCopy: Record<VoiceLanguage, {
  title: string; help: string; placeholder: string; category: string; add: string; save: string; cancel: string;
  edit: string; forget: string; updated: string; source: string; manual: string; conversation: string; empty: string; error: string;
  categories: Record<"identity" | "preference" | "project" | "other", string>;
}> = {
  "pt-BR": { title: "Memória pessoal", help: "Guarde só informações estáveis. Você pode editar ou apagar quando quiser.", placeholder: "Ex.: Meu nome é Felipe; estou desenvolvendo o NEXO.", category: "Categoria", add: "Guardar", save: "Salvar", cancel: "Cancelar", edit: "Editar", forget: "Esquecer", updated: "Atualizada", source: "Origem", manual: "Adicionada por você", conversation: "Conversa ao vivo", empty: "Nenhuma memória salva.", error: "Não foi possível acessar a memória.", categories: { identity: "Identidade", preference: "Preferência", project: "Projeto", other: "Outro" } },
  "en-US": { title: "Personal memory", help: "Save only stable information. You can edit or delete it anytime.", placeholder: "Example: My name is Felipe; I am building NEXO.", category: "Category", add: "Save", save: "Save", cancel: "Cancel", edit: "Edit", forget: "Forget", updated: "Updated", source: "Source", manual: "Added by you", conversation: "Live conversation", empty: "No saved memories.", error: "Could not access memory.", categories: { identity: "Identity", preference: "Preference", project: "Project", other: "Other" } },
  "es-ES": { title: "Memoria personal", help: "Guarda solo información estable. Puedes editarla o borrarla cuando quieras.", placeholder: "Ej.: Me llamo Felipe; estoy desarrollando NEXO.", category: "Categoría", add: "Guardar", save: "Guardar", cancel: "Cancelar", edit: "Editar", forget: "Olvidar", updated: "Actualizada", source: "Origen", manual: "Añadida por ti", conversation: "Conversación en directo", empty: "No hay recuerdos guardados.", error: "No se pudo acceder a la memoria.", categories: { identity: "Identidad", preference: "Preferencia", project: "Proyecto", other: "Otro" } },
  "fr-FR": { title: "Mémoire personnelle", help: "Enregistrez uniquement des informations durables. Modifiez ou supprimez-les à tout moment.", placeholder: "Ex. : Je m’appelle Felipe ; je développe NEXO.", category: "Catégorie", add: "Enregistrer", save: "Enregistrer", cancel: "Annuler", edit: "Modifier", forget: "Oublier", updated: "Mise à jour", source: "Source", manual: "Ajoutée par vous", conversation: "Conversation en direct", empty: "Aucune mémoire enregistrée.", error: "Impossible d’accéder à la mémoire.", categories: { identity: "Identité", preference: "Préférence", project: "Projet", other: "Autre" } },
  "de-DE": { title: "Persönliche Erinnerung", help: "Speichere nur dauerhafte Informationen. Du kannst sie jederzeit bearbeiten oder löschen.", placeholder: "Beispiel: Ich heiße Felipe; ich entwickle NEXO.", category: "Kategorie", add: "Speichern", save: "Speichern", cancel: "Abbrechen", edit: "Bearbeiten", forget: "Vergessen", updated: "Aktualisiert", source: "Quelle", manual: "Von dir hinzugefügt", conversation: "Live-Gespräch", empty: "Keine Erinnerungen gespeichert.", error: "Auf Erinnerungen konnte nicht zugegriffen werden.", categories: { identity: "Identität", preference: "Vorliebe", project: "Projekt", other: "Sonstiges" } },
  "ja-JP": { title: "個人メモリー", help: "長く役立つ情報だけを保存します。いつでも編集または削除できます。", placeholder: "例：名前はFelipeです。NEXOを開発しています。", category: "カテゴリ", add: "保存", save: "保存", cancel: "キャンセル", edit: "編集", forget: "削除", updated: "更新", source: "出典", manual: "ユーザーが追加", conversation: "ライブ会話", empty: "保存されたメモリーはありません。", error: "メモリーにアクセスできません。", categories: { identity: "本人情報", preference: "好み", project: "プロジェクト", other: "その他" } },
  "zh-CN": { title: "个人记忆", help: "只保存长期有用的信息。你可以随时编辑或删除。", placeholder: "例如：我叫 Felipe；我正在开发 NEXO。", category: "类别", add: "保存", save: "保存", cancel: "取消", edit: "编辑", forget: "删除", updated: "更新于", source: "来源", manual: "由你添加", conversation: "实时对话", empty: "没有已保存的记忆。", error: "无法访问记忆。", categories: { identity: "身份", preference: "偏好", project: "项目", other: "其他" } },
  "ko-KR": { title: "개인 기억", help: "오래 유용한 정보만 저장하세요. 언제든 편집하거나 삭제할 수 있습니다.", placeholder: "예: 제 이름은 Felipe이고 NEXO를 개발하고 있습니다.", category: "분류", add: "저장", save: "저장", cancel: "취소", edit: "편집", forget: "삭제", updated: "수정일", source: "출처", manual: "사용자가 추가", conversation: "실시간 대화", empty: "저장된 기억이 없습니다.", error: "기억에 접근할 수 없습니다.", categories: { identity: "신원", preference: "선호", project: "프로젝트", other: "기타" } },
  "tr-TR": { title: "Kişisel bellek", help: "Yalnızca kalıcı bilgileri kaydedin. İstediğiniz zaman düzenleyebilir veya silebilirsiniz.", placeholder: "Ör.: Benim adım Felipe; NEXO’yu geliştiriyorum.", category: "Kategori", add: "Kaydet", save: "Kaydet", cancel: "İptal", edit: "Düzenle", forget: "Unut", updated: "Güncellendi", source: "Kaynak", manual: "Sizin eklediğiniz", conversation: "Canlı konuşma", empty: "Kaydedilmiş bellek yok.", error: "Belleğe erişilemedi.", categories: { identity: "Kimlik", preference: "Tercih", project: "Proje", other: "Diğer" } },
  "ar-EG": { title: "الذاكرة الشخصية", help: "احفظ المعلومات المستقرة فقط. يمكنك تعديلها أو حذفها في أي وقت.", placeholder: "مثال: اسمي Felipe وأعمل على تطوير NEXO.", category: "الفئة", add: "حفظ", save: "حفظ", cancel: "إلغاء", edit: "تعديل", forget: "نسيان", updated: "آخر تحديث", source: "المصدر", manual: "أُضيفت بواسطتك", conversation: "محادثة مباشرة", empty: "لا توجد ذكريات محفوظة.", error: "تعذر الوصول إلى الذاكرة.", categories: { identity: "الهوية", preference: "التفضيل", project: "المشروع", other: "أخرى" } },
};

export function getMemoryCopy(language: VoiceLanguage) {
  return memoryCopy[language];
}
