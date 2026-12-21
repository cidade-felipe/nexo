# NEXO

Assistente pessoal com interface de chat e leitura das respostas em voz alta usando Azure Speech Text-to-Speech.

## Estrutura

- `frontend/`: interface do chat e controles de voz.
- `backend/`: API em Python (FastAPI) do assistente e integração com a Azure Speech.
- `docs/`: documentação do projeto.
- `scripts/`: scripts utilitários, incluindo o gerador da estrutura.

## Configuração

Preencha `AZURE_SPEECH_KEY` e `AZURE_SPEECH_REGION` no `.env` da raiz do projeto.

Somente o backend lê esse arquivo. Nunca exponha a chave da Azure ao frontend nem faça commit do `.env`.
