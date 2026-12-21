# Tarefa: integrar modelo de IA e síntese de fala (TTS) ao NEXO

Você está trabalhando no repositório do NEXO, um assistente pessoal estilo Jarvis, organizado em frontend e backend separados. O backend deve ser em Python, com FastAPI.

## Objetivo

Integrar um modelo de IA ao chatbot do NEXO e adicionar leitura em voz alta das respostas usando o Azure Speech Text-to-Speech, com voz neural em português do Brasil. O provedor principal do modelo é o Azure OpenAI, mantendo a arquitetura preparada para trocar de provedor no futuro sem reescrever o chatbot.

A resposta em texto deve continuar aparecendo normalmente e de forma independente. O áudio só deve ser gerado e reproduzido depois que a resposta do assistente estiver completa.

## Estrutura que deve ser respeitada

A árvore atual do projeto é esta:

```text
nexo/
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── chat/
│   │   │   │   ├── ChatWindow.tsx
│   │   │   │   ├── MessageBubble.tsx
│   │   │   │   └── MessageInput.tsx
│   │   │   └── voice/
│   │   │       ├── VoiceToggle.tsx
│   │   │       └── SpeakingIndicator.tsx
│   │   ├── hooks/
│   │   │   ├── useChat.ts
│   │   │   └── useTextToSpeech.ts
│   │   ├── services/
│   │   │   ├── chatApi.ts
│   │   │   └── ttsApi.ts
│   │   ├── types/
│   │   │   ├── chat.ts
│   │   │   └── tts.ts
│   │   ├── App.tsx
│   │   └── main.tsx
│   └── package.json
├── backend/
│   ├── app/
│   │   ├── config/
│   │   │   ├── __init__.py
│   │   │   ├── env.py
│   │   │   └── personality.py
│   │   ├── routes/
│   │   │   ├── __init__.py
│   │   │   ├── chat_routes.py
│   │   │   └── tts_routes.py
│   │   ├── services/
│   │   │   ├── __init__.py
│   │   │   ├── assistant_service.py
│   │   │   ├── ai_client.py
│   │   │   ├── azure_speech_service.py
│   │   │   └── speech_text_service.py
│   │   ├── middleware/
│   │   │   ├── __init__.py
│   │   │   └── error_handler.py
│   │   ├── schemas/
│   │   │   ├── __init__.py
│   │   │   └── chat.py
│   │   ├── __init__.py
│   │   └── main.py
│   ├── tests/
│   │   ├── test_azure_speech_service.py
│   │   ├── test_speech_text_service.py
│   │   ├── test_tts_routes.py
│   │   ├── test_assistant_service.py
│   │   └── test_chat_routes.py
│   └── requirements.txt
├── docs/
├── scripts/
│   └── criar_estrutura_nexo.py
├── .env
├── .env.example
├── .gitignore
└── README.md
```

Regras sobre a estrutura:

- Não renomeie, mova ou reorganize essas pastas e arquivos.
- Não crie uma estrutura paralela para a funcionalidade de voz.
- O `.env` e o `.env.example` ficam somente na raiz do projeto. Não crie arquivos de ambiente dentro de `frontend/` ou `backend/`.
- Implemente cada responsabilidade no arquivo indicado abaixo.
- Só crie arquivos novos se forem indispensáveis para a stack funcionar, como arquivos de configuração do TypeScript, do bundler ou o HTML de entrada do frontend. Coloque-os no local convencional de `frontend/` ou `backend/` e justifique no resumo final. No backend, siga as convenções Python: módulos em `snake_case`, pacote `app/` e dependências em `backend/requirements.txt`.
- Se criar ou remover arquivos da estrutura, atualize também `scripts/criar_estrutura_nexo.py` para o gerador continuar reproduzindo a árvore atual. Teste o gerador somente em uma pasta temporária; nunca execute-o com `--force` na raiz do repositório.
- Preserve alterações não commitadas já existentes. Não reverta trabalho do usuário.
- Não leia nem imprima valores reais do `.env` da raiz. Use `.env.example` para conhecer os nomes das variáveis.

