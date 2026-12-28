# Guia de Assinatura Digital Gratuita — SignPath Foundation (Open Source)

Este repositório já está preparado para solicitar a assinatura digital **gratuita** do instalador Windows (`AuraWall-Setup-*-x64.exe`) via **SignPath Foundation**, eliminando o alerta do **Microsoft Defender SmartScreen** e garantindo que o ícone oficial apareça normalmente no `chrome://downloads` e no Explorador de Arquivos.

---

## 1. Pré-requisito obrigatório antes de enviar o pedido

- Confirme que a **autenticação em dois fatores (2FA/MFA)** está ativada na sua conta do GitHub (`DeboraAlmeidaDevelopment`):
  - **GitHub → Settings → Password and authentication → Two-factor authentication**.

---

## 2. Dados prontos para colar no formulário da SignPath Foundation

Acesse: **https://signpath.org/apply** e preencha o formulário de inscrição Open Source *(termos em https://signpath.org/terms)*.

| Campo | Valor para colar |
| --- | --- |
| **Project name** | `AuraWall` |
| **Website URL** | `https://aura-wall.com.br` |
| **Repository URL** | `https://github.com/DeboraAlmeidaDevelopment/aura-wall` |
| **License** | `MIT License` (`https://github.com/DeboraAlmeidaDevelopment/aura-wall/blob/master/LICENSE`) |
| **Code signing policy URL** | `https://github.com/DeboraAlmeidaDevelopment/aura-wall/blob/master/CODE-SIGNING-POLICY.md` |
| **Privacy policy URL** | `https://aura-wall.com.br/privacidade` |
| **Security policy URL** | `https://github.com/DeboraAlmeidaDevelopment/aura-wall/blob/master/SECURITY.md` |
| **Releases URL** | `https://github.com/DeboraAlmeidaDevelopment/aura-wall/releases` |
| **CI/CD workflow** | `https://github.com/DeboraAlmeidaDevelopment/aura-wall/actions/workflows/build-windows-release.yml` |
| **Artifact to be signed** | Windows NSIS installer (`AuraWall-Setup-*-x64.exe`) |
| **Project description (EN)** | `Open source cross-platform desktop live wallpaper and idle screensaver studio (Electron, React, TypeScript) supporting MP4/WebM/GIF playback, Boomerang HD mode, multi-monitor layouts, and a community catalog.` |
| **Team / Approver** | `@DeboraAlmeidaDevelopment` (MFA enabled) |

---

## 3. Configurar Secrets e Variables no GitHub após aprovação

Depois que a SignPath aprovar a organização/projeto e gerar seu `Organization ID` e `API Token`, abra:
**GitHub → Repositório `aura-wall` → Settings → Secrets and variables → Actions**

### Aba **Secrets**:
- `SIGNPATH_API_TOKEN` → token gerado em *SignPath → Settings → API Tokens* (para o usuário de serviço/CI)
- `SIGNPATH_ORGANIZATION_ID` → ID da sua organização na SignPath

### Aba **Variables**:
- `SIGNPATH_ENABLED` → `true`
- *(Opcional)* `SIGNPATH_PROJECT_SLUG` → padrão `aurawall` (altere se você escolher outro slug na SignPath)
- *(Opcional)* `SIGNPATH_SIGNING_POLICY_SLUG` → padrão `release-signing` (altere se o nome da política na SignPath for diferente)

---

## 4. Como funciona em cada nova Release

1. Crie e envie uma nova tag (ex.: `v1.0.4`):
   ```bash
   git tag v1.0.4
   git push origin master v1.0.4
   ```
2. O workflow `.github/workflows/build-windows-release.yml` executa automaticamente:
   - Compila o instalador `AuraWall-Setup-*-x64.exe` em `windows-latest` e publica o artifact `aurawall-windows-unsigned`.
   - Com `SIGNPATH_ENABLED=true`, o job `sign-windows` envia o artifact automaticamente para a SignPath.
3. Acesse o painel da **SignPath** e **aprove manualmente** a solicitação de assinatura (`release-signing`).
4. Assim que concluído, o job finaliza e disponibiliza o artifact assinado **`aurawall-windows-signed`** no GitHub Actions.
5. Anexe o `.exe` assinado à GitHub Release correspondente (junto com os pacotes Linux `.deb`, `.AppImage` e `.snap`).
