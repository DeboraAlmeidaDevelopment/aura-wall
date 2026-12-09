# Guia de Empacotamento Linux e Publicação na Ubuntu App Center (Snap Store)

O **AuraWall** mantém Windows e Linux no **mesmo repositório** (`apps/desktop`), compilando automaticamente o pacote adequado para cada sistema.

---

## 1. Como gerar os pacotes Linux (`.snap`, `.AppImage` e `.deb`)

Você não precisa ter Linux instalado no seu computador para gerar os pacotes — existem duas formas:

### Opção A — Pelo GitHub Actions (recomendado, direto do Windows)
O workflow [.github/workflows/build-linux-packages.yml](../.github/workflows/build-linux-packages.yml) compila os instaladores em um servidor Ubuntu na nuvem:
1. No GitHub, acesse **Actions → Build Linux Packages (Snap, AppImage, deb)**.
2. Clique em **Run workflow** na branch **`master`** *(ou crie uma tag `v1.0.1` quando for lançar nova versão)*.
3. Ao finalizar, baixe o artefato **`aurawall-linux-x64`** contendo:
   - `aurawall_<versao>_amd64.snap` *(para Ubuntu App Center)*
   - `AuraWall-<versao>.AppImage` *(executável universal para qualquer distro Linux)*
   - `aurawall_<versao>_amd64.deb` *(instalador direto para Ubuntu/Debian)*

### Opção B — Direto em uma máquina Ubuntu
```bash
sudo apt update && sudo apt install -y squashfs-tools
npm ci
npm run package:linux
```
Os arquivos serão gerados em `apps/desktop/release/`.

---

## 2. Testando o `.snap` localmente no Ubuntu

Antes de publicar na loja, teste em um Ubuntu real (ou VM):

```bash
sudo snap install ./aurawall_1.0.0_amd64.snap --dangerous
aurawall
```

> Para testar a redução automática quando houver app em tela cheia no X11, garanta que `xprop` (`x11-utils`) e `ffmpeg` (opcional, para Boomerang HD) estejam disponíveis no sistema.

---

## 3. Como publicar na Ubuntu App Center (Snap Store)

1. Crie uma conta de desenvolvedor gratuita em **https://snapcraft.io/**.
2. No painel **Snapcraft Developer Portal**, registre o nome do aplicativo (**`aurawall`** ou o slug único escolhido — se `aurawall` já estiver reservado por outro autor, ajuste `linux.executableName` em `apps/desktop/electron-builder.yml`).
3. Em um terminal Ubuntu com o `snapcraft` instalado (`sudo snap install snapcraft --classic`):
   ```bash
   snapcraft login
   snapcraft upload --release=stable ./aurawall_1.0.0_amd64.snap
   ```
4. Preencha os metadados visuais no portal da Snapcraft (ícones, capturas de tela, categoria *Utilities / Personalization* e descrição em PT-BR/EN) para que o app apareça com destaque na **Ubuntu App Center**.
5. Como o pacote usa **`confinement: strict`** e `base: core22` com plugs padrão (`desktop`, `wayland`, `x11`, `home`, `network`, `audio-playback`, `pulseaudio`, `opengl`), a revisão automática costuma aprovar sem bloqueios manuais.

---

## 4. Comportamento no Ubuntu: X11 vs Wayland

- **Proteção de tela e Bandeja do sistema:** funcionam em tela cheia sem bordas tanto em **X11** quanto em **Wayland** (`fullscreen: true`, `powerMonitor.getSystemIdleTime()` e Autostart XDG).
- **Papel de parede animado (`type: 'desktop'`):**
  - Em sessões **Ubuntu X11** (`desktopEngineMode = linux-x11-desktop`), o Electron posiciona a janela do wallpaper atrás das janelas normais (`_NET_WM_WINDOW_TYPE_DESKTOP`).
  - Em sessões **Wayland** puras (`desktopEngineMode = linux-wayland-fallback`), o compositor do GNOME bloqueia nativamente janelas externas de desenharem atrás dos ícones do desktop por isolamento de segurança — nesse caso o papel de parede pode ficar acima das janelas, sendo recomendado testar e orientar usuários que desejam o modo desktop atrás dos ícones no GNOME a alternarem para a sessão **Ubuntu on Xorg (X11)** (ou usarem uma extensão Wayland compatível no futuro).
