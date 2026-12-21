# Tarefa: adicionar síntese de fala (TTS) ao NEXO

Você está trabalhando no repositório do NEXO, um assistente pessoal estilo Jarvis, organizado em frontend e backend separados.

## Objetivo

Adicionar leitura em voz alta das respostas do assistente usando o Azure Speech Text-to-Speech, com voz neural em português do Brasil.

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
│   ├── src/
│   │   ├── config/
│   │   │   └── env.ts
│   │   ├── routes/
│   │   │   ├── chatRoutes.ts
│   │   │   └── ttsRoutes.ts
│   │   ├── services/
│   │   │   ├── assistantService.ts
│   │   │   ├── azureSpeechService.ts
│   │   │   └── speechTextService.ts
│   │   ├── middleware/
│   │   │   └── errorHandler.ts
│   │   ├── app.ts
│   │   └── server.ts
│   ├── tests/
│   │   ├── azureSpeechService.test.ts
│   │   ├── speechTextService.test.ts
│   │   └── ttsRoutes.test.ts
│   └── package.json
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
- Só crie arquivos novos se forem indispensáveis para a stack funcionar, como arquivos de configuração do TypeScript, do bundler ou o HTML de entrada do frontend. Coloque-os no local convencional de `frontend/` ou `backend/` e justifique no resumo final.
- Se criar ou remover arquivos da estrutura, atualize também `scripts/criar_estrutura_nexo.py` para o gerador continuar reproduzindo a árvore atual. Teste o gerador somente em uma pasta temporária; nunca execute-o com `--force` na raiz do repositório.
- Preserve alterações não commitadas já existentes. Não reverta trabalho do usuário.
- Não leia nem imprima valores reais do `.env` da raiz. Use `.env.example` para conhecer os nomes das variáveis.

## Fora do escopo

Nesta tarefa, não implemente:

- reconhecimento de voz ou speech-to-text;
- palavra de ativação, como “NEXO”;
- mudanças no modelo de IA, no prompt ou na personalidade do assistente;
- um sistema novo de autenticação;
- refatorações ou funcionalidades não relacionadas à leitura em voz alta.

## 1. Análise inicial obrigatória

Antes de alterar qualquer arquivo:

1. Verifique o estado do Git.
2. Leia o README, os dois `package.json`, `.env.example`, os arquivos de configuração existentes e os arquivos da árvore acima.
3. Identifique:
   - framework e dependências já definidos no frontend e no backend;
   - se os arquivos contêm implementação real ou apenas comentários TODO;
   - fluxo atual de envio da pergunta e recebimento da resposta;
   - se a resposta do assistente chega de uma vez ou por streaming;
   - como mensagens são identificadas e como o fim de uma resposta é detectado;
   - convenções atuais de rotas, erros, estado, estilos e testes;
   - variáveis já documentadas no `.env.example` da raiz.
4. Se o frontend ainda não tiver framework definido, use React + Vite + TypeScript, coerente com os arquivos `.tsx`. Se o backend ainda não tiver framework definido, use Node.js + Express + TypeScript. Se já houver outra stack definida, siga a existente.
5. Se o fluxo de chat ainda estiver apenas como TODO, implemente somente o mínimo necessário para a resposta completa do assistente chegar à interface e disparar o TTS, sem trocar o provedor de IA nem inventar uma integração nova com modelo.

Depois dessa análise, implemente a funcionalidade sem esperar aprovação, salvo se existir um bloqueio real ou uma decisão de produto que não possa ser inferida com segurança.

## 2. Responsabilidade de cada arquivo

### Frontend

- `frontend/src/types/chat.ts`: tipos das mensagens, incluindo identificador único, autor, conteúdo e estado da resposta, como em andamento, completa ou erro, conforme o fluxo existente.
- `frontend/src/types/tts.ts`: tipos da leitura em voz alta, incluindo estados como desativado, ocioso, gerando, falando e erro.
- `frontend/src/services/chatApi.ts`: comunicação de chat com o backend, preservando o contrato atual.
- `frontend/src/services/ttsApi.ts`: chamada ao endpoint de TTS do backend, com suporte a cancelamento por `AbortSignal`, retornando o áudio em formato reproduzível pelo navegador. Este arquivo nunca deve chamar a Azure diretamente nem conhecer a chave.
- `frontend/src/hooks/useChat.ts`: estado das mensagens e detecção confiável de quando uma resposta do assistente terminou. Deve permitir disparar a leitura uma única vez por mensagem completa, sem depender de re-renderizações.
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

