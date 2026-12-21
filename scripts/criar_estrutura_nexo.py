#!/usr/bin/env python3
"""Cria a estrutura inicial de pastas e arquivos do assistente NEXO.

Uso:
   python scripts/criar_estrutura_nexo.py .
   python criar_estrutura_nexo.py
   python criar_estrutura_nexo.py meu-projeto
   python criar_estrutura_nexo.py meu-projeto --force

Este arquivo foi feito para ficar em ``scripts/criar_estrutura_nexo.py``.
Executando-o a partir da raiz do projeto com ``.`` como destino, ele cria
``frontend/``, ``backend/`` e o restante ao lado da pasta ``scripts/``.

Sem argumentos, cria uma pasta chamada ``nexo`` no diretório atual e copia
este script para ``nexo/scripts/criar_estrutura_nexo.py``.
Arquivos existentes são preservados. Com ``--force``, os arquivos gerados
podem ser sobrescritos, exceto o ``.env`` da raiz, que nunca é substituído.
"""

from __future__ import annotations

import argparse
import json
import shutil
import sys
from pathlib import Path


DIRECTORIES = [
   "frontend/src/components/chat",
   "frontend/src/components/voice",
   "frontend/src/hooks",
   "frontend/src/services",
   "frontend/src/types",
   "backend/src/config",
   "backend/src/routes",
   "backend/src/services",
   "backend/src/middleware",
   "backend/tests",
   "docs",
   "scripts",
]


def _stub(descricao: str) -> str:
   """Retorna um comentário inicial para arquivos TypeScript/TSX."""
   return f"// TODO: {descricao}\n"


FILES: dict[str, str] = {
   # Frontend: interface do chat
   "frontend/src/components/chat/ChatWindow.tsx": _stub(
      "implementar a janela principal do chat."
   ),
   "frontend/src/components/chat/MessageBubble.tsx": _stub(
      "implementar a exibição de cada mensagem."
   ),
   "frontend/src/components/chat/MessageInput.tsx": _stub(
      "implementar o campo de envio de mensagens."
   ),
   # Frontend: controles de voz
   "frontend/src/components/voice/VoiceToggle.tsx": _stub(
      "implementar o botão para ativar/desativar a leitura em voz alta."
   ),
   "frontend/src/components/voice/SpeakingIndicator.tsx": _stub(
      "implementar o indicador visual de geração/reprodução do áudio."
   ),
   # Frontend: estado e comunicação com o backend
   "frontend/src/hooks/useChat.ts": _stub(
      "implementar o estado e o fluxo de mensagens do chat."
   ),
   "frontend/src/hooks/useTextToSpeech.ts": _stub(
      "controlar reprodução, parada e cancelamento do áudio."
   ),
   "frontend/src/services/chatApi.ts": _stub(
      "implementar as chamadas de chat para o backend."
   ),
   "frontend/src/services/ttsApi.ts": _stub(
      "enviar o texto ao backend e receber o áudio gerado."
   ),
   "frontend/src/types/chat.ts": _stub("definir os tipos das mensagens do chat."),
   "frontend/src/types/tts.ts": _stub("definir os tipos relacionados ao TTS."),
   "frontend/src/App.tsx": _stub("montar a tela principal do NEXO."),
   "frontend/src/main.tsx": _stub("inicializar a aplicação frontend."),
   "frontend/package.json": json.dumps(
      {
         "name": "nexo-frontend",
         "version": "0.1.0",
         "private": True,
         "type": "module",
         "scripts": {},
      },
      indent=2,
   )
   + "\n",
   # Backend: configuração, rotas e serviços
   "backend/src/config/env.ts": _stub(
      "ler o .env da raiz do projeto e validar as variáveis do backend."
   ),
   "backend/src/routes/chatRoutes.ts": _stub("implementar as rotas do chat."),
   "backend/src/routes/ttsRoutes.ts": _stub(
      "implementar a rota de TTS, por exemplo POST /api/tts."
   ),
   "backend/src/services/assistantService.ts": _stub(
      "implementar a comunicação com o modelo/assistente."
   ),
   "backend/src/services/azureSpeechService.ts": _stub(
      "implementar a integração com o Azure Speech Text-to-Speech."
   ),
   "backend/src/services/speechTextService.ts": _stub(
      "limpar Markdown/links/código e dividir textos longos para leitura."
   ),
   "backend/src/middleware/errorHandler.ts": _stub(
      "implementar o tratamento centralizado de erros."
   ),
   "backend/src/app.ts": _stub("configurar a aplicação e registrar as rotas."),
   "backend/src/server.ts": _stub("iniciar o servidor backend."),
   # Backend: testes
   "backend/tests/azureSpeechService.test.ts": _stub(
      "testar o serviço da Azure usando mocks, sem chamar a API real."
   ),
   "backend/tests/speechTextService.test.ts": _stub(
      "testar a limpeza e a divisão do texto para fala."
   ),
   "backend/tests/ttsRoutes.test.ts": _stub("testar a rota de TTS."),
   "backend/package.json": json.dumps(
      {
         "name": "nexo-backend",
         "version": "0.1.0",
         "private": True,
         "type": "module",
         "scripts": {},
      },
      indent=2,
   )
   + "\n",
   # Raiz do projeto: um único par .env/.env.example, lido pelo backend.
   # O frontend não deve ler este arquivo, pois ele contém a chave da Azure.
   ".env": (
      "AZURE_SPEECH_KEY=\n"
      "AZURE_SPEECH_REGION=\n"
      "AZURE_SPEECH_VOICE=pt-BR-AntonioNeural\n"
      "AZURE_SPEECH_LANGUAGE=pt-BR\n"
      "AZURE_SPEECH_PITCH=-15%\n"
      "AZURE_SPEECH_RANGE=-40%\n"
      "AZURE_SPEECH_RATE=-5%\n"
      "PORT=3000\n"
      "FRONTEND_URL=http://localhost:5173\n"
   ),
   ".env.example": (
      "AZURE_SPEECH_KEY=sua-chave-da-azure\n"
      "AZURE_SPEECH_REGION=sua-regiao-da-azure\n"
      "AZURE_SPEECH_VOICE=pt-BR-AntonioNeural\n"
      "AZURE_SPEECH_LANGUAGE=pt-BR\n"
      "AZURE_SPEECH_PITCH=-15%\n"
      "AZURE_SPEECH_RANGE=-40%\n"
      "AZURE_SPEECH_RATE=-5%\n"
      "PORT=3000\n"
      "FRONTEND_URL=http://localhost:5173\n"
   ),
   "docs/.gitkeep": "",
   ".gitignore": (
      "node_modules/\n"
      "dist/\n"
      "build/\n"
      ".env\n"
      ".env.*\n"
      "!.env.example\n"
      "**/.env\n"
      "**/.env.*\n"
      "!**/.env.example\n"
      "*.log\n"
      ".DS_Store\n"
   ),
   "README.md": (
      "# NEXO\n\n"
      "Assistente pessoal com interface de chat e leitura das respostas "
      "em voz alta usando Azure Speech Text-to-Speech.\n\n"
      "## Estrutura\n\n"
      "- `frontend/`: interface do chat e controles de voz.\n"
      "- `backend/`: API do assistente e integração com a Azure Speech.\n"
      "- `docs/`: documentação do projeto.\n"
      "- `scripts/`: scripts utilitários, incluindo o gerador da estrutura.\n\n"
      "## Configuração\n\n"
      "Preencha `AZURE_SPEECH_KEY` e `AZURE_SPEECH_REGION` no `.env` "
      "da raiz do projeto.\n\n"
      "Somente o backend lê esse arquivo. Nunca exponha a chave da Azure "
      "ao frontend nem faça commit do `.env`.\n"
   ),
}