## Fora do escopo

Nesta tarefa, não implemente:

- reconhecimento de voz ou speech-to-text;
- palavra de ativação, como “NEXO”;
- ferramentas externas, RAG, memória persistente entre sessões ou agentes autônomos nesta primeira integração;
- um sistema novo de autenticação;
- refatorações ou funcionalidades não relacionadas à leitura em voz alta.

## 1. Análise inicial obrigatória

Antes de alterar qualquer arquivo:

1. Verifique o estado do Git.
2. Leia o README, `frontend/package.json`, `backend/requirements.txt`, `.env.example`, os arquivos de configuração existentes e os arquivos da árvore acima.
3. Identifique:
   - framework e dependências já definidos no frontend e no backend;
   - se os arquivos contêm implementação real ou apenas comentários TODO;
   - fluxo atual de envio da pergunta e recebimento da resposta;
   - se a resposta do assistente chega de uma vez ou por streaming;
   - como mensagens são identificadas e como o fim de uma resposta é detectado;
   - convenções atuais de rotas, erros, estado, estilos e testes;
   - variáveis já documentadas no `.env.example` da raiz.
4. Se o frontend ainda não tiver framework definido, use React + Vite + TypeScript, coerente com os arquivos `.tsx`. O backend deve ser em Python com FastAPI e Uvicorn. Se o backend já tiver outro framework Python definido, siga o existente e adapte apenas os nomes internos, mantendo a árvore.
5. Se o fluxo de chat ainda estiver apenas como TODO, implemente a integração completa do chatbot descrita na seção do modelo de IA: histórico na interface, chamada ao provedor pelo backend, streaming da resposta em texto e disparo do TTS somente após a resposta terminar.

Depois dessa análise, implemente a funcionalidade sem esperar aprovação, salvo se existir um bloqueio real ou uma decisão de produto que não possa ser inferida com segurança.

## 2. Responsabilidade de cada arquivo

### Frontend

- `frontend/src/types/chat.ts`: tipos das mensagens, incluindo identificador único, autor, conteúdo e estado da resposta, como em andamento, completa ou erro, conforme o fluxo existente.
- `frontend/src/types/tts.ts`: tipos da leitura em voz alta, incluindo estados como desativado, ocioso, gerando, falando e erro.
- `frontend/src/services/chatApi.ts`: comunicação de chat com o backend, enviando o histórico e consumindo a resposta em streaming, com suporte a cancelamento por `AbortSignal`. Nunca deve chamar o provedor de IA diretamente nem conhecer chaves de API.
- `frontend/src/services/ttsApi.ts`: chamada ao endpoint de TTS do backend, com suporte a cancelamento por `AbortSignal`, retornando o áudio em formato reproduzível pelo navegador. Este arquivo nunca deve chamar a Azure diretamente nem conhecer a chave.
- `frontend/src/hooks/useChat.ts`: estado das mensagens, histórico da conversa, consumo do streaming e detecção confiável de quando uma resposta do assistente terminou. Deve permitir disparar a leitura uma única vez por mensagem completa, sem depender de re-renderizações.
- `frontend/src/hooks/useTextToSpeech.ts`: coração da reprodução no frontend. Controla ativação, preferência persistida, geração, fila de trechos, reprodução, parada, cancelamento, limpeza de recursos e prevenção de áudios sobrepostos ou atrasados.
- `frontend/src/components/voice/VoiceToggle.tsx`: botão claro para ativar ou desativar a leitura, com rótulo acessível e estado pressionado.
- `frontend/src/components/voice/SpeakingIndicator.tsx`: indicador discreto de “gerando áudio” ou “falando”, com botão para parar quando houver geração ou reprodução em andamento.
- `frontend/src/components/chat/ChatWindow.tsx`: composição da conversa e dos controles de voz.
- `frontend/src/components/chat/MessageBubble.tsx`: exibição das mensagens em texto, sem depender do estado do áudio.
- `frontend/src/components/chat/MessageInput.tsx`: envio de novas mensagens. Ao enviar, qualquer áudio atual deve ser cancelado.
- `frontend/src/App.tsx`: conexão entre `useChat` e `useTextToSpeech`, disparando a leitura somente quando uma nova resposta do assistente estiver completa e a leitura estiver ativada.
- `frontend/src/main.tsx`: inicialização da aplicação, sem lógica de TTS.
- `frontend/package.json`: dependências e scripts do frontend.
- O frontend não deve ler o `.env` da raiz, pois ele contém a chave da Azure. Para falar com o backend em desenvolvimento, prefira URLs relativas `/api` com proxy do Vite para o backend, ou o mecanismo de configuração pública já existente no projeto, sem expor segredos.

