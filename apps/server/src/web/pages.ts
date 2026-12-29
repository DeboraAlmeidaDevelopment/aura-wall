import type {
  CommunityListResponse,
  CommunityWallpaperDto,
  CopyrightTermsDto,
  MediaType,
  PopularTagDto,
} from '@aurawall/shared';

export interface WebRenderConfig {
  baseUrl: string;
  adsenseClientId: string | null;
  adsenseSlotHeader: string | null;
  adsenseSlotCatalog: string | null;
  adsenseSlotDetail: string | null;
  contactEmail: string;
  proCheckoutUrl: string | null;
  windowsDownloadUrl: string;
  linuxDownloadUrl: string;
  linuxDebDownloadUrl: string;
  linuxAppImageDownloadUrl: string;
  linuxSnapDownloadUrl: string;
  releasesPageUrl: string;
}

export interface CatalogFilterParams {
  q?: string;
  tag?: string;
  mediaType?: MediaType | 'all';
  sort?: 'recent' | 'popular' | 'likes';
}

export function escapeHtml(value: unknown): string {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function normalizeUrl(url: string): string {
  const trimmed = url.trim();
  if (/^https?:\/\//i.test(trimmed) || trimmed.startsWith('/')) {
    return trimmed;
  }
  return '#';
}

function buildCatalogQueryString(params: CatalogFilterParams & { page?: number }): string {
  const sp = new URLSearchParams();
  if (params.q?.trim()) sp.set('q', params.q.trim());
  if (params.tag?.trim()) sp.set('tag', params.tag.trim());
  if (params.mediaType && params.mediaType !== 'all') sp.set('mediaType', params.mediaType);
  if (params.sort && params.sort !== 'recent') sp.set('sort', params.sort);
  if (params.page && params.page > 1) sp.set('page', String(params.page));
  const qs = sp.toString();
  return qs ? `?${qs}` : '';
}

function renderAdSlot(
  config: WebRenderConfig,
  slotId: string | null,
  label: string
): string {
  if (config.adsenseClientId && slotId) {
    return `
      <aside class="ad-box" aria-label="${escapeHtml(label)}">
        <span class="ad-label">Publicidade</span>
        <ins class="adsbygoogle"
          style="display:block"
          data-ad-client="${escapeHtml(config.adsenseClientId)}"
          data-ad-slot="${escapeHtml(slotId)}"
          data-ad-format="auto"
          data-full-width-responsive="true"></ins>
        <script>(adsbygoogle = window.adsbygoogle || []).push({});</script>
      </aside>`;
  }

  return `
    <aside class="ad-box ad-house" aria-label="${escapeHtml(label)}">
      <div class="ad-house-content">
        <span class="ad-label">AuraWall Pro</span>
        <p class="ad-house-text">
          Espaço reservado para anúncios Google AdSense. Prefere usar o aplicativo sem propagandas?
        </p>
      </div>
      <a class="btn btn-secondary btn-sm" href="/pro">Conhecer AuraWall Pro</a>
    </aside>`;
}

function renderLayout(opts: {
  title: string;
  description: string;
  canonicalPath: string;
  config: WebRenderConfig;
  bodyHtml: string;
  ogImageUrl?: string;
  ogImageAlt?: string;
  ogType?: string;
}): string {
  const baseUrl = configBaseUrl(opts.config.baseUrl);
  const canonicalUrl = `${baseUrl}${opts.canonicalPath}`;
  const defaultOgImage = `${baseUrl}/brand/og-image.jpg`;
  const rawOgImage = opts.ogImageUrl?.trim();
  const resolvedOgImage =
    rawOgImage && /^https?:\/\//i.test(rawOgImage)
      ? rawOgImage
      : rawOgImage && rawOgImage.startsWith('/')
        ? `${baseUrl}${rawOgImage}`
        : defaultOgImage;
  const isDefaultOgImage = resolvedOgImage === defaultOgImage;
  const ogImageAlt = opts.ogImageAlt || 'AuraWall — Live Wallpapers Animados e Proteção de Tela';
  const ogType = opts.ogType || 'website';
  const ogImageType = /\.png(\?|$)/i.test(resolvedOgImage)
    ? 'image/png'
    : /\.webp(\?|$)/i.test(resolvedOgImage)
      ? 'image/webp'
      : 'image/jpeg';

  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Organization',
        name: 'AuraWall',
        url: baseUrl,
        logo: `${baseUrl}/brand/logo-512.png`,
      },
      {
        '@type': 'WebSite',
        name: 'AuraWall',
        url: baseUrl,
      },
      {
        '@type': 'SoftwareApplication',
        name: 'AuraWall',
        operatingSystem: 'Windows 10, Windows 11, Ubuntu Linux',
        applicationCategory: 'DesktopEnhancementApplication',
        url: baseUrl,
        image: defaultOgImage,
        description:
          'Aplicativo desktop de papéis de parede animados em vídeo/GIF, proteção de tela com modo Boomerang HD e catálogo da comunidade.',
        offers: {
          '@type': 'Offer',
          price: '0',
          priceCurrency: 'BRL',
        },
      },
    ],
  }).replace(/</g, '\\u003c');

  const adsenseHead = opts.config.adsenseClientId
    ? `<script async src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${encodeURIComponent(
        opts.config.adsenseClientId
      )}" crossorigin="anonymous"></script>`
    : '';

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#090b10" />
  <title>${escapeHtml(opts.title)}</title>
  <meta name="description" content="${escapeHtml(opts.description)}" />
  <link rel="canonical" href="${escapeHtml(canonicalUrl)}" />
  <link rel="icon" href="/favicon.ico" sizes="any" />
  <link rel="icon" type="image/png" sizes="32x32" href="/brand/favicon-32.png" />
  <link rel="icon" type="image/png" sizes="48x48" href="/brand/favicon-48.png" />
  <link rel="icon" type="image/png" sizes="192x192" href="/brand/logo-192.png" />
  <link rel="apple-touch-icon" sizes="180x180" href="/brand/apple-touch-icon.png" />
  <link rel="manifest" href="/site.webmanifest" />
  <meta property="og:site_name" content="AuraWall" />
  <meta property="og:locale" content="pt_BR" />
  <meta property="og:type" content="${escapeHtml(ogType)}" />
  <meta property="og:title" content="${escapeHtml(opts.title)}" />
  <meta property="og:description" content="${escapeHtml(opts.description)}" />
  <meta property="og:url" content="${escapeHtml(canonicalUrl)}" />
  <meta property="og:image" content="${escapeHtml(resolvedOgImage)}" />
  <meta property="og:image:secure_url" content="${escapeHtml(resolvedOgImage)}" />
  <meta property="og:image:type" content="${escapeHtml(ogImageType)}" />
  ${
    isDefaultOgImage
      ? '<meta property="og:image:width" content="1200" />\n  <meta property="og:image:height" content="630" />'
      : ''
  }
  <meta property="og:image:alt" content="${escapeHtml(ogImageAlt)}" />
  <meta name="twitter:card" content="summary_large_image" />
  <meta name="twitter:title" content="${escapeHtml(opts.title)}" />
  <meta name="twitter:description" content="${escapeHtml(opts.description)}" />
  <meta name="twitter:image" content="${escapeHtml(resolvedOgImage)}" />
  <script type="application/ld+json">${structuredData}</script>
  ${adsenseHead}
  <style>
    :root {
      color-scheme: dark;
      --bg: #090b10;
      --surface: #111622;
      --surface-alt: #171e2e;
      --border: #252f45;
      --text: #eef2ff;
      --muted: #a6b5cc;
      --accent: #4f46e5;
      --accent-hover: #4338ca;
      --cyan: #38bdf8;
      --emerald: #34d399;
    }
    * { box-sizing: border-box; }
    html, body { margin: 0; padding: 0; background: var(--bg); color: var(--text); font-family: Inter, "Segoe UI", system-ui, -apple-system, sans-serif; line-height: 1.55; }
    a { color: inherit; text-decoration: none; }
    :focus-visible { outline: 2px solid var(--cyan); outline-offset: 2px; }
    .sr-only { position: absolute; width: 1px; height: 1px; padding: 0; margin: -1px; overflow: hidden; clip: rect(0, 0, 0, 0); white-space: nowrap; border: 0; }
    .skip-link { position: absolute; left: -9999px; top: 8px; z-index: 50; background: var(--accent); color: #fff; padding: 10px 16px; border-radius: 10px; font-weight: 600; font-size: 0.88rem; }
    .skip-link:focus { left: 16px; }
    .container { width: 100%; max-width: 1180px; margin: 0 auto; padding: 0 20px; }
    .site-header { position: sticky; top: 0; z-index: 20; border-bottom: 1px solid var(--border); background: rgba(9, 11, 16, 0.9); backdrop-filter: blur(10px); }
    .nav-bar { display: flex; align-items: center; justify-content: space-between; gap: 16px; min-height: 64px; flex-wrap: wrap; padding: 10px 20px; }
    .brand { display: inline-flex; align-items: center; gap: 10px; font-weight: 800; font-size: 1.05rem; letter-spacing: -0.02em; }
    .brand-logo { width: 34px; height: 34px; border-radius: 10px; display: block; object-fit: cover; flex-shrink: 0; }
    .nav-mobile-actions { display: none; align-items: center; gap: 8px; }
    .nav-toggle { display: inline-flex; align-items: center; justify-content: center; width: 40px; height: 40px; border-radius: 10px; border: 1px solid var(--border); background: var(--surface-alt); color: var(--text); cursor: pointer; padding: 0; }
    .nav-toggle:hover { border-color: var(--accent); }
    .nav-links { display: flex; align-items: center; gap: 14px; flex-wrap: wrap; font-size: 0.9rem; color: var(--muted); }
    .nav-links a { padding: 6px 4px; display: inline-block; }
    .nav-links a:hover { color: #fff; }
    .nav-cta { background: var(--accent); color: #fff !important; padding: 8px 14px !important; border-radius: 10px; font-weight: 600; font-size: 0.85rem; }
    .nav-cta:hover { background: var(--accent-hover); }
    main.container { padding: 36px 20px 64px; min-height: 75vh; }
    [id] { scroll-margin-top: 84px; }
    .hero { padding: 40px 28px; border: 1px solid var(--border); border-radius: 24px; background: radial-gradient(circle at top right, rgba(99,102,241,0.22), transparent 50%), radial-gradient(circle at bottom left, rgba(56,189,248,0.14), transparent 50%), var(--surface); }
    .hero-kicker { display: inline-flex; align-items: center; gap: 8px; padding: 5px 12px; border-radius: 999px; background: rgba(99,102,241,0.16); border: 1px solid rgba(99,102,241,0.4); color: #c7d2fe; font-size: 0.78rem; font-weight: 600; margin-bottom: 14px; }
    .hero h1 { font-size: clamp(1.9rem, 3.6vw, 3rem); line-height: 1.12; margin: 0 0 14px; letter-spacing: -0.03em; }
    .hero p { max-width: 720px; color: var(--muted); font-size: 1.02rem; margin: 0 0 24px; }
    .btn-row { display: flex; flex-wrap: wrap; gap: 12px; align-items: center; }
    .btn { display: inline-flex; align-items: center; justify-content: center; gap: 8px; border-radius: 12px; padding: 11px 18px; font-size: 0.9rem; font-weight: 600; border: 1px solid transparent; cursor: pointer; transition: 0.15s ease; }
    .btn-sm { padding: 8px 14px; font-size: 0.82rem; border-radius: 10px; }
    .btn-primary { background: var(--accent); color: #fff; }
    .btn-primary:hover { background: var(--accent-hover); }
    .btn-secondary { background: var(--surface-alt); border-color: var(--border); color: var(--text); }
    .btn-secondary:hover { border-color: var(--accent); }
    .btn-pro { background: linear-gradient(135deg, #fbbf24, #f59e0b); color: #090b10; font-weight: 700; }
    .btn-pro:hover { filter: brightness(1.06); }
    .section { margin-top: 38px; }
    .section-head { display: flex; justify-content: space-between; align-items: flex-end; gap: 16px; flex-wrap: wrap; margin-bottom: 18px; }
    .section-head h2 { margin: 0; font-size: 1.45rem; letter-spacing: -0.02em; }
    .section-head p { margin: 4px 0 0; color: var(--muted); font-size: 0.92rem; }
    .features-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(230px, 1fr)); gap: 16px; margin-top: 24px; }
    .card { border: 1px solid var(--border); background: var(--surface); border-radius: 18px; padding: 18px; }
    .card h2, .card h3 { margin: 0 0 8px; font-size: 1rem; }
    .card p { margin: 0; color: var(--muted); font-size: 0.88rem; }
    .ad-box { margin: 26px 0; border: 1px solid var(--border); background: var(--surface); border-radius: 16px; padding: 14px 18px; }
    .ad-house { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; background: linear-gradient(90deg, rgba(99,102,241,0.12), rgba(56,189,248,0.08)); }
    .ad-label { display: inline-block; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; letter-spacing: 0.06em; color: var(--cyan); background: rgba(56,189,248,0.12); padding: 3px 8px; border-radius: 6px; }
    .ad-house-text { margin: 6px 0 0; color: var(--muted); font-size: 0.86rem; }
    .filter-form { display: flex; flex-wrap: wrap; gap: 10px; padding: 14px; border: 1px solid var(--border); background: var(--surface); border-radius: 16px; margin-bottom: 14px; }
    .input, .select { background: var(--surface-alt); border: 1px solid var(--border); color: var(--text); border-radius: 10px; padding: 10px 12px; font-size: 0.88rem; outline: none; }
    .input { flex: 1 1 240px; }
    .input:focus, .select:focus { border-color: var(--accent); }
    .tags-row { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; margin-bottom: 18px; }
    .tag-pill { font-size: 0.78rem; padding: 5px 10px; border-radius: 8px; background: var(--surface); border: 1px solid var(--border); color: var(--muted); }
    .tag-pill.active, .tag-pill:hover { background: var(--accent); border-color: var(--accent); color: #fff; }
    .catalog-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(280px, 1fr)); gap: 18px; }
    .wp-card { display: flex; flex-direction: column; overflow: hidden; border: 1px solid var(--border); border-radius: 18px; background: var(--surface); transition: border-color 0.15s ease, transform 0.15s ease; }
    .wp-card:hover { border-color: var(--accent); transform: translateY(-2px); }
    .wp-thumb { position: relative; aspect-ratio: 16 / 9; background: #000; overflow: hidden; }
    .wp-thumb img, .wp-thumb video { width: 100%; height: 100%; object-fit: cover; display: block; }
    .wp-badge { position: absolute; left: 10px; top: 10px; font-size: 0.7rem; font-weight: 700; text-transform: uppercase; background: rgba(0,0,0,0.75); color: #e2e8f0; padding: 3px 8px; border-radius: 6px; }
    .wp-body { padding: 14px 16px; display: flex; flex-direction: column; gap: 8px; flex: 1; justify-content: space-between; }
    .wp-title { margin: 0; font-size: 0.98rem; font-weight: 700; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
    .wp-desc { margin: 0; font-size: 0.82rem; color: var(--muted); display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
    .wp-meta { display: flex; justify-content: space-between; align-items: center; font-size: 0.78rem; color: var(--muted); border-top: 1px solid var(--border); padding-top: 10px; margin-top: 6px; }
    .plans-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(290px, 1fr)); gap: 18px; }
    .plan-card { border: 1px solid var(--border); background: var(--surface); border-radius: 20px; padding: 24px; }
    .plan-card.pro { border-color: rgba(245,158,11,0.55); background: radial-gradient(circle at top right, rgba(245,158,11,0.12), transparent 55%), var(--surface); }
    .plan-card ul { padding-left: 18px; color: var(--muted); font-size: 0.9rem; }
    .plan-card li { margin-bottom: 6px; }
    .prose { max-width: 820px; border: 1px solid var(--border); border-radius: 20px; background: var(--surface); padding: 28px; }
    .prose h1 { margin-top: 0; font-size: 1.8rem; }
    .prose h2 { margin-top: 24px; font-size: 1.15rem; color: #fff; }
    .prose p, .prose li { color: var(--muted); font-size: 0.94rem; }
    .detail-box { border: 1px solid var(--border); background: var(--surface); border-radius: 22px; overflow: hidden; }
    .detail-media { background: #000; max-height: 540px; display: flex; align-items: center; justify-content: center; }
    .detail-media video, .detail-media img { width: 100%; max-height: 540px; object-fit: contain; display: block; }
    .detail-info { padding: 24px; }
    .pagination { display: flex; justify-content: center; gap: 10px; margin-top: 26px; }
    .site-footer { border-top: 1px solid var(--border); padding: 28px 0; color: var(--muted); font-size: 0.85rem; }
    .footer-inner { display: flex; flex-wrap: wrap; justify-content: space-between; align-items: center; gap: 16px; }
    .footer-brand { display: inline-flex; align-items: center; gap: 10px; }
    .footer-logo { width: 28px; height: 28px; border-radius: 8px; display: block; object-fit: cover; flex-shrink: 0; }
    .footer-links { display: flex; flex-wrap: wrap; gap: 12px; }
    .footer-links a { padding: 6px 4px; display: inline-block; }
    .footer-links a:hover { color: #fff; }
    pre.terms-text { white-space: pre-wrap; font-family: inherit; background: var(--surface-alt); padding: 16px; border-radius: 12px; border: 1px solid var(--border); color: var(--muted); font-size: 0.88rem; }
    @media (max-width: 768px) {
      .nav-bar { min-height: 58px; padding: 8px 20px; gap: 10px; }
      .nav-mobile-actions { display: inline-flex; }
      .nav-cta-mobile { padding: 8px 12px !important; font-size: 0.82rem; white-space: nowrap; }
      .nav-links { display: none; width: 100%; flex-direction: column; align-items: stretch; gap: 4px; padding: 10px 0 6px; border-top: 1px solid var(--border); }
      .nav-links.is-open { display: flex; }
      .nav-links a { display: block; width: 100%; padding: 10px 12px; border-radius: 10px; }
      .nav-links a:hover { background: var(--surface-alt); }
      .nav-links .nav-cta-desktop { text-align: center; margin-top: 4px; padding: 10px 14px !important; }
      .footer-inner { flex-direction: column; align-items: stretch; gap: 18px; }
      .footer-brand { padding-bottom: 14px; border-bottom: 1px solid var(--border); }
      .footer-links { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 6px 16px; }
      .footer-links a { padding: 6px 0; }
    }
    @media (max-width: 640px) {
      main.container { padding: 24px 20px 48px; }
      .hero { padding: 24px 18px; border-radius: 18px; }
      .plan-card { padding: 18px; }
      .plan-card code { overflow-wrap: anywhere; }
      .filter-form { flex-direction: column; }
      .filter-form .input, .filter-form .select, .filter-form .btn { width: 100%; flex: 1 1 auto; }
      .hero .btn-row { flex-direction: column; align-items: stretch; }
    }
  </style>
</head>
<body>
  <a class="skip-link" href="#conteudo">Pular para o conteúdo</a>
  <header class="site-header">
    <div class="container nav-bar">
      <a class="brand" href="/">
        <img class="brand-logo" src="/brand/logo-72.png" alt="" width="34" height="34" decoding="async" />
        <span>AuraWall</span>
      </a>
      <div class="nav-mobile-actions">
        <a class="nav-cta nav-cta-mobile" href="/#download">Baixar</a>
        <button type="button" class="nav-toggle" aria-expanded="false" aria-controls="site-nav" aria-label="Abrir menu de navegação">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true">
            <line x1="4" y1="7" x2="20" y2="7"></line>
            <line x1="4" y1="12" x2="20" y2="12"></line>
            <line x1="4" y1="17" x2="20" y2="17"></line>
          </svg>
        </button>
      </div>
      <nav class="nav-links" id="site-nav" aria-label="Navegação principal">
        <a href="/">Início</a>
        <a href="/galeria">Catálogo Web</a>
        <a href="/pro">AuraWall Pro</a>
        <a href="/sobre">Sobre</a>
        <a href="/contato">Contato</a>
        <a class="nav-cta nav-cta-desktop" href="/#download">Baixar App</a>
      </nav>
    </div>
  </header>

  <main class="container" id="conteudo">
    ${opts.bodyHtml}
  </main>

  <footer class="site-footer">
    <div class="container footer-inner">
      <div class="footer-brand">
        <img class="footer-logo" src="/brand/logo-72.png" alt="" width="28" height="28" decoding="async" />
        <span>© ${new Date().getFullYear()} AuraWall Studio — Windows & Linux Desktop</span>
      </div>
      <nav class="footer-links" aria-label="Links do rodapé">
        <a href="/galeria">Catálogo</a>
        <a href="/pro">AuraWall Pro</a>
        <a href="/privacidade">Privacidade & AdSense</a>
        <a href="/termos">Termos & DMCA</a>
        <a href="/sobre">Sobre</a>
        <a href="/contato">Contato</a>
      </nav>
    </div>
  </footer>
  <script>
    (() => {
      const btn = document.querySelector('.nav-toggle');
      const nav = document.getElementById('site-nav');
      if (!btn || !nav) return;
      const setOpen = (open) => {
        nav.classList.toggle('is-open', open);
        btn.setAttribute('aria-expanded', String(open));
        btn.setAttribute('aria-label', open ? 'Fechar menu de navegação' : 'Abrir menu de navegação');
      };
      btn.addEventListener('click', () => setOpen(!nav.classList.contains('is-open')));
      nav.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => setOpen(false)));
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && nav.classList.contains('is-open')) setOpen(false);
      });
    })();
  </script>
</body>
</html>`;
}

function configBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, '');
}

function renderCatalogFilters(
  actionPath: string,
  anchor: string,
  filters: CatalogFilterParams,
  popularTags: PopularTagDto[]
): string {
  const qVal = filters.q || '';
  const typeVal = filters.mediaType || 'all';
  const sortVal = filters.sort || 'recent';

  const tagsHtml =
    popularTags.length > 0
      ? `<div class="tags-row">
          <span style="font-size:0.8rem;color:var(--muted);">Tags populares:</span>
          <a class="tag-pill ${!filters.tag ? 'active' : ''}" href="${actionPath}${anchor}">Todas</a>
          ${popularTags
            .slice(0, 12)
            .map((t) => {
              const href = `${actionPath}${buildCatalogQueryString({
                q: filters.q,
                tag: filters.tag === t.tag ? '' : t.tag,
                mediaType: filters.mediaType,
                sort: filters.sort,
              })}${anchor}`;
              return `<a class="tag-pill ${filters.tag === t.tag ? 'active' : ''}" href="${escapeHtml(
                href
              )}">#${escapeHtml(t.tag)} (${t.count})</a>`;
            })
            .join('')}
        </div>`
      : '';

  return `
    <form class="filter-form" method="GET" action="${escapeHtml(actionPath)}${escapeHtml(anchor)}">
      <label class="sr-only" for="catalog-search">Buscar wallpapers</label>
      <input class="input" id="catalog-search" type="search" name="q" aria-label="Buscar wallpapers" value="${escapeHtml(
        qVal
      )}" placeholder="Buscar wallpapers por nome, descrição, tag ou autor..." />
      ${filters.tag ? `<input type="hidden" name="tag" value="${escapeHtml(filters.tag)}" />` : ''}
      <select class="select" name="mediaType" aria-label="Formato">
        <option value="all" ${typeVal === 'all' ? 'selected' : ''}>Todos os formatos</option>
        <option value="video" ${typeVal === 'video' ? 'selected' : ''}>Somente Vídeos</option>
        <option value="gif" ${typeVal === 'gif' ? 'selected' : ''}>Somente GIFs</option>
      </select>
      <select class="select" name="sort" aria-label="Ordenação">
        <option value="recent" ${sortVal === 'recent' ? 'selected' : ''}>Mais recentes</option>
        <option value="popular" ${sortVal === 'popular' ? 'selected' : ''}>Mais baixados</option>
        <option value="likes" ${sortVal === 'likes' ? 'selected' : ''}>Mais curtidos</option>
      </select>
      <button class="btn btn-primary btn-sm" type="submit">Buscar</button>
    </form>
    ${tagsHtml}`;
}

function renderWallpaperCards(
  items: CommunityWallpaperDto[],
  headingTag: 'h2' | 'h3' = 'h3'
): string {
  if (items.length === 0) {
    return `
      <div class="card" style="text-align:center;padding:38px 20px;">
        <${headingTag}>Nenhum wallpaper encontrado no catálogo ainda</${headingTag}>
        <p style="margin-top:8px;">
          Abra o aplicativo AuraWall Desktop, importe seu vídeo ou GIF na Biblioteca e publique na aba Comunidade — ele aparecerá aqui automaticamente.
        </p>
      </div>`;
  }

  return `
    <div class="catalog-grid">
      ${items
        .map((item) => {
          const mediaPreview = item.thumbnailUrl
            ? `<img src="${escapeHtml(item.thumbnailUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" />`
            : item.mediaType === 'gif'
              ? `<img src="${escapeHtml(item.mediaUrl)}" alt="${escapeHtml(item.name)}" loading="lazy" />`
              : `<video src="${escapeHtml(item.mediaUrl)}" muted loop playsinline preload="metadata"></video>`;

          return `
            <a class="wp-card" href="/wallpaper/${escapeHtml(item.id)}">
              <div class="wp-thumb">
                ${mediaPreview}
                <span class="wp-badge">${escapeHtml(item.mediaType)} • ${escapeHtml(
            item.recommendedPlaybackMode
          )}</span>
              </div>
              <div class="wp-body">
                <div>
                  <${headingTag} class="wp-title">${escapeHtml(item.name)}</${headingTag}>
                  <p class="wp-desc">${escapeHtml(
                    item.description || 'Disponível também diretamente na aba Comunidade do AuraWall Desktop.'
                  )}</p>
                </div>
                <div class="wp-meta">
                  <span>♥ ${item.likesCount} • ↓ ${item.downloadsCount}</span>
                  <span>${escapeHtml(item.authorName || 'Comunidade')}</span>
                </div>
              </div>
            </a>`;
        })
        .join('')}
    </div>`;
}

export function renderLandingPage(params: {
  config: WebRenderConfig;
  catalog: CommunityListResponse;
  popularTags: PopularTagDto[];
  filters: CatalogFilterParams;
}): string {
  const { config, catalog, popularTags, filters } = params;

  const bodyHtml = `
    <section class="hero">
      <div class="hero-kicker">Windows 10/11 (Microsoft Store) • Ubuntu / Linux (Snap & AppImage)</div>
      <h1>Transforme seu Desktop com Vídeos, GIFs e Proteção de Tela em Alta Definição</h1>
      <p>
        O <strong>AuraWall</strong> aplica papéis de parede animados em MP4, WebM ou GIF atrás dos seus ícones sem consumir bateria em jogos em tela cheia, inclui modo <strong>Boomerang HD</strong> sem travamentos e sincroniza em tempo real com o catálogo da comunidade abaixo.
      </p>
      <div class="btn-row">
        <a class="btn btn-primary" href="${escapeHtml(
          normalizeUrl(config.windowsDownloadUrl)
        )}" download>Baixar para Windows (.exe)</a>
        <a class="btn btn-secondary" href="${escapeHtml(
          normalizeUrl(config.linuxDebDownloadUrl)
        )}" download>Baixar para Ubuntu (.deb)</a>
        <a class="btn btn-secondary" href="#download">Outros formatos Linux</a>
        <a class="btn btn-secondary" href="#catalogo">Explorar Wallpapers</a>
        <a class="btn btn-pro" href="/pro">Conhecer AuraWall Pro</a>
      </div>
    </section>

    <section class="features-grid" aria-label="Recursos principais">
      <div class="card">
        <h2>Vídeos e GIFs no Plano de Fundo</h2>
        <p>Renderização leve acelerada por GPU com suporte a múltiplos monitores (Duplicar, Estender ou por tela).</p>
      </div>
      <div class="card">
        <h2>Boomerang HD sem Engasgos</h2>
        <p>Pré-processamento de ida e volta com FFmpeg para loops perfeitos e suaves no desktop e screensaver.</p>
      </div>
      <div class="card">
        <h2>Pausa Automática Inteligente</h2>
        <p>Pausa o papel de parede e suprime a proteção de tela quando você joga ou assiste vídeos em tela cheia.</p>
      </div>
      <div class="card">
        <h2>Sincronizado com o Aplicativo</h2>
        <p>Todos os itens listados neste catálogo web também aparecem na aba Comunidade dentro do AuraWall Desktop.</p>
      </div>
    </section>

    <section class="section" id="download">
      <div class="section-head">
        <div>
          <h2>Baixar AuraWall Desktop</h2>
          <p>Download direto dos instaladores oficiais para Windows 10/11 e Ubuntu / Linux (x64).</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="${escapeHtml(
          normalizeUrl(config.releasesPageUrl)
        )}" target="_blank" rel="noopener noreferrer">Ver Release no GitHub →</a>
      </div>
      <div class="plans-grid">
        <div class="plan-card">
          <h3>Windows 10/11 (x64)</h3>
          <p style="margin:6px 0 14px;color:var(--muted);font-size:0.9rem;">
            Instalador padrão para desktop (<code>AuraWall-Setup-1.0.3-x64.exe</code>) já conectado ao catálogo oficial.
          </p>
          <div class="btn-row">
            <a class="btn btn-primary btn-sm" href="${escapeHtml(
              normalizeUrl(config.windowsDownloadUrl)
            )}" download>Baixar .exe (Windows)</a>
          </div>
          <p style="margin:10px 0 0;color:var(--muted);font-size:0.8rem;">Como o instalador <code>.exe</code> ainda não possui certificado pago, o Windows Defender SmartScreen pode exibir um alerta: clique em <strong>Mais informações</strong> → <strong>Executar assim mesmo</strong>.</p>
          <p style="margin:8px 0 0;color:var(--muted);font-size:0.8rem;">Assinatura digital Open Source gratuita por <a href="https://signpath.io/" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">SignPath.io</a>, certificado por <a href="https://signpath.org/" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">SignPath Foundation</a> (Free code signing provided by SignPath.io, certificate by SignPath Foundation).</p>
        </div>
        <div class="plan-card">
          <h3>Ubuntu / Linux (x64)</h3>
          <p style="margin:6px 0 12px;color:var(--muted);font-size:0.9rem;">
            Escolha o formato ideal para sua distribuição Ubuntu ou derivada:
          </p>
          <div class="btn-row" style="margin-bottom:12px;">
            <a class="btn btn-primary btn-sm" href="${escapeHtml(
              normalizeUrl(config.linuxDebDownloadUrl)
            )}" download>Ubuntu / Debian (.deb) — Recomendado</a>
            <a class="btn btn-secondary btn-sm" href="${escapeHtml(
              normalizeUrl(config.linuxAppImageDownloadUrl)
            )}" download>Portátil (.AppImage)</a>
            <a class="btn btn-secondary btn-sm" href="${escapeHtml(
              normalizeUrl(config.linuxSnapDownloadUrl)
            )}" download>Pacote Snap (.snap)</a>
          </div>
          <p style="margin:0;color:var(--muted);font-size:0.82rem;">
            Instalação rápida no Ubuntu: <code>sudo apt install ./aurawall_1.0.3_amd64.deb</code>
          </p>
          <p style="margin:8px 0 0;color:var(--muted);font-size:0.8rem;">
            Compatível com <strong>Ubuntu 24.04 / 26.04 (GNOME Wayland e X11)</strong>: ao abrir o AuraWall pela primeira vez, ele instala a extensão GNOME integrada; faça <strong>logout/login 1 vez</strong> para ativar o Live Wallpaper atrás dos ícones. Estúdio e Proteção de Tela funcionam imediatamente.
          </p>
        </div>
      </div>
    </section>

    ${renderAdSlot(config, config.adsenseSlotHeader, 'Anúncio do topo')}

    <section class="section" id="catalogo">
      <div class="section-head">
        <div>
          <h2>Catálogo da Comunidade (${catalog.total})</h2>
          <p>Busque papéis de parede animados abaixo — todos também disponíveis dentro do programa AuraWall.</p>
        </div>
        <a class="btn btn-secondary btn-sm" href="/galeria">Abrir catálogo completo →</a>
      </div>

      ${renderCatalogFilters('/', '#catalogo', filters, popularTags)}
      ${renderWallpaperCards(catalog.items)}
    </section>

    ${renderAdSlot(config, config.adsenseSlotCatalog, 'Anúncio do catálogo')}

    <section class="section">
      <div class="section-head">
        <div>
          <h2>Gratuito vs. AuraWall Pro</h2>
          <p>Use todos os recursos de plano de fundo de graça ou ative uma chave Pro para remover banners no Estúdio.</p>
        </div>
      </div>
      <div class="plans-grid">
        <div class="plan-card">
          <h3>AuraWall Gratuito</h3>
          <ul>
            <li>Vídeos e GIFs no plano de fundo e proteção de tela</li>
            <li>Modo Boomerang HD com FFmpeg e multi-monitores</li>
            <li>Download e envio ilimitados na Comunidade</li>
            <li>Suporte ao projeto mantido por anúncios discretos no Estúdio e Web</li>
          </ul>
          <a class="btn btn-secondary btn-sm" href="/galeria">Explorar grátis</a>
        </div>
        <div class="plan-card pro">
          <h3>AuraWall Pro</h3>
          <ul>
            <li><strong>100% livre de anúncios</strong> na janela do AuraWall Studio</li>
            <li>Ativação instantânea por chave de licença dentro de Configurações</li>
            <li>Funciona no Windows e no Ubuntu / Linux</li>
            <li>Apoia diretamente novas atualizações e hospedagem da comunidade</li>
          </ul>
          <a class="btn btn-pro btn-sm" href="/pro">Obter chave Pro</a>
        </div>
      </div>
    </section>`;

  return renderLayout({
    title: 'AuraWall — Live Wallpapers Animados, Screensaver e Catálogo Online',
    description:
      'Baixe vídeos e GIFs animados para papel de parede e proteção de tela no Windows e Ubuntu Linux, com modo Boomerang HD e galeria da comunidade.',
    canonicalPath: '/',
    config,
    bodyHtml,
  });
}

export function renderCatalogPage(params: {
  config: WebRenderConfig;
  catalog: CommunityListResponse;
  popularTags: PopularTagDto[];
  filters: CatalogFilterParams;
}): string {
  const { config, catalog, popularTags, filters } = params;
  const prevHref =
    catalog.page > 1
      ? `/galeria${buildCatalogQueryString({ ...filters, page: catalog.page - 1 })}`
      : null;
  const nextHref =
    catalog.page < catalog.totalPages
      ? `/galeria${buildCatalogQueryString({ ...filters, page: catalog.page + 1 })}`
      : null;

  const bodyHtml = `
    <div class="section-head" style="margin-top:0;">
      <div>
        <h1 style="margin:0;font-size:1.85rem;">Catálogo da Comunidade</h1>
        <p>${catalog.total} papéis de parede disponíveis online e dentro da aba Comunidade do AuraWall Desktop.</p>
      </div>
      <a class="btn btn-pro btn-sm" href="/pro">Usar sem anúncios (Pro)</a>
    </div>

    ${renderAdSlot(config, config.adsenseSlotHeader, 'Anúncio superior do catálogo')}
    ${renderCatalogFilters('/galeria', '', filters, popularTags)}
    ${renderWallpaperCards(catalog.items, 'h2')}
    ${renderAdSlot(config, config.adsenseSlotCatalog, 'Anúncio inferior do catálogo')}

    <div class="pagination">
      ${prevHref ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(prevHref)}">← Anterior</a>` : ''}
      <span style="align-self:center;color:var(--muted);font-size:0.85rem;">Página ${catalog.page} de ${catalog.totalPages}</span>
      ${nextHref ? `<a class="btn btn-secondary btn-sm" href="${escapeHtml(nextHref)}">Próxima →</a>` : ''}
    </div>`;

  return renderLayout({
    title: 'Catálogo Web — AuraWall Live Wallpapers',
    description: 'Pesquise vídeos e GIFs animados enviados pela comunidade para o AuraWall no Windows e Linux.',
    canonicalPath: '/galeria',
    config,
    bodyHtml,
  });
}

export function renderWallpaperDetailPage(params: {
  config: WebRenderConfig;
  item: CommunityWallpaperDto | null;
}): string {
  const { config, item } = params;
  if (!item) {
    return renderLayout({
      title: 'Wallpaper não encontrado — AuraWall',
      description: 'O papel de parede solicitado não foi encontrado no catálogo.',
      canonicalPath: '/galeria',
      config,
      bodyHtml: `
        <div class="prose">
          <h1>Wallpaper não encontrado</h1>
          <p>Este item pode ter sido removido pelo autor ou por moderação de direitos autorais.</p>
          <a class="btn btn-primary btn-sm" href="/galeria">Voltar ao catálogo</a>
        </div>`,
    });
  }

  const player =
    item.mediaType === 'gif'
      ? `<img src="${escapeHtml(item.mediaUrl)}" alt="${escapeHtml(item.name)}" />`
      : `<video src="${escapeHtml(item.mediaUrl)}" controls autoplay loop muted playsinline></video>`;

  const tagsMarkup =
    item.tags.length > 0
      ? `<div class="tags-row" style="margin-top:12px;">
          ${item.tags
            .map(
              (t) =>
                `<a class="tag-pill" href="/galeria?tag=${encodeURIComponent(t)}">#${escapeHtml(t)}</a>`
            )
            .join('')}
        </div>`
      : '';

  const sizeMb = (item.fileSize / (1024 * 1024)).toFixed(2);

  const bodyHtml = `
    <div style="margin-bottom:16px;">
      <a class="btn btn-secondary btn-sm" href="/galeria">← Voltar ao catálogo</a>
    </div>

    <div class="detail-box">
      <div class="detail-media">${player}</div>
      <div class="detail-info">
        <h1 style="margin:0 0 8px;font-size:1.6rem;">${escapeHtml(item.name)}</h1>
        <p style="margin:0;color:var(--muted);">
          Enviado por <strong>${escapeHtml(item.authorName || 'Criador da Comunidade')}</strong> •
          Formato: <strong>${escapeHtml(item.mediaType.toUpperCase())}</strong> (${sizeMb} MB) •
          Modo recomendado: <strong>${escapeHtml(item.recommendedPlaybackMode)}</strong> •
          ♥ ${item.likesCount} curtidas • ↓ ${item.downloadsCount} downloads
        </p>
        ${item.description ? `<p style="margin-top:14px;">${escapeHtml(item.description)}</p>` : ''}
        ${tagsMarkup}

        <div class="btn-row" style="margin-top:18px;">
          <a class="btn btn-primary" href="${escapeHtml(item.mediaUrl)}" download>Baixar arquivo (${escapeHtml(
    item.mediaType.toUpperCase()
  )})</a>
          <a class="btn btn-secondary" href="/#download">Baixar AuraWall Desktop</a>
        </div>
        <p style="margin-top:12px;font-size:0.84rem;color:var(--muted);">
          Dica: no AuraWall Desktop, procure por <strong>${escapeHtml(item.name)}</strong> na aba <strong>Comunidade</strong> e clique em <strong>Baixar e Usar</strong> para aplicar com um clique.
        </p>
      </div>
    </div>

    ${renderAdSlot(config, config.adsenseSlotDetail, 'Anúncio na página do wallpaper')}`;

  return renderLayout({
    title: `${item.name} — Catálogo AuraWall`,
    description: item.description || `Baixe ${item.name} para usar como papel de parede animado no AuraWall.`,
    canonicalPath: `/wallpaper/${encodeURIComponent(item.id)}`,
    config,
    bodyHtml,
    ogImageUrl: item.thumbnailUrl || undefined,
    ogImageAlt: item.name,
  });
}

export function renderProPage(config: WebRenderConfig): string {
  const ctaHtml = config.proCheckoutUrl
    ? `<a class="btn btn-pro" href="${escapeHtml(
        normalizeUrl(config.proCheckoutUrl)
      )}" target="_blank" rel="noopener noreferrer">Adquirir Licença AuraWall Pro</a>`
    : `<a class="btn btn-pro" href="/contato">Solicitar Chave AuraWall Pro</a>`;

  const bodyHtml = `
    <div class="prose" style="max-width:920px;">
      <span class="ad-label" style="margin-bottom:12px;">Versão Pro sem anúncios</span>
      <h1>AuraWall Pro</h1>
      <p>
        O aplicativo AuraWall é gratuito com todas as funções de Live Wallpaper e Proteção de Tela. Adquirindo uma chave <strong>AuraWall Pro</strong>, você remove permanentemente os banners de anúncio dentro do AuraWall Studio.
      </p>

      <h2>O que você recebe com a licença Pro</h2>
      <ul>
        <li>Remoção completa dos banners promocionais dentro da janela do Estúdio.</li>
        <li>Chave de ativação única validada diretamente pelo servidor oficial do AuraWall.</li>
        <li>Compatível com Windows 10/11 e Ubuntu / Linux.</li>
        <li>Ajuda a custear servidores, banda de downloads da comunidade e novas atualizações.</li>
      </ul>

      <div class="btn-row" style="margin:22px 0;">
        ${ctaHtml}
        <a class="btn btn-secondary" href="/galeria">Explorar Catálogo Grátis</a>
      </div>

      <h2>Como ativar no aplicativo</h2>
      <p>
        Após receber sua chave no formato <code>AURA-XXXX-XXXX-XXXX</code>, abra o AuraWall Desktop, vá em <strong>Configurações → AuraWall Pro</strong>, cole a chave e clique em <strong>Ativar Licença Pro</strong>.
      </p>
    </div>`;

  return renderLayout({
    title: 'AuraWall Pro — Remova anúncios e apoie o projeto',
    description: 'Adquira uma licença AuraWall Pro para remover anúncios do Estúdio no Windows e Linux.',
    canonicalPath: '/pro',
    config,
    bodyHtml,
  });
}