- `backend/src/config/env.ts`: leitura e validação das variáveis do `.env` da raiz do projeto. O caminho do arquivo deve ser resolvido a partir da estrutura do projeto, sem depender da pasta de onde o servidor foi iniciado. A ausência das credenciais da Azure não deve impedir o backend e o chat em texto de iniciarem; ela deve apenas marcar o TTS como não configurado.
- `backend/src/services/assistantService.ts`: lógica atual do assistente. Não altere modelo, prompt ou personalidade por causa desta tarefa.
- `backend/src/routes/chatRoutes.ts`: rotas atuais do chat. Preserve o contrato existente.
- `backend/src/services/speechTextService.ts`: preparação do texto para fala, incluindo remoção de Markdown, links, emojis e blocos de código, normalização básica e divisão de textos longos em trechos adequados aos limites documentados da Azure.
- `backend/src/services/azureSpeechService.ts`: único arquivo que conversa com a Azure Speech. Deve encapsular autenticação, voz, idioma, formato de áudio, timeout e tradução de erros, sem expor a chave. Também deve montar o SSML com o efeito de voz robótica configurado no ambiente, escapando o texto e validando os valores de prosódia antes de inseri-los no XML.
- `backend/src/routes/ttsRoutes.ts`: endpoint interno de TTS, preferencialmente `POST /api/tts`, seguindo as convenções de rotas já existentes. Valida a entrada, usa `speechTextService` e `azureSpeechService` e retorna áudio ou erro estruturado.
- `backend/src/middleware/errorHandler.ts`: tratamento consistente de erros, sem vazar segredos ou detalhes internos sensíveis.
- `backend/src/app.ts`: registro das rotas de chat e TTS e dos middlewares existentes, incluindo CORS se já fizer parte do projeto.
- `backend/src/server.ts`: inicialização do servidor usando a porta definida no ambiente.
- `backend/tests/speechTextService.test.ts`: testes de limpeza e divisão do texto.
- `backend/tests/azureSpeechService.test.ts`: testes do serviço da Azure usando mocks, sem chamar a API real.
- `backend/tests/ttsRoutes.test.ts`: testes da rota de TTS, incluindo texto inválido, credenciais ausentes e erro da Azure simulado.
- `backend/package.json`: dependências e scripts do backend.

### Raiz, documentação e scripts

- `.env`: valores reais das variáveis, somente na raiz e nunca commitado.
- `.env.example`: nomes das variáveis com valores fictícios, somente na raiz.
- `README.md`: documente como configurar as variáveis no `.env` da raiz, iniciar frontend e backend e ativar a leitura em voz alta.
- `docs/`: use apenas se já houver documentação detalhada do projeto ou se a explicação não couber bem no README.
- `scripts/criar_estrutura_nexo.py`: gerador da árvore. Só altere se a estrutura de arquivos mudar.
- `.gitignore`: garanta que o `.env` da raiz esteja ignorado e que `.env.example` continue versionável.

## 3. Integração com Azure Speech

Use o Azure Speech Text-to-Speech somente a partir do backend.

- Consulte a documentação oficial da Microsoft antes de implementar.
- Não invente endpoints, cabeçalhos, formatos de autenticação, nomes de vozes ou parâmetros.
- Prefira o SDK oficial da Azure para Node.js, se compatível com a stack do backend. Caso contrário, use a API REST oficial documentada.
- A voz deve ser neural, em português do Brasil e configurável.
- Use `pt-BR-AntonioNeural` como padrão somente se a documentação atual confirmar sua disponibilidade. Caso contrário, escolha outra voz neural `pt-BR` documentada e informe a escolha no resumo final.

### Voz mais robótica

O NEXO deve soar mais robótico, em um estilo Jarvis grave e controlado, sem perder a inteligibilidade. Não dependa apenas da troca de voz: gere SSML em `azureSpeechService.ts` usando o elemento `prosody` com os valores configuráveis do ambiente.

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