### Backend

- `backend/app/config/env.py`: leitura e validação das variáveis do `.env` da raiz do projeto, usando `python-dotenv` ou mecanismo equivalente já adotado. O caminho do arquivo deve ser resolvido a partir da estrutura do projeto, por exemplo com `Path(__file__).resolve().parents[3] / ".env"`, sem depender da pasta de onde o servidor foi iniciado. A ausência das credenciais da Azure não deve impedir o backend e o chat em texto de iniciarem; ela deve apenas marcar o TTS como não configurado.
- `backend/app/config/personality.py`: prompt de sistema e personalidade do NEXO em português do Brasil, com tom de assistente pessoal estilo Jarvis: claro, prestativo e objetivo, sem fingir ser humano.
- `backend/app/services/assistant_service.py`: orquestração do chatbot. Recebe o histórico validado, limita seu tamanho, adiciona a personalidade, chama `ai_client.py` e transmite os trechos da resposta.
- `backend/app/services/ai_client.py`: adaptador do provedor de IA configurado em `AI_PROVIDER`. Deve isolar SDK, autenticação, modelo/deployment, streaming, timeout e tradução de erros, expondo uma interface interna simples para o `assistant_service.py`.
- `backend/app/schemas/chat.py`: modelos Pydantic das mensagens e da requisição de chat, aceitando somente papéis `user` e `assistant` vindos do cliente. O papel `system` deve ser definido somente pelo backend.
- `backend/app/routes/chat_routes.py`: rota de chat em um `APIRouter` do FastAPI, preferencialmente `POST /api/chat`, retornando a resposta em streaming para o frontend.
- `backend/app/services/speech_text_service.py`: preparação do texto para fala, incluindo remoção de Markdown, links, emojis e blocos de código, normalização básica e divisão de textos longos em trechos adequados aos limites documentados da Azure.
- `backend/app/services/azure_speech_service.py`: único arquivo que conversa com a Azure Speech. Deve encapsular autenticação, voz, idioma, formato de áudio, timeout e tradução de erros, sem expor a chave. Também deve montar o SSML com o efeito de voz robótica configurado no ambiente, escapando o texto e validando os valores de prosódia antes de inseri-los no XML. Se a chamada ao SDK da Azure for síncrona/bloqueante, execute-a fora do event loop, por exemplo com `asyncio.to_thread`, para não travar o FastAPI.
- `backend/app/routes/tts_routes.py`: endpoint interno de TTS em um `APIRouter`, preferencialmente `POST /api/tts`, seguindo as convenções de rotas já existentes. Valida a entrada com modelos Pydantic, usa `speech_text_service` e `azure_speech_service` e retorna áudio ou erro estruturado.
- `backend/app/middleware/error_handler.py`: registro dos tratadores de erro do FastAPI, com respostas consistentes e sem vazar segredos ou detalhes internos sensíveis.
- `backend/app/main.py`: criação da aplicação FastAPI, registro dos routers de chat e TTS, CORS usando `FRONTEND_URL` e tratadores de erro. O servidor deve poder ser iniciado a partir de `backend/` com `uvicorn app.main:app --reload --port 3000`, respeitando a porta configurada quando aplicável.
- `backend/tests/test_speech_text_service.py`: testes com pytest de limpeza e divisão do texto.
- `backend/tests/test_azure_speech_service.py`: testes com pytest do serviço da Azure usando mocks, sem chamar a API real.
- `backend/tests/test_tts_routes.py`: testes com pytest da rota de TTS, incluindo texto inválido, credenciais ausentes e erro da Azure simulado.
- `backend/requirements.txt`: dependências Python do backend, incluindo FastAPI, Uvicorn, `python-dotenv`, SDK da OpenAI, SDK da Azure Speech e ferramentas de teste. Fixe versões compatíveis depois de instalar e validar no ambiente.

