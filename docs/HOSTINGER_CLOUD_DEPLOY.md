# Deploy Automático do Servidor da Comunidade na Hostinger Cloud (Node.js 22.x)

Este guia mostra como conectar seu repositório Git à **Hostinger Cloud** usando a branch principal **`master`**, para que todo `git push` atualize o servidor automaticamente.

---

## Método 1 (Recomendado): Deploy automático via branch `hostinger-server`

Como este repositório é um monorepo (`apps/desktop` + `apps/server` + `packages/shared`), o workflow [.github/workflows/sync-hostinger-server.yml](../.github/workflows/sync-hostinger-server.yml) automatiza o build para a Hostinger:

1. Sempre que você fizer `git push origin master` (alterando `apps/server/`, `packages/shared/`, `package.json`, `package-lock.json` ou o próprio workflow), o GitHub Actions:
   - Instala as dependências com `ELECTRON_SKIP_BINARY_DOWNLOAD=1` (sem baixar binários do Electron).
   - Executa `npm run test` (`@aurawall/shared` e `@aurawall/server`).
   - Executa `npm run package:hostinger`, gerando o pacote standalone (`server.mjs`, `package.json` limpo sem referências de workspace e `.env.example`).
   - Publica o conteúdo limpo na branch **`hostinger-server`** do seu repositório.
2. **Primeira execução:** ao subir o projeto para o GitHub pela primeira vez na branch `master`, se quiser forçar a criação inicial da branch `hostinger-server`, você pode também clicar em **Actions → Sync Hostinger Server Branch → Run workflow** no GitHub.
3. **Configuração no hPanel (Hostinger Cloud):**
   - Acesse **hPanel → Sites** e crie/selecione o subdomínio da API (ex.: `api.seudominio.com`) com SSL/HTTPS ativo.
   - Crie a aplicação **Node.js** conectando sua conta do GitHub e este repositório:
     - **Branch:** `hostinger-server`
     - **Versão do Node.js:** **22.x** *(obrigatório por causa do `node:sqlite` nativo)*
     - **Build command:** `npm run build` *(já configurado como no-op rápido no `package.json` gerado)*
     - **Start command / arquivo de entrada:** `node server.mjs` (ou `npm start`)
   - Deixe o **Auto Deploy / Webhook Git** ativado no hPanel. A partir daí: `git push origin master` → GitHub Actions atualiza `hostinger-server` → Hostinger atualiza seu servidor automaticamente.

---

## Método 2: Direto na branch `master` (sem GitHub Actions)

Se preferir conectar a branch **`master`** diretamente no hPanel sem usar a branch `hostinger-server`:

- **Branch:** `master`
- **Versão do Node.js:** **22.x**
- **Build command:** `npm run build:api`
- **Start command:** `npm start` *(executa `node apps/server/dist/index.js`)*
- **Variável extra obrigatória no hPanel:** `ELECTRON_SKIP_BINARY_DOWNLOAD=1` *(impede o download do Electron durante o `npm install`)*

> **Observação:** como o projeto usa workspaces npm, se o painel da Hostinger não suportar workspaces ao instalar a raiz, utilize o **Método 1 (`hostinger-server`)**, que elimina qualquer dependência de workspace ou Electron no deploy.

---

## Variáveis de ambiente obrigatórias no hPanel

Configure as variáveis abaixo no painel da aplicação Node.js (ou em `.env`, conforme sua preferência no hPanel):

| Variável | Exemplo / Valor recomendado | Descrição |
| --- | --- | --- |
| `PUBLIC_BASE_URL` | `https://api.seudominio.com` | **Obrigatório em produção.** Garante que `mediaUrl` e `thumbnailUrl` retornem `https://` com seu domínio real atrás do proxy. |
| `DATA_DIR` | `/home/uXXXXXXXX/aurawall-data` | Pasta **fora** do diretório de deploy onde ficam `aurawall.db`, vídeos/GIFs e miniaturas. Evita perda de dados a cada atualização via Git. |
| `MAX_UPLOAD_MB` | `50` | Limite máximo de upload por arquivo (MB). |
| `CORS_ORIGIN` | `*` | Permite acesso a partir do aplicativo desktop AuraWall. |
| `TRUST_PROXY` | `true` | Faz o Express ler o IP real dos usuários atrás do proxy reverso da Hostinger/Cloudflare. |
| `ADMIN_API_KEY` | *(gere uma senha longa aleatória)* | Chave secreta usada nas rotas administrativas de moderação e DMCA. |

> **Importante:** não defina `PORT` manualmente se o hPanel já injetar a porta automática da aplicação. Certifique-se de que o diretório definido em `DATA_DIR` existe e tem permissão de escrita fora da pasta sincronizada pelo Git.

---

## Testar se o servidor está online

Após o deploy/reinício no hPanel, teste via navegador ou HTTP:

- `https://api.seudominio.com/` → deve responder `{"ok":true,"service":"aurawall-community-api","health":"/api/health"}`
- `https://api.seudominio.com/api/health` → deve responder HTTP `200` com `{"ok":true,...}`

---

## Conectar o AuraWall Desktop

No aplicativo AuraWall:

- **Para testar agora:** acesse **Configurações → Comunidade** e informe `https://api.seudominio.com` como URL da API da comunidade.
- **Para publicação final na Microsoft Store:** atualize o fallback de `communityApiUrl` em `apps/desktop/src/main/store.ts` (ou defina `AURAWALL_API_URL=https://api.seudominio.com` no build) antes de gerar o `.appx` (`npm.cmd run package:appx`).

---

## Moderação de Denúncias e Remoção (DMCA)

Todas as rotas administrativas exigem o cabeçalho `x-admin-key: <sua ADMIN_API_KEY>` (ou `Authorization: Bearer <sua ADMIN_API_KEY>`).

### Listar denúncias recebidas

```bash
curl -H "x-admin-key: SUA_CHAVE_ADMIN" "https://api.seudominio.com/api/admin/reports"
```

### Remover um wallpaper e seus arquivos do servidor

```bash
curl -X DELETE -H "x-admin-key: SUA_CHAVE_ADMIN" "https://api.seudominio.com/api/admin/wallpapers/ID_DO_WALLPAPER"
```