export function renderPrivacyPage(config: WebRenderConfig): string {
  const bodyHtml = `
    <article class="prose">
      <h1>Política de Privacidade</h1>
      <p><strong>Última atualização:</strong> ${new Date().toISOString().slice(0, 10)}</p>
      <p>
        Esta Política de Privacidade explica como o site e o aplicativo desktop <strong>AuraWall</strong> tratam dados técnicos e cookies em conformidade com a LGPD e com as políticas do Google AdSense.
      </p>

      <h2>1. Cookies e Publicidade (Google AdSense)</h2>
      <p>
        Este site pode exibir anúncios fornecidos pelo <strong>Google AdSense</strong>. Fornecedores terceiros, incluindo o Google, usam cookies para veicular anúncios com base em visitas anteriores a este ou a outros sites na internet.
      </p>
      <p>
        O uso de cookies de publicidade permite que o Google e seus parceiros apresentem anúncios aos usuários com base na visita ao AuraWall e/ou outros sites. Você pode desativar a publicidade personalizada acessando as <a href="https://adssettings.google.com" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">Configurações de anúncios do Google</a>.
      </p>

      <h2>2. Dados coletados pelo servidor da Comunidade</h2>
      <ul>
        <li><strong>Identificador técnico de instalação (<code>clientId</code>):</strong> UUID aleatório gerado localmente para controlar curtidas únicas (1 por instalação) e ativação de licença Pro, sem exigir nome real ou login obrigatório.</li>
        <li><strong>Uploads públicos:</strong> Nome, descrição opcional, tags, apelido opcional e registro de aceite dos Termos de Direitos Autorais (além de hash criptográfico resumido do IP para prevenção de abuso e spam).</li>
        <li><strong>Denúncias DMCA:</strong> Motivo, detalhes e contato opcional informados voluntariamente por quem reportar conteúdo.</li>
      </ul>

      <h2>3. Aplicativo Desktop</h2>
      <p>
        Suas mídias locais, configurações de papel de parede e proteção de tela permanecem armazenadas apenas no seu dispositivo. O AuraWall não coleta arquivos pessoais nem histórico de navegação fora do aplicativo.
      </p>

      <h2>4. Contato</h2>
      <p>
        Para dúvidas sobre privacidade ou remoção de dados, escreva para <a href="mailto:${escapeHtml(
          config.contactEmail
        )}" style="color:var(--cyan);text-decoration:underline;">${escapeHtml(config.contactEmail)}</a>.
      </p>
    </article>`;

  return renderLayout({
    title: 'Política de Privacidade — AuraWall',
    description: 'Política de Privacidade do AuraWall Web e Desktop, cookies do Google AdSense e LGPD.',
    canonicalPath: '/privacidade',
    config,
    bodyHtml,
  });
}