### Raiz, documentação e scripts

- `.env`: valores reais das variáveis, somente na raiz e nunca commitado.
- `.env.example`: nomes das variáveis com valores fictícios, somente na raiz.
- `README.md`: documente como configurar as variáveis no `.env` da raiz, iniciar frontend e backend e ativar a leitura em voz alta.
- `docs/`: use apenas se já houver documentação detalhada do projeto ou se a explicação não couber bem no README.
- `scripts/criar_estrutura_nexo.py`: gerador da árvore. Só altere se a estrutura de arquivos mudar.
- `.gitignore`: garanta que o `.env` da raiz esteja ignorado e que `.env.example` continue versionável.

## 3. Integração com o modelo de IA

O chatbot deve funcionar com provedor configurável, sem acoplar rotas e interface a um SDK específico.

Variáveis no `.env` e no `.env.example` da raiz:

- `AI_PROVIDER=azure_openai` — provedor principal escolhido para o NEXO; valores futuros aceitos pela arquitetura: `openai` ou `ollama`;
- `AI_MODEL` — nome do deployment criado no Azure OpenAI, que pode ser diferente do nome do modelo subjacente;
- `AI_MAX_OUTPUT_TOKENS=800`;
- `AZURE_OPENAI_API_KEY` e `AZURE_OPENAI_ENDPOINT` — obrigatórias para o Azure OpenAI;
- `AZURE_OPENAI_API_VERSION` — somente se a integração usar Chat Completions ou outro caminho que exija versão datada da API;
- `OPENAI_API_KEY` e `OLLAMA_BASE_URL=http://localhost:11434/v1` — apenas para uma eventual troca futura de provedor, não são necessárias agora.

Regras da integração:

- Consulte a documentação oficial atual do provedor antes de implementar. Não invente nomes de modelos, endpoints, parâmetros ou formatos de autenticação.
- Implemente de fato o Azure OpenAI como provedor principal. Mantenha a interface de `ai_client.py` isolada para uma eventual troca futura, sem espalhar condicionais de provedor pelas rotas e sem implementar provedores não utilizados agora.
- Use o SDK oficial `openai` em Python. Prefira a Responses API do Azure OpenAI com cliente assíncrono configurado para o endpoint do recurso em `/openai/v1/`, usando `AZURE_OPENAI_API_KEY`, `model=AI_MODEL` como nome do deployment, streaming e `max_output_tokens=AI_MAX_OUTPUT_TOKENS`, conforme a documentação oficial atual.
- Antes de implementar, confirme na documentação oficial e nas informações do recurso/deployment se o deployment escolhido suporta a Responses API. Se não suportar, use Chat Completions com `AsyncAzureOpenAI`, `azure_endpoint`, `api_key`, `api_version` documentada e o mesmo nome de deployment, mantendo a mesma interface interna e o mesmo comportamento de streaming para o frontend.
- Normalize `AZURE_OPENAI_ENDPOINT` com cuidado para não duplicar `/openai/v1/` caso o valor já venha com esse caminho. Valide que o endpoint usa HTTPS.
- Nunca exponha chaves do provedor ao frontend. O navegador chama somente `POST /api/chat` no backend do NEXO.
- Valide as variáveis exigidas pelo Azure OpenAI: `AI_MODEL`, `AZURE_OPENAI_API_KEY` e `AZURE_OPENAI_ENDPOINT`, além de `AZURE_OPENAI_API_VERSION` somente no caminho que a exigir. Se o deployment não estiver configurado, o backend deve iniciar, responder erro claro na rota de chat e manter a interface utilizável.
- O frontend envia o histórico da conversa atual. O backend valida papéis e tamanhos, limita a quantidade de mensagens e caracteres enviados ao modelo e adiciona o prompt de sistema de `personality.py`. Não aceite mensagem `system` vinda do cliente.
- Transmita a resposta em streaming para o frontend, por exemplo com Server-Sent Events, usando eventos claros de trecho, conclusão e erro. O texto deve aparecer progressivamente na interface.
- O TTS só deve começar depois do evento de conclusão, usando o texto final completo. Não fale trechos parciais do streaming.
- Permita cancelar a geração quando o usuário enviar outra mensagem ou interromper a resposta, propagando o cancelamento até onde o SDK do provedor permitir.
- Aplique timeout, limite de saída com `AI_MAX_OUTPUT_TOKENS` e tratamento de erros de autenticação, modelo inexistente, limite de uso e indisponibilidade, sem vazar chaves ou detalhes internos.
- Não registre chaves nem o conteúdo completo das conversas em logs por padrão.
- Nesta primeira versão, o histórico pode viver apenas no estado do frontend durante a sessão. Não adicione banco de dados, RAG, ferramentas externas ou memória persistente sem necessidade comprovada.