Valide `AZURE_SPEECH_PITCH`, `AZURE_SPEECH_RANGE` e `AZURE_SPEECH_RATE` em `backend/src/config/env.ts`, aceitando somente formatos documentados pela Azure, como percentuais relativos. Nunca insira valores do ambiente ou texto do usuário no SSML sem validação e escape, para evitar quebra ou injeção de XML.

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
- O frontend chama somente o backend do NEXO; quem chama a Azure é `azureSpeechService.ts`, usando as variáveis lidas pelo backend a partir do `.env` da raiz.
- Se já existir autenticação no backend, aplique-a também à rota de TTS. Se não existir, não crie um sistema de autenticação nesta tarefa.
- Valide o texto recebido pela rota e imponha um limite razoável de tamanho.

## 4. Contrato interno de TTS

Salvo se o projeto já tiver convenções diferentes, implemente:

- `POST /api/tts` recebendo JSON com o texto da resposta completa.
- Em caso de sucesso, retorno do áudio com o `Content-Type` correto para o formato gerado.
- Em caso de erro, JSON estruturado com código e mensagem segura, distinguindo pelo menos:
  - texto ausente ou inválido;
  - TTS não configurado por falta de credenciais;
  - falha ou timeout na Azure.

Para respostas longas:

- `speechTextService.ts` deve limpar e dividir o texto em trechos.
- Os trechos devem ser sintetizados e reproduzidos em sequência, sem sobreposição e com cancelamento entre eles.
- Não concatene arquivos de áudio de forma improvisada. Se um único áudio não for viável para textos longos, faça o menor ajuste de contrato necessário entre `ttsRoutes.ts`, `ttsApi.ts` e `useTextToSpeech.ts`, documentando a decisão no resumo final.

## 5. Comportamento da interface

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

## 6. Preparação do texto para fala

Em `speechTextService.ts`, prepare uma versão falável sem alterar o texto exibido:

- remova marcações de Markdown;
- não leia blocos de código literalmente; omita-os ou substitua-os por uma indicação breve, como “código omitido”;
- não leia URLs completas, tabelas complexas ou sequências longas de símbolos;
- remova ou normalize emojis e caracteres que prejudiquem a pronúncia;
- preserve números, datas, horários e valores de forma compreensível;
- escape corretamente o texto se SSML for utilizado;
- se não restar texto falável após a limpeza, não gere áudio e trate isso sem erro visível desnecessário.

## 7. Erros e funcionamento sem credenciais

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

## 8. Testes e qualidade

- Use a estrutura de testes já prevista em `backend/tests/`.
- Não chame o serviço pago da Azure em testes automatizados; use mocks ou dublês.
- Cubra, no mínimo:
  - limpeza de Markdown, código, links e emojis;
  - divisão de textos longos;
  - credenciais ausentes;
  - erro da Azure simulado;
  - montagem do SSML com voz, `pitch`, `range` e `rate` do preset robótico, incluindo escape de caracteres especiais do texto;
  - texto inválido na rota de TTS;
  - sucesso da rota retornando áudio simulado.
- Se já houver testes no frontend, cubra ativação/desativação, cancelamento e prevenção de áudios sobrepostos ou atrasados.
- Execute os scripts existentes de testes, lint, typecheck e build do frontend e do backend que forem aplicáveis.
- Se esses scripts ainda não existirem nos `package.json`, configure apenas o mínimo necessário para validar o que foi implementado e informe no resumo.
- Corrija apenas problemas causados por esta alteração. Se algo já falhava antes, informe separadamente.
- Não faça commit nem push, salvo se eu pedir explicitamente.

## Critérios de aceite

A tarefa estará concluída quando:

- [ ] a árvore de pastas tiver sido respeitada, sem estrutura paralela;
- [ ] existir um único `.env` e um único `.env.example`, ambos na raiz;
- [ ] a resposta em texto continuar aparecendo normalmente;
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

1. Um resumo breve do que já existia, do que era TODO e de como o TTS foi conectado ao fluxo de respostas.
2. A lista de arquivos criados ou alterados e o papel de cada um.
3. As variáveis de ambiente que preciso preencher no `.env` da raiz, sem valores reais.
4. Os comandos para instalar dependências, iniciar backend e frontend e rodar os testes.
5. Como ativar, desativar e interromper a leitura em voz alta.
6. Os resultados de testes, lint, typecheck e build executados.
7. Qualquer limitação, decisão importante ou bloqueio encontrado.

Se alguma parte do projeto impedir uma implementação correta e segura, pare antes de fazer uma solução improvisada, explique o bloqueio com base nos arquivos analisados e indique exatamente o que falta.
