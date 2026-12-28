# Security Policy — AuraWall

## Supported Versions

| Version | Supported |
| ------- | --------- |
| 1.0.x   | Yes       |

## Reporting a Vulnerability

If you discover a security vulnerability in AuraWall (desktop app, web catalog, or community API), please report it privately before opening a public issue:

- **Email:** `contato@aurawall.app`
- **GitHub Security Advisories:** `https://github.com/DeboraAlmeidaDevelopment/aura-wall/security/advisories/new`

Please include steps to reproduce, affected version, OS/environment details, and potential impact. We aim to acknowledge reports within 72 hours.

## Code Signing & Verification

Official Windows installers (`AuraWall-Setup-*-x64.exe`) are built exclusively via public GitHub Actions workflows (`.github/workflows/build-windows-release.yml`). See [CODE-SIGNING-POLICY.md](./CODE-SIGNING-POLICY.md) for signing provenance and approval rules.