def create_structure(root: Path, force: bool = False) -> tuple[list[Path], list[Path]]:
   """Cria pastas e arquivos em ``root`` e retorna (criados, preservados)."""
   if root.exists() and not root.is_dir():
      raise NotADirectoryError(f"O destino já existe e não é uma pasta: {root}")

   root.mkdir(parents=True, exist_ok=True)

   for directory in DIRECTORIES:
      (root / directory).mkdir(parents=True, exist_ok=True)

   created: list[Path] = []
   preserved: list[Path] = []

   for relative_path, content in FILES.items():
      destination = root / relative_path
      destination.parent.mkdir(parents=True, exist_ok=True)

      # Nunca sobrescreva o .env real, nem mesmo com --force: ele pode
      # conter a chave da Azure já preenchida.
      if destination.exists() and (not force or relative_path == ".env"):
         preserved.append(destination)
         continue

      destination.write_text(content, encoding="utf-8", newline="\n")
      created.append(destination)

   # O gerador também faz parte da estrutura: ele fica em scripts/.
   # Se já estiver sendo executado a partir desse local, é preservado.
   script_source = Path(__file__).resolve()
   script_destination = root / "scripts" / "criar_estrutura_nexo.py"
   script_destination.parent.mkdir(parents=True, exist_ok=True)

   if script_destination.resolve() == script_source:
      preserved.append(script_destination)
   elif script_destination.exists() and not force:
      preserved.append(script_destination)
   else:
      shutil.copyfile(script_source, script_destination)
      created.append(script_destination)

   return created, preserved


def main() -> int:
   parser = argparse.ArgumentParser(
      description="Cria a estrutura inicial de pastas e arquivos do NEXO."
   )
   parser.add_argument(
      "destino",
      nargs="?",
      default="nexo",
      help="pasta onde a estrutura será criada (padrão: nexo; use . para a pasta atual)",
   )
   parser.add_argument(
      "--force",
      action="store_true",
      help="sobrescreve arquivos gerados já existentes, exceto o .env da raiz",
   )
   args = parser.parse_args()

   root = Path(args.destino).expanduser()

   try:
      created, preserved = create_structure(root, force=args.force)
   except OSError as error:
      print(f"Erro ao criar a estrutura: {error}", file=sys.stderr)
      return 1

   print(f"Estrutura do NEXO pronta em: {root.resolve()}")
   print(f"Arquivos criados/atualizados: {len(created)}")
   print(f"Arquivos existentes preservados: {len(preserved)}")

   if preserved:
      print("\nPreservados (não foram sobrescritos):")
      for path in preserved:
         print(f"  - {path.relative_to(root) if root != Path('.') else path}")

   print("\nPróximo passo: preencha AZURE_SPEECH_KEY e AZURE_SPEECH_REGION")
   print(f"em {root / '.env'} (não faça commit desse arquivo).")
   return 0


if __name__ == "__main__":
   raise SystemExit(main())
