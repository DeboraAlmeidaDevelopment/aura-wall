# Guia de Publicação na Microsoft Store, Anúncios e Backend Online

Este documento reúne o passo a passo para transformar o **AuraWall** em um aplicativo publicado na Microsoft Store com monetização por anúncios e comunidade online.

---

## 1. Preparação na Microsoft Partner Center

1. Crie uma conta de desenvolvedor no **Microsoft Partner Center** (individual ou empresa).
2. No painel do Partner Center, reserve o nome do aplicativo (ex.: **AuraWall Studio**) e acesse **Gerenciamento de Produtos -> Identidade do Produto**.
3. Copie os seguintes valores oficiais gerados pela Microsoft:
   - `Identity Name` (ex.: `12345SeuEstudio.AuraWall`)
   - `Publisher` (ex.: `CN=XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX`)
   - `Publisher Display Name`
4. Atualize esses campos em `apps/desktop/electron-builder.yml` na seção `appx:`.

## 2. Empacotamento `.appx` / `.msix`

1. Gere o pacote para Store executando na raiz do monorepo:
   ```bash
   npm run package:appx
   ```
2. O pacote será gerado em `apps/desktop/release/`.
3. A configuração já inclui:
   - `build/appx-extensions.xml` com `windows.startupTask` (`TaskId="AuraWallStartupTask"`) exigido pela Microsoft Store para aplicativos que oferecem opção de iniciar com o Windows.
   - Assets visuais em `apps/desktop/build/appx/` (`StoreLogo.png`, `Square44x44Logo.png`, `Square150x150Logo.png`, `Wide310x150Logo.png`). Você pode substituí-los por artes personalizadas mantendo as mesmas dimensões.
   - Sem auto-updater externo (atualizações passam 100% pela Microsoft Store).

## 3. Como Funciona a Monetização com Propagandas (Regras da Store)

A Microsoft Store exige que anúncios **não bloqueiem a funcionalidade principal nem apareçam fora da janela do aplicativo**. Por isso:
- **Onde o anúncio aparece**: exclusivamente no rodapé da janela do Estúdio (`AdBanner.tsx`), nunca sobre o papel de parede nem sobre a proteção de tela.
- **Como plugar um provedor real de anúncios**:
  1. **Anúncios próprios / Patrocínios via Backend**: gerencie campanhas diretamente na tabela `ad_placements` do servidor (`apps/server`) via endpoint `GET /api/ads/placements`.
  2. **Rede de anúncios Web (AdSense / Monetag / Bidvertiser / Adsterra via HTTPS)**: configure uma página HTML leve hospedada no seu domínio HTTPS exibindo o bloco de anúncio, ou integre um SDK web dentro de um `<iframe>` restrito no `AdBanner.tsx`, respeitando a configuração `adsConsentPersonalized` (LGPD/GDPR).
  3. **Remoção de anúncios (In-App Purchase / Add-on)**: você pode cadastrar um Add-on no Partner Center e liberar `proAdFreeUnlocked: true` após validar a licença pela Microsoft Store API (`StoreContext`).

## 4. Hospedagem do Servidor Online (`apps/server`)

Para que usuários do mundo todo compartilhem e baixem planos de fundo:
1. Suba o `apps/server` usando o `apps/server/Dockerfile` em qualquer provedor com disco persistente (Fly.io, Railway, Render, Azure App Service ou VPS com Docker):
   - Monte um volume persistente em `/data` (onde ficam `aurawall.db` e os arquivos enviados em `/data/uploads`).
   - Configure HTTPS (obrigatório para tráfego seguro em produção).
   - Defina `PUBLIC_BASE_URL=https://api.seudominio.com` e `MAX_UPLOAD_MB=50`.
2. Antes de gerar o pacote final da Store, defina a URL padrão em `apps/desktop/src/main/store.ts` (variável `AURAWALL_API_URL` ou `DEFAULT_SETTINGS.communityApiUrl`).

## 5. Conformidade de Direitos Autorais (UGC)

Como o aplicativo permite que usuários enviem mídia pública:
- O upload exige preenchimento de **Nome** e **aceite explícito dos Termos de Direitos Autorais**, registrando versão dos termos e data/hora no banco de dados.
- Cada item da comunidade possui botão **Denunciar** (`POST /api/wallpapers/:id/report`), que oculta automaticamente conteúdos que atinjam 5 denúncias até revisão manual.
- Na submissão na Microsoft Store, informe na seção **Política de Privacidade e Conteúdo Gerado por Usuários (UGC)** que o app possui termos obrigatórios e mecanismo de denúncia/remoção DMCA.