export function renderTermsPage(config: WebRenderConfig, terms: CopyrightTermsDto): string {
  const bodyHtml = `
    <article class="prose">
      <h1>Termos de Uso, Direitos Autorais e DMCA</h1>
      <p><strong>Versão vigente dos termos de envio:</strong> ${escapeHtml(terms.version)}</p>
      <pre class="terms-text">${escapeHtml(terms.text)}</pre>

      <h2>Uso do Catálogo Web e Licenças AuraWall Pro</h2>
      <p>
        Cada licença <strong>AuraWall Pro</strong> é pessoal e vinculada ao dispositivo ativado, podendo ser revogada em caso de compartilhamento público indevido ou fraude de pagamento.
      </p>

      <h2>Canal DMCA e Remoção de Conteúdo</h2>
      <p>
        Caso identifique qualquer conteúdo que viole seus direitos autorais, utilize o botão <strong>Denunciar</strong> no aplicativo ou envie notificação detalhada com o link/ID do item para <a href="mailto:${escapeHtml(
          config.contactEmail
        )}" style="color:var(--cyan);text-decoration:underline;">${escapeHtml(config.contactEmail)}</a>.
      </p>
    </article>`;

  return renderLayout({
    title: 'Termos de Uso e Direitos Autorais — AuraWall',
    description: 'Termos de Uso, Direitos Autorais e política DMCA da comunidade AuraWall.',
    canonicalPath: '/termos',
    config,
    bodyHtml,
  });
}

