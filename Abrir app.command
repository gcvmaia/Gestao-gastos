#!/bin/bash
# Abre o app de Gestão de Gastos. Dê dois cliques neste arquivo.
cd "$(dirname "$0")" || exit 1

parar() {
  echo
  echo "$1"
  echo "Pressione Enter para fechar."
  read -r
  exit 1
}

# 1) Node.js precisa estar instalado (versão 20 ou mais nova)
if ! command -v node >/dev/null 2>&1; then
  open "https://nodejs.org/pt"
  parar "O Node.js não está instalado. Baixe a versão LTS na página que abriu, instale e abra este arquivo de novo."
fi
VERSAO=$(node -p "process.versions.node.split('.')[0]")
if [ "$VERSAO" -lt 20 ]; then
  open "https://nodejs.org/pt"
  parar "Seu Node.js é antigo (versão $VERSAO). Instale a versão LTS mais nova em nodejs.org e abra este arquivo de novo."
fi

# 2) Primeira vez: instala as dependências (leva alguns minutos)
if [ ! -d node_modules ]; then
  echo "Instalando o app pela primeira vez. Pode demorar alguns minutos..."
  npm install || parar "A instalação falhou. Se aparecer algo sobre 'xcode' ou 'gyp', rode no Terminal: xcode-select --install  e tente de novo."
fi

# 3) Abre o navegador e inicia o app
(sleep 6 && open "http://localhost:3000") &
echo "Iniciando o app em http://localhost:3000 (para fechar, feche esta janela ou aperte Ctrl+C)"
npm run dev