## 4. Integração com Azure Speech

Use o Azure Speech Text-to-Speech somente a partir do backend.

- Consulte a documentação oficial da Microsoft antes de implementar.
- Não invente endpoints, cabeçalhos, formatos de autenticação, nomes de vozes ou parâmetros.
- Prefira o SDK oficial da Azure para Python (`azure-cognitiveservices-speech`), se compatível com a stack do backend. Caso contrário, use a API REST oficial documentada.
- A voz deve ser neural, em português do Brasil e configurável.
- Use `pt-BR-AntonioNeural` como padrão somente se a documentação atual confirmar sua disponibilidade. Caso contrário, escolha outra voz neural `pt-BR` documentada e informe a escolha no resumo final.

### Voz mais robótica

O NEXO deve soar mais robótico, em um estilo Jarvis grave e controlado, sem perder a inteligibilidade. Não dependa apenas da troca de voz: gere SSML em `azure_speech_service.py` usando o elemento `prosody` com os valores configuráveis do ambiente.

Preset padrão recomendado:

- voz: `pt-BR-AntonioNeural`;
- `pitch="-15%"`: voz mais grave;
- `range="-40%"`: variação de entonação reduzida, deixando a fala mais uniforme e mecânica;
- `rate="-5%"`: ritmo levemente mais lento e deliberado.

Exemplo da estrutura esperada, com o texto já escapado para XML:

```xml
<speak version="1.0" xmlns="http://www.w3.org/2001/10/synthesis" xml:lang="pt-BR">
  <voice name="pt-BR-AntonioNeural">
    <prosody pitch="-15%" range="-40%" rate="-5%">
      Sistemas online. Como posso ajudar?
    </prosody>
  </voice>
</speak>
```

Valide `AZURE_SPEECH_PITCH`, `AZURE_SPEECH_RANGE` e `AZURE_SPEECH_RATE` em `backend/app/config/env.py`, aceitando somente formatos documentados pela Azure, como percentuais relativos. Nunca insira valores do ambiente ou texto do usuário no SSML sem validação e escape, para evitar quebra ou injeção de XML.

Se algum valor de prosódia estiver ausente, use o preset padrão acima. Se estiver inválido, registre um aviso sem segredos e use o padrão, sem impedir o chat em texto de funcionar.

Variáveis no `.env` e no `.env.example` da raiz:

- `AZURE_SPEECH_KEY`
- `AZURE_SPEECH_REGION`
- `AZURE_SPEECH_VOICE=pt-BR-AntonioNeural`
- `AZURE_SPEECH_LANGUAGE=pt-BR`
- `AZURE_SPEECH_PITCH=-15%`
- `AZURE_SPEECH_RANGE=-40%`
- `AZURE_SPEECH_RATE=-5%`
- `PORT=3000`
- `FRONTEND_URL=http://localhost:5173`

