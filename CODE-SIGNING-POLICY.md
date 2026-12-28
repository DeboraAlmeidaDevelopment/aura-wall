# Code Signing Policy — AuraWall

Free code signing provided by [SignPath.io](https://signpath.io/), certificate by [SignPath Foundation](https://signpath.org/).

## Project & License

- **Project:** AuraWall (`https://aura-wall.com.br`)
- **Repository:** `https://github.com/DeboraAlmeidaDevelopment/aura-wall`
- **License:** [MIT License](./LICENSE) (pure OSI-approved open source license, no dual-licensing, no proprietary code).
- **Privacy Policy:** `https://aura-wall.com.br/privacidade`
- **Security Policy:** [SECURITY.md](./SECURITY.md)

Optional supporter license keys (AuraWall Pro) only hide optional promotional banners inside the Studio UI and support hosting costs for the community catalog. All source code in this repository is 100% open source under the MIT License and never gated behind a commercial license.

## Scope of Signing

Only official **Windows release artifacts** built from source in this public GitHub repository are submitted for signing:

- **Signed artifacts:** Official Windows NSIS installer (`AuraWall-Setup-*-x64.exe`).
- **Not signed by SignPath:** Linux packages (`.deb`, `.AppImage`, `.snap`), third-party system libraries, or development/local builds.

## Build Provenance

All signed binaries are built exclusively through public, reproducible CI/CD pipelines on GitHub Actions:

- Workflow: [`.github/workflows/build-windows-release.yml`](./.github/workflows/build-windows-release.yml)
- Trigger: Tagged releases (`v*`) or authorized manual runs (`workflow_dispatch`) from `DeboraAlmeidaDevelopment/aura-wall`.
- Signing action: `signpath/github-action-submit-signing-request@v3` (private keys never leave SignPath HSMs).

## Team Roles & Governance

- **Committer / Maintainer:** Débora Almeida (`@DeboraAlmeidaDevelopment`) — GitHub MFA enabled.
- **Reviewer:** `@DeboraAlmeidaDevelopment` (and trusted contributors invited via GitHub repository permissions).
- **Approver (Release Signing):** `@DeboraAlmeidaDevelopment` — manually approves release signing requests in the SignPath dashboard before any signed artifact is published.

All team members with commit, review, or signing approval privileges must have multi-factor authentication (MFA/2FA) enabled on their GitHub and SignPath accounts.

---

## Resumo (Português)

A assinatura digital gratuita de código do **AuraWall** é fornecida por [SignPath.io](https://signpath.io/), com certificado da [SignPath Foundation](https://signpath.org/). Apenas o instalador oficial Windows (`AuraWall-Setup-*-x64.exe`) compilado diretamente no workflow público do GitHub Actions (`.github/workflows/build-windows-release.yml`) a partir de tags oficiais é enviado para assinatura e aprovado manualmente antes da publicação. Todo o código é 100% aberto sob a licença MIT.