export function renderAboutPage(config: WebRenderConfig): string {
  const bodyHtml = `
    <article class="prose">
      <h1>Sobre o AuraWall</h1>
      <p>
        O <strong>AuraWall</strong> nasceu para oferecer uma alternativa moderna, leve e multiplataforma para papéis de parede animados (MP4, WebM, GIF e WebP) e proteção de tela no <strong>Windows 10/11</strong> e no <strong>Ubuntu / Linux</strong>.
      </p>
      <h2>Principais diferenciais</h2>
      <ul>
        <li>Anexação nativa ao Desktop no Windows 10/11 (incluindo Windows 11 24H2+) e suporte X11 no Linux.</li>
        <li>Modo Boomerang HD processado localmente com FFmpeg sem travamentos de loop reverso.</li>
        <li>Pausa automática real ao detectar jogos e vídeos em tela cheia.</li>
        <li>Catálogo unificado entre o site web e o aplicativo desktop.</li>
      </ul>
      <div class="btn-row" style="margin-top:20px;">
        <a class="btn btn-primary btn-sm" href="/galeria">Explorar Catálogo</a>
        <a class="btn btn-secondary btn-sm" href="/contato">Falar com a equipe</a>
      </div>
    </article>`;

  return renderLayout({
    title: 'Sobre o AuraWall',
    description: 'Conheça o AuraWall: papéis de parede animados e proteção de tela para Windows e Linux.',
    canonicalPath: '/sobre',
    config,
    bodyHtml,
  });
}

export function renderContactPage(config: WebRenderConfig): string {
  const bodyHtml = `
    <article class="prose">
      <h1>Contato & Suporte</h1>
      <p>Entre em contato com a equipe do AuraWall para suporte técnico, compra de licenças AuraWall Pro, parcerias comerciais ou notificações de direitos autorais (DMCA).</p>
      <h2>Canais oficiais</h2>
      <ul>
        <li><strong>E-mail de suporte e DMCA:</strong> <a href="mailto:${escapeHtml(
          config.contactEmail
        )}" style="color:var(--cyan);text-decoration:underline;">${escapeHtml(config.contactEmail)}</a></li>
        <li><strong>Repositório oficial:</strong> <a href="https://github.com/DeboraAlmeidaDevelopment/aura-wall" target="_blank" rel="noopener noreferrer" style="color:var(--cyan);text-decoration:underline;">github.com/DeboraAlmeidaDevelopment/aura-wall</a></li>
      </ul>
    </article>`;

  return renderLayout({
    title: 'Contato — AuraWall',
    description: 'Fale com o suporte do AuraWall para dúvidas, licenças Pro ou solicitações DMCA.',
    canonicalPath: '/contato',
    config,
    bodyHtml,
  });
}
