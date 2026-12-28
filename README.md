# AuraWall — Live Wallpaper, Proteção de Tela & Galeria Comunitária

Projeto completo em **TypeScript + Electron + React + Tailwind CSS + Win32 FFI (Koffi) + Express + SQLite**, estruturado para empacotamento na **Microsoft Store (MSIX / APPX)** com suporte a propagandas e comunidade online.

## Recursos Implementados

- **Plano de Fundo Animado (GIF e Vídeo)**: MP4, WebM, MOV, MKV, GIF e WebP rodando atrás dos ícones do Windows (compatível com **Windows 10** e **Windows 11 24H2/25H2/26H2** via `Progman`/`SHELLDLL_DefView` + fallback `WorkerW`).
- **Proteção de Tela (Screensaver)**: Ativa automaticamente após tempo configurável de inatividade (via Win32 `GetLastInputInfo`) e fecha imediatamente com movimento do mouse ou tecla; possui botão para testar na hora.
- **Reprodução Avançada**:
  - **Looping contínuo** e **Boomerang (ida e volta)** — vídeos com cache automático via FFmpeg (ou fallback em tempo real) e GIFs via `ImageDecoder`.
  - **Silenciar e controle de volume**, velocidade e brilho.
  - **Ajustes na tela**: Preencher (`fill`), Ajustar (`fit`), Esticar (`stretch`), Centralizar (`center`) e Mosaico (`tile`).
  - **Multi-monitor**: Estender entre telas (`span`), Duplicar (`duplicate` sem eco de áudio), Por Monitor (`per-monitor`) e Somente Principal (`primary-only`).
- **Inicialização & Desempenho**: Iniciar junto com o Windows (suporta `StartupTask` em pacotes Store MSIX e Login Item fora da Store), minimizar para bandeja do sistema, pausar automaticamente em jogos/aplicativos em tela cheia e na bateria.
- **Comunidade Online & Direitos Autorais**:
  - Envio de wallpapers com **nome obrigatório**, descrição e tags opcionais, além de geração automática de miniatura.
  - **Aceite obrigatório de Termos de Direitos Autorais** versionado e armazenado no banco de dados.
  - Busca por texto, filtro por tags populares e formato, curtidas, downloads e **denúncia DMCA / abuso**.
- **Anúncios Compatíveis com Microsoft Store**: Banner discreto exibido apenas dentro da janela do Estúdio (nunca no papel de parede nem na proteção de tela), alimentado pelo servidor ou fallback local.

## Estrutura do Monorepo

- `packages/shared/` — Tipos compartilhados, contratos da API, termos de direitos autorais, validação e geometria multi-monitor.
- `apps/server/` — API REST em Express + `node:sqlite` + upload de mídia + Range streaming + `Dockerfile`.
- `apps/desktop/` — Aplicativo Windows Electron (Main, Win32 FFI, Preload seguro, Player Canvas/GPU, UI React + empacotamento `electron-builder` APPX/NSIS).
- `docs/MICROSOFT_STORE_GUIDE.md` — Guia passo a passo para publicar na Microsoft Store, configurar anúncios reais e hospedar o servidor online.

## Como Rodar Localmente

1. Instale as dependências na raiz do projeto:
   ```bash
   npm install
   ```
2. Compile o pacote compartilhado:
   ```bash
   npm run build:shared
   ```
3. Em um terminal, suba o servidor da comunidade:
   ```bash
   npm run dev:server
   ```
4. Em outro terminal, inicie o aplicativo desktop AuraWall:
   ```bash
   npm run dev:desktop
   ```

## Testes e Verificação

```bash
npm run typecheck
npm run test
npm run build
```

## Code Signing & License

- **License:** [MIT License](./LICENSE)
- **Code Signing Policy:** [CODE-SIGNING-POLICY.md](./CODE-SIGNING-POLICY.md)
- **Security Policy:** [SECURITY.md](./SECURITY.md)
- **Privacy Policy:** [https://aura-wall.com.br/privacidade](https://aura-wall.com.br/privacidade)

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).
