# api-games-zapzap (GG Report) — contexto do projeto

Acompanha partidas de **League of Legends, Counter-Strike 2 e Rainbow Six Siege** dos amigos cadastrados e publica um resumo com zoeira num grupo do WhatsApp. Também envia um resumo semanal. Tem um painel web para cadastrar jogadores, conectar o WhatsApp por QR Code e editar as frases.

Visão geral do servidor: [`../CONTEXTO.md`](../CONTEXTO.md). Este arquivo é o resumo. Os detalhes estão em:
- [`AGENTS.md`](AGENTS.md): regras de trabalho;
- [`IA_MEMORY.md`](IA_MEMORY.md): decisões, histórico de entregas e armadilhas;
- [`README.md`](README.md): uso e integrações de cada jogo;
- [`MELHORIAS.md`](MELHORIAS.md): ideias pendentes. **Não implemente sem pedido.**

Repositório: `github.com/DavidSantanaks/api-games-zapzap`, branch `main`.

## Stack

- **Node.js 24**, **Express 5**, **SQLite nativo** (`node:sqlite`) e **Pino** para logs.
- **WhatsApp:** Baileys `7.0.0-rc14` (WhatsApp Web por WebSocket, não oficial, sem Chromium). A versão do WA Web é buscada a cada conexão.
- **Front-end:** HTML, CSS e JS sem build nem CDN (`public/`).
- **APIs externas:** Riot (LoL), Steam e Leetify (CS2) e stats.cc (R6). As chaves ficam no `.env`. A chave de desenvolvimento da Riot **expira a cada 24 h**.
- Um único container, sem Redis, sem banco separado e sem IA. As frases são geradas por regras locais.

## Estrutura

```
src/server.js         entrada; src/app.js (rotas Express), src/http.js
src/monitor.js        laço de consulta periódica (padrão 120 s, mínimo 30 s; começa pausado em instalação nova)
src/riot.js, cs2.js, r6.js               clientes de cada jogo
src/message.js, cs2-message.js, r6-message.js   montagem das mensagens (motor compartilhado)
src/weekly.js         resumo semanal; src/game-mode.js (modos ignorados, ex.: Arena)
src/store.js          SQLite, migrações aditivas; src/whatsapp.js (Baileys, fila, reconexão)
public/               painel (app.js, messages.js, weekly.js, nav.js)
test/                 node --test (fixtures fictícias)
```

## Rodar e testar

```bash
npm install
npm run dev           # usa .env se existir
npm test && npm run check
```

## Deploy no ksserver

Roda direto desta pasta com Docker Compose (container `api-games-zapzap-app-1`).

```bash
cd ~/dockerProjetos/api-games-zapzap
git pull
docker compose up -d --build --wait
```

- **Mudou o `.env`?** Use `docker compose up -d --force-recreate`. O `restart` **não** recarrega as variáveis.
- O volume **`gg-data`** (`/app/data`) guarda o banco, a configuração e a **sessão do WhatsApp**. Nunca use `down -v`: isso apaga tudo e obriga a ler o QR Code de novo.
- `mem_limit: 320m` (uso típico ~110 MB), healthcheck em `/health`, logs rotacionados.
- Porta publicada em **`0.0.0.0:3000`**: acesso pela LAN em `http://192.168.18.34:3000`. Sem túnel. O `IA_MEMORY.md` diz `127.0.0.1:3000`, mas o compose atual expõe para a LAN. `APP_PASSWORD` (HTTP Basic, usuário `admin`) **não está definida** no `.env` atual.
- O `compose.yaml` tem uma mudança local não commitada (o `mem_limit` de 20/11/2026) e o `compose.yaml.bak-20261120` é o backup dele.

## Regras

- Português do Brasil na interface e nas mensagens. Conventional Commits.
- Migrações só aditivas e testadas. Mensagens já na fila mantêm o texto e o grupo originais.
- Não registre chaves, QR Codes, bancos ou dados reais nos testes, nos logs ou no git.
- Atualize o `IA_MEMORY.md` quando o comportamento mudar.