Regras de segurança:

- Nunca grave chaves reais no código, testes, README ou `.env.example`.
- Nunca exponha a chave da Azure ao frontend, em variáveis públicas do bundler, em logs ou em mensagens de erro.
- O frontend chama somente o backend do NEXO; quem chama a Azure é `azure_speech_service.py`, usando as variáveis lidas pelo backend a partir do `.env` da raiz.
- Se já existir autenticação no backend, aplique-a também à rota de TTS. Se não existir, não crie um sistema de autenticação nesta tarefa.
- Valide o texto recebido pela rota e imponha um limite razoável de tamanho.

## 5. Contrato interno de TTS

Salvo se o projeto já tiver convenções diferentes, implemente:

- `POST /api/tts` recebendo JSON com o texto da resposta completa.
- Em caso de sucesso, retorno do áudio com o `Content-Type` correto para o formato gerado.
- Em caso de erro, JSON estruturado com código e mensagem segura, distinguindo pelo menos:
  - texto ausente ou inválido;
  - TTS não configurado por falta de credenciais;
  - falha ou timeout na Azure.

Para respostas longas:

- `speech_text_service.py` deve limpar e dividir o texto em trechos.
- Os trechos devem ser sintetizados e reproduzidos em sequência, sem sobreposição e com cancelamento entre eles.
- Não concatene arquivos de áudio de forma improvisada. Se um único áudio não for viável para textos longos, faça o menor ajuste de contrato necessário entre `tts_routes.py`, `ttsApi.ts` e `useTextToSpeech.ts`, documentando a decisão no resumo final.

## 6. Comportamento da interface

- A leitura em voz alta começa desativada por padrão.
- Persista a preferência do usuário no mecanismo já existente; se não houver um, use `localStorage` no frontend.
- Mostre estados compreensíveis: desativado, gerando áudio, falando e erro, sem poluir a interface.
- Permita parar imediatamente a geração ou a reprodução.
- Desativar a leitura durante uma fala interrompe o áudio na hora.
- Enviar uma nova mensagem ou iniciar uma nova resposta cancela qualquer áudio anterior.
- Se fizer sentido para a interface, permita parar com a tecla `Esc`, sem interferir na digitação ou em outros atalhos.
- Nunca reproduza dois áudios ao mesmo tempo.
- Ignore resultados atrasados de gerações canceladas ou respostas antigas.
- A geração e a reprodução não podem bloquear digitação, envio, navegação ou exibição do texto.
- Cada resposta completa deve ser lida no máximo uma vez, mesmo com re-renderizações.
- Não leia tokens ou trechos parciais durante streaming. Aguarde a resposta terminar.
- Não leia mensagens antigas ao abrir ou recarregar a aplicação.

## 7. Preparação do texto para fala

Em `speech_text_service.py`, prepare uma versão falável sem alterar o texto exibido:

- remova marcações de Markdown;
- não leia blocos de código literalmente; omita-os ou substitua-os por uma indicação breve, como “código omitido”;
- não leia URLs completas, tabelas complexas ou sequências longas de símbolos;
- remova ou normalize emojis e caracteres que prejudiquem a pronúncia;
- preserve números, datas, horários e valores de forma compreensível;
- escape corretamente o texto se SSML for utilizado;
- se não restar texto falável após a limpeza, não gere áudio e trate isso sem erro visível desnecessário.

## 8. Erros e funcionamento sem credenciais

Trate separadamente:

- credenciais ausentes ou inválidas;
- região ou voz inválida;
- falha de conexão ou timeout;
- erro retornado pela Azure;
- falha ao gerar, carregar ou reproduzir o áudio;
- cancelamento pelo usuário.

Em todos os casos:

