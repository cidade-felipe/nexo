# NEXO

Assistente pessoal com presença robótica animada, conversa em streaming pelo Azure OpenAI e leitura opcional das respostas pelo Azure Speech Text-to-Speech. O frontend usa React, Vite e TypeScript; o backend usa FastAPI.

## Configuração

Copie `.env.example` para `.env` somente na raiz e preencha:

- `AI_PROVIDER=azure_openai`;
- `AI_MODEL` com o nome do deployment (não necessariamente o nome-base do modelo);
- `AZURE_OPENAI_API_KEY` e `AZURE_OPENAI_ENDPOINT`;
- `AZURE_OPENAI_IMAGE_MODEL` com o nome exato do deployment de imagens (padrão `gpt-image-2.6-sunburst`); deixe `AZURE_OPENAI_IMAGE_API_KEY` e `AZURE_OPENAI_IMAGE_ENDPOINT` vazios para reutilizar as credenciais do chat, ou preencha ambos se a implantação estiver em outra conta/recurso;
- `AI_MAX_OUTPUT_TOKENS` conforme o limite desejado;
- `AZURE_SPEECH_KEY` e `AZURE_SPEECH_REGION`;
- `AZURE_SPEECH_ENABLED=true` somente depois que o recurso Azure Speech estiver pronto;
- voz, idioma e prosódia em `AZURE_SPEECH_VOICE`, `AZURE_SPEECH_LANGUAGE`, `AZURE_SPEECH_PITCH`, `AZURE_SPEECH_RANGE` e `AZURE_SPEECH_RATE`;
- `PORT` e `FRONTEND_URL` se os padrões `3000` e `http://localhost:5173` não servirem.

O backend normaliza o endpoint do Azure OpenAI para `/openai/v1/`. `AZURE_OPENAI_API_VERSION` fica disponível para uma futura alternativa por Chat Completions, mas não é usada pela Responses API v1. Consulte a [Responses API no Azure](https://learn.microsoft.com/azure/ai-services/openai/chatgpt-quickstart?pivots=programming-language-python), a [lista de vozes](https://learn.microsoft.com/azure/ai-services/speech-service/language-support) e a [documentação de prosódia SSML](https://learn.microsoft.com/azure/ai-services/speech-service/speech-synthesis-markup-voice).

A API rejeita requisições de mutação enviadas por uma origem de navegador diferente de `FRONTEND_URL`. Corpos HTTP têm limite de 32 MiB; áudio para detecção de idioma e SDP WebRTC têm os limites menores de 5.000.000 e 200.000 bytes, respectivamente. O backend é destinado ao uso local: ele não implementa autenticação de contas e não deve ser exposto diretamente à rede.

Nunca exponha o `.env` ao frontend ou faça commit dele. `AZURE_SPEECH_ENABLED` começa como `false`: nesse modo o controle de voz fica indisponível e o chat em texto continua funcionando normalmente, mesmo que existam valores antigos de Speech. Sem as credenciais do deployment de IA, a API inicia e o chat mostra um erro de configuração.

Para criar uma imagem, escreva a descrição no campo de mensagem e use o botão **✦** ao lado de **Enviar**. Para editar, anexe uma imagem PNG/JPEG, descreva a alteração e use o botão **✎**. A imagem original e o resultado aparecem na conversa. A geração usa o deployment indicado em `AZURE_OPENAI_IMAGE_MODEL`; a chave fica somente no backend.

Para gerar vídeo, escreva uma descrição e use o botão **▶**; anexe também uma imagem para animá-la. O NEXO envia a requisição ao deployment Fal-LTX-2.5-Pro e reproduz o MP4 com o áudio sincronizado. Configure `AZURE_FAL_VIDEO_API_KEY`, `AZURE_FAL_VIDEO_ENDPOINT` (host do recurso Foundry) e `AZURE_FAL_VIDEO_MODEL` (nome do deployment). O padrão gera 6 segundos em 720p com áudio. O vídeo é retornado pelo backend como MP4 e não fica salvo após a sessão. A integração Fal no Foundry está em preview e envia os dados à infraestrutura operada pela Fal, fora das instalações Microsoft; revise os termos e requisitos de privacidade antes de enviar conteúdo sensível.

As conversas ao vivo e imagens associadas são armazenadas em PostgreSQL. Preencha `DATABASE_HOST`, `DATABASE_PORT`, `DATABASE_NAME`, `DATABASE_USER` e `DATABASE_PASSWORD` no `.env` da raiz; `DATABASE_SSLMODE` controla TLS (`prefer` para instalação local, `require` para banco remoto). Os campos são enviados separadamente ao driver, então a senha pode conter `@`, `:`, `/` e outros caracteres sem escape de URL. Coloque a senha entre aspas no `.env` se ela tiver espaços ou `#`. Também é possível deixar os campos separados vazios e configurar `DATABASE_URL`. Crie o banco antes de iniciar o NEXO; o schema e as tabelas são criados ou atualizados na primeira operação. O arquivo SQLite antigo não é migrado nem usado.

### Histórico e memória pessoal

O PostgreSQL mantém o perfil local do NEXO, as sessões e mensagens da conversa ao vivo, as imagens associadas e a memória pessoal em tabelas separadas (`nexo_users`, `voice_sessions`, `voice_messages`, `voice_images` e `user_memories`). A memória não é uma cópia do histórico: ela guarda informações estáveis que você escolher, como identidade, preferências e projetos.

Abra **Conversas e memória** na interface para adicionar uma memória, escolher sua categoria, editar ou esquecer um registro. O NEXO não salva automaticamente cada fala; isso evita transformar comentários passageiros em lembranças permanentes. Cada memória registra as datas de criação e atualização e sua origem. As memórias são incluídas nas conversas de texto quando combinam com a pergunta e são disponibilizadas ao GPT-Live em contexto limitado. O perfil atual é local e único; não há autenticação ou separação de dados entre contas.

O histórico bruto persistido atualmente é o das conversas ao vivo. As mensagens do chat de texto comum continuam no estado da página e não são retomadas após recarregar o navegador. A memória pessoal, por outro lado, continua disponível nos dois modos.

## Instalação e execução

No PowerShell, a partir da raiz:

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r requirements.txt
Set-Location backend
..\venv\Scripts\python.exe -m uvicorn app.main:app --reload --port 3000
```

Em outro terminal:

```powershell
Set-Location frontend
npm install
npm run dev
```

O Vite encaminha `/api` para `http://localhost:3000`, sem disponibilizar segredos ao navegador.

## Leitura em voz alta

A voz começa desativada. Use o botão **Voz desativada** para ativá-la; a preferência fica no navegador. Cada resposta só é enviada ao TTS depois do fim do streaming. Clique em **Parar**, pressione `Esc`, desative a voz ou envie outra mensagem para cancelar geração/reprodução.

Respostas longas são limpas e divididas no backend. A API devolve uma fila JSON de trechos MP3 em base64, reproduzidos sequencialmente pelo navegador, sem concatenar arquivos de áudio.

## Testes e verificações

```powershell
Set-Location backend
..\venv\Scripts\python.exe -m pytest
..\venv\Scripts\python.exe -m compileall app

Set-Location ..\frontend
npm run typecheck
npm run build
```
