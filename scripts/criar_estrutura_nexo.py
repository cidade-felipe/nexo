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
   "backend/app/config",
   "backend/app/routes",
   "backend/app/services",
   "backend/app/middleware",
   "backend/app/schemas",
   "backend/tests",
   "docs",
   "scripts",
]


def _stub(descricao: str) -> str:
   """Retorna um comentário inicial para arquivos TypeScript/TSX."""
   return f"// TODO: {descricao}\n"


def _py_stub(descricao: str) -> str:
   """Retorna uma docstring inicial para arquivos Python do backend."""
   return f'"""TODO: {descricao}"""\n'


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
   "frontend/src/components/voice/RobotAvatar.tsx": _stub(
      "implementar a presença visual animada do NEXO."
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
   "frontend/src/services/imageApi.ts": _stub(
      "implementar as chamadas de geração de imagem para o backend."
   ),
   "frontend/src/services/ttsApi.ts": _stub(
      "enviar o texto ao backend e receber o áudio gerado."
   ),
   "frontend/src/types/chat.ts": _stub("definir os tipos das mensagens do chat."),
   "frontend/src/types/tts.ts": _stub("definir os tipos relacionados ao TTS."),
   "frontend/src/App.tsx": _stub("montar a tela principal do NEXO."),
   "frontend/src/main.tsx": _stub("inicializar a aplicação frontend."),
   "frontend/src/vite-env.d.ts": '/// <reference types="vite/client" />\n',
   "frontend/src/styles.css": "/* Estilos da interface do NEXO. */\n",
   "frontend/index.html": (
      '<!doctype html>\n<html lang="pt-BR"><head><meta charset="UTF-8">'
      '<meta name="viewport" content="width=device-width,initial-scale=1.0">'
      '<title>NEXO</title></head><body><div id="root"></div>'
      '<script type="module" src="/src/main.tsx"></script></body></html>\n'
   ),
   "frontend/tsconfig.json": json.dumps(
      {"files": [], "references": [{"path": "./tsconfig.app.json"}, {"path": "./tsconfig.node.json"}]},
      indent=2,
   ) + "\n",
   "frontend/tsconfig.app.json": "{}\n",
   "frontend/tsconfig.node.json": json.dumps(
      {"compilerOptions": {"noEmit": True}, "include": ["vite.config.ts"]}, indent=2
   ) + "\n",
   "frontend/vite.config.ts": "// Configuração do Vite e proxy /api.\n",
   "frontend/package.json": json.dumps(
      {
         "name": "nexo-frontend",
         "version": "0.1.0",
         "private": True,
         "type": "module",
         "scripts": {"dev": "vite", "build": "tsc -b && vite build", "typecheck": "tsc --noEmit"},
         "dependencies": {"react": "19.3.1", "react-dom": "19.3.1"},
         "devDependencies": {
            "@types/react": "19.3.4",
            "@types/react-dom": "19.3.0",
            "@vitejs/plugin-react": "6.3.1",
            "typescript": "7.1.2",
            "vite": "8.4.5",
         },
      },
      indent=2,
   )
   + "\n",
   # Backend em Python (FastAPI): configuração, rotas e serviços
   "backend/app/__init__.py": _py_stub("pacote principal do backend do NEXO."),
   "backend/app/config/__init__.py": _py_stub("pacote de configuração do backend."),
   "backend/app/config/env.py": _py_stub(
      "ler o .env da raiz do projeto e validar as variáveis do backend."
   ),
   "backend/app/config/personality.py": _py_stub(
      "definir o prompt de sistema e a personalidade do NEXO."
   ),
   "backend/app/routes/__init__.py": _py_stub("pacote de rotas do backend."),
   "backend/app/routes/chat_routes.py": _py_stub(
      "implementar as rotas do chat com FastAPI."
   ),
   "backend/app/routes/tts_routes.py": _py_stub(
      "implementar a rota de TTS, por exemplo POST /api/tts."
   ),
   "backend/app/routes/image_routes.py": _py_stub(
      "implementar a rota de geração de imagens do NEXO."
   ),
   "backend/app/routes/video_routes.py": _py_stub(
      "implementar a rota de geração de vídeos do NEXO."
   ),
   "backend/app/services/__init__.py": _py_stub("pacote de serviços do backend."),
   "backend/app/services/assistant_service.py": _py_stub(
      "orquestrar histórico, personalidade e resposta do chatbot."
   ),
   "backend/app/services/voice_live_store.py": _py_stub(
      "persistir sessões, mensagens e imagens em PostgreSQL."
   ),
   "backend/app/services/image_generation_service.py": _py_stub(
      "integrar a geração de imagens com o deployment configurado."
   ),
   "backend/app/services/video_generation_service.py": _py_stub(
      "integrar a geração de vídeos com o deployment Fal configurado."
   ),
   "backend/app/services/ai_client.py": _py_stub(
      "adaptar o provedor de IA configurado, com Azure OpenAI como padrão."
   ),
   "backend/app/services/azure_speech_service.py": _py_stub(
      "implementar a integração com o Azure Speech Text-to-Speech, "
      "incluindo o SSML da voz robótica."
   ),
   "backend/app/services/speech_text_service.py": _py_stub(
      "limpar Markdown/links/código e dividir textos longos para leitura."
   ),
   "backend/app/middleware/__init__.py": _py_stub(
      "pacote de middlewares e tratadores de erro do backend."
   ),
   "backend/app/middleware/error_handler.py": _py_stub(
      "registrar o tratamento centralizado de erros do FastAPI."
   ),
   "backend/app/middleware/origin_check.py": _py_stub(
      "rejeitar mutações iniciadas por páginas de origens não permitidas."
   ),
   "backend/app/middleware/request_size_limit.py": _py_stub(
      "limitar o tamanho do corpo HTTP antes de carregá-lo em memória."
   ),
   "backend/app/schemas/__init__.py": _py_stub("pacote de schemas da API."),
   "backend/app/schemas/chat.py": _py_stub(
      "definir os modelos Pydantic de mensagens e requisições do chat."
   ),
   "backend/app/main.py": _py_stub(
      "criar a aplicação FastAPI, registrar rotas, CORS e erros; "
      "executar com uvicorn app.main:app."
   ),
   # Backend: testes em Python com pytest
   "backend/tests/test_azure_speech_service.py": _py_stub(
      "testar o serviço da Azure usando mocks, sem chamar a API real."
   ),
   "backend/tests/test_speech_text_service.py": _py_stub(
      "testar a limpeza e a divisão do texto para fala."
   ),
   "backend/tests/test_tts_routes.py": _py_stub("testar a rota de TTS."),
   "backend/tests/test_assistant_service.py": _py_stub(
      "testar histórico, personalidade e streaming com provedor de IA mockado."
   ),
   "backend/tests/test_chat_routes.py": _py_stub(
      "testar a rota de chat e seus erros com provedor de IA mockado."
   ),
   "backend/tests/test_image_generation_service.py": _py_stub(
      "testar a geração de imagens com o provedor mockado."
   ),
   "backend/tests/test_image_routes.py": _py_stub(
      "testar a rota de geração de imagens."
   ),
   "backend/tests/test_video_generation.py": _py_stub(
      "testar a geração e a rota de vídeos com o provedor mockado."
   ),
   "backend/tests/test_origin_check.py": _py_stub(
      "testar bloqueio de requisições de mutação cross-origin."
   ),
   "backend/tests/test_request_size_limit.py": _py_stub(
      "testar limite e replay dos corpos de requisição HTTP."
   ),
   "scripts/criar_tabelas_postgres.py": (
      "#!/usr/bin/env python3\n"
      '"""Cria as tabelas de conversas no PostgreSQL configurado no .env da raiz.\n\n'
      "Execute na raiz do projeto com:\n"
      "    python scripts/criar_tabelas_postgres.py\n"
      '"""\n\n'
      "from __future__ import annotations\n\n"
      "import sys\n"
      "from pathlib import Path\n\n\n"
      "PROJECT_ROOT = Path(__file__).resolve().parents[1]\n"
      'BACKEND_DIR = PROJECT_ROOT / "backend"\n'
      "sys.path.insert(0, str(BACKEND_DIR))\n\n"
      "from app.services.voice_live_store import (  # noqa: E402\n"
      "    DatabaseNotConfigured,\n"
      "    DatabaseUnavailable,\n"
      "    _connect,\n"
      ")\n\n\n"
      "def main() -> int:\n"
      "    try:\n"
      "        with _connect():\n"
      "            pass\n"
      "    except DatabaseNotConfigured:\n"
      '        print("Configure DATABASE_HOST, DATABASE_NAME e DATABASE_USER "\n'
      '              "(ou DATABASE_URL) no .env da raiz.")\n'
      "        return 1\n"
      "    except DatabaseUnavailable:\n"
      '        print("Não foi possível conectar ao PostgreSQL ou criar as tabelas. "\n'
      '              "Confira as configurações do .env e se o banco está acessível.")\n'
      "        return 1\n\n"
      '    print("Tabelas de conversas criadas ou já existentes no PostgreSQL.")\n'
      "    return 0\n\n\n"
      'if __name__ == "__main__":\n'
      "    raise SystemExit(main())\n"
   ),
   "requirements.txt": (
      "fastapi==0.168.4\n"
      "uvicorn[standard]==0.58.0\n"
      "python-dotenv==1.2.4\n"
      "openai==3.74.1\n"
      "azure-cognitiveservices-speech==1.53.2\n"
      "pytest==9.2.0\n"
      "pytest-asyncio==1.5.0\n"
      "httpx==0.29.0\n"
      "truststore==0.10.5\n"
      "psycopg[binary]==3.3.11\n"
   ),
   # Raiz do projeto: um único par .env/.env.example, lido pelo backend.
   # O frontend não deve ler este arquivo, pois ele contém a chave da Azure.
   ".env": (
      "AZURE_SPEECH_KEY=\n"
      "AZURE_SPEECH_REGION=\n"
      "AZURE_SPEECH_ENABLED=false\n"
      "AZURE_SPEECH_VOICE=pt-BR-AntonioNeural\n"
      "AZURE_SPEECH_LANGUAGE=pt-BR\n"
      "AZURE_SPEECH_PITCH=-15%\n"
      "AZURE_SPEECH_RANGE=-40%\n"
      "AZURE_SPEECH_RATE=-5%\n"
      "AI_PROVIDER=azure_openai\n"
      "AI_MODEL=\n"
      "AI_MAX_OUTPUT_TOKENS=800\n"
      "OPENAI_API_KEY=\n"
      "AZURE_OPENAI_API_KEY=\n"
      "AZURE_OPENAI_ENDPOINT=\n"
      "AZURE_OPENAI_API_VERSION=\n"
      "AZURE_OPENAI_IMAGE_API_KEY=\n"
      "AZURE_OPENAI_IMAGE_ENDPOINT=\n"
      "AZURE_OPENAI_IMAGE_MODEL=gpt-image-2.6-sunburst\n"
      "AZURE_FAL_VIDEO_API_KEY=\n"
      "AZURE_FAL_VIDEO_ENDPOINT=\n"
      "AZURE_FAL_VIDEO_MODEL=Fal-LTX-2.5-Pro\n"
      "DATABASE_HOST=localhost\n"
      "DATABASE_PORT=5432\n"
      "DATABASE_NAME=nexo\n"
      "DATABASE_USER=postgres\n"
      "DATABASE_PASSWORD=\n"
      "DATABASE_SSLMODE=prefer\n"
      "DATABASE_URL=\n"
      "OLLAMA_BASE_URL=http://localhost:11434/v1\n"
      "PORT=3000\n"
      "FRONTEND_URL=http://localhost:5173\n"
   ),
   ".env.example": (
      "AZURE_SPEECH_KEY=sua-chave-da-azure\n"
      "AZURE_SPEECH_REGION=sua-regiao-da-azure\n"
      "AZURE_SPEECH_ENABLED=false\n"
      "AZURE_SPEECH_VOICE=pt-BR-AntonioNeural\n"
      "AZURE_SPEECH_LANGUAGE=pt-BR\n"
      "AZURE_SPEECH_PITCH=-15%\n"
      "AZURE_SPEECH_RANGE=-40%\n"
      "AZURE_SPEECH_RATE=-5%\n"
      "AI_PROVIDER=azure_openai\n"
      "AI_MODEL=nome-do-deployment-no-azure-openai\n"
      "AI_MAX_OUTPUT_TOKENS=800\n"
      "OPENAI_API_KEY=sua-chave-da-openai\n"
      "AZURE_OPENAI_API_KEY=sua-chave-do-azure-openai\n"
      "AZURE_OPENAI_ENDPOINT=https://seu-recurso.openai.azure.com/\n"
      "AZURE_OPENAI_API_VERSION=versao-da-api-azure-openai\n"
      "AZURE_OPENAI_IMAGE_API_KEY=\n"
      "AZURE_OPENAI_IMAGE_ENDPOINT=\n"
      "AZURE_OPENAI_IMAGE_MODEL=gpt-image-2.6-sunburst\n"
      "AZURE_FAL_VIDEO_API_KEY=sua_chave_de_api_do_foundry\n"
      "AZURE_FAL_VIDEO_ENDPOINT=https://seu-recurso.services.ai.azure.com\n"
      "AZURE_FAL_VIDEO_MODEL=Fal-LTX-2.5-Pro\n"
      "DATABASE_HOST=localhost\n"
      "DATABASE_PORT=5432\n"
      "DATABASE_NAME=nexo\n"
      "DATABASE_USER=postgres\n"
      "DATABASE_PASSWORD=\n"
      "DATABASE_SSLMODE=prefer\n"
      "DATABASE_URL=\n"
      "OLLAMA_BASE_URL=http://localhost:11434/v1\n"
      "PORT=3000\n"
      "FRONTEND_URL=http://localhost:5173\n"
   ),
   "docs/.gitkeep": "",
   ".gitignore": (
      "node_modules/\n"
      "dist/\n"
      "build/\n"
      "__pycache__/\n"
      "*.py[cod]\n"
      ".venv/\n"
      "venv/\n"
      ".pytest_cache/\n"
      "*.tsbuildinfo\n"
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
      "- `backend/`: API em Python (FastAPI) do assistente e integração "
      "com a Azure Speech.\n"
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