- frontend e backend não devem fechar nem travar;
- a resposta em texto deve permanecer visível e utilizável;
- mostre uma mensagem clara e discreta, sem detalhes sensíveis;
- evite repetir o mesmo aviso a cada resposta quando as credenciais estiverem ausentes;
- não registre a chave da Azure nem dados sensíveis nos logs;
- libere recursos de áudio e URLs temporárias após reprodução, erro ou cancelamento.

Sem credenciais configuradas, o NEXO deve continuar funcionando normalmente apenas em texto.

## 9. Testes e qualidade

- Use a estrutura de testes já prevista em `backend/tests/`.
- Não chame o serviço pago da Azure em testes automatizados; use mocks ou dublês.
- Cubra, no mínimo:
  - limpeza de Markdown, código, links e emojis;
  - divisão de textos longos;
  - credenciais ausentes;
  - erro da Azure simulado;
  - montagem do SSML com voz, `pitch`, `range` e `rate` do preset robótico, incluindo escape de caracteres especiais do texto;
  - texto inválido na rota de TTS;
  - sucesso da rota retornando áudio simulado;
  - montagem do histórico com personalidade e limite de mensagens;
  - streaming da rota de chat com provedor de IA mockado, incluindo conclusão e erro;
  - rejeição de mensagem `system` enviada pelo cliente.
- Se já houver testes no frontend, cubra ativação/desativação, cancelamento e prevenção de áudios sobrepostos ou atrasados.
- Execute os scripts existentes de testes, lint, typecheck e build do frontend que forem aplicáveis. No backend Python, execute `pytest` e uma verificação de sintaxe/importação dos módulos alterados.
- No frontend, use os scripts do `package.json`. No backend, rode os testes com `pytest` a partir de `backend/` e valide a importação da aplicação FastAPI. Configure apenas o mínimo necessário para validar o que foi implementado e informe no resumo.
- Corrija apenas problemas causados por esta alteração. Se algo já falhava antes, informe separadamente.
- Não faça commit nem push, salvo se eu pedir explicitamente.

## Critérios de aceite

A tarefa estará concluída quando:

- [ ] a árvore de pastas tiver sido respeitada, sem estrutura paralela;
- [ ] existir um único `.env` e um único `.env.example`, ambos na raiz;
- [ ] o chatbot responder usando o deployment do Azure OpenAI configurado no `.env` da raiz;
- [ ] a resposta em texto aparecer em streaming e continuar visível mesmo se o TTS falhar;
- [ ] com a leitura ativada, o NEXO falar a resposta completa em português do Brasil, com voz mais grave, uniforme e robótica, configurável pelas variáveis de prosódia;
- [ ] com a leitura desativada, nenhum áudio for gerado;
- [ ] for possível parar a fala imediatamente;
- [ ] uma nova mensagem cancelar o áudio anterior;
- [ ] a interface não travar durante geração ou reprodução;
- [ ] a chave da Azure existir somente no `.env` da raiz, ser lida apenas pelo backend e nunca chegar ao frontend;
- [ ] sem credenciais, o assistente continuar funcionando em texto e mostrar um aviso claro;
- [ ] erros de rede, Azure ou reprodução não encerrarem a aplicação;
- [ ] `scripts/criar_estrutura_nexo.py` continuar coerente com a árvore final;
- [ ] os testes e verificações aplicáveis tiverem sido executados.

## Resumo final obrigatório

Ao terminar, apresente:

1. Um resumo breve do que já existia, do que era TODO, de qual provedor/modelo de IA foi integrado e de como o TTS foi conectado ao fim do streaming da resposta.
2. A lista de arquivos criados ou alterados e o papel de cada um.
3. As variáveis de ambiente que preciso preencher no `.env` da raiz, sem valores reais.
4. Os comandos para instalar dependências, iniciar backend e frontend e rodar os testes.
5. Como ativar, desativar e interromper a leitura em voz alta.
6. Os resultados de testes, lint, typecheck e build executados.
7. Qualquer limitação, decisão importante ou bloqueio encontrado.

Se alguma parte do projeto impedir uma implementação correta e segura, pare antes de fazer uma solução improvisada, explique o bloqueio com base nos arquivos analisados e indique exatamente o que falta.
