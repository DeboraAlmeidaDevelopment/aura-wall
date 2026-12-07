import React, { useEffect, useState } from 'react';
import {
  FolderHeart,
  Globe,
  Menu,
  Monitor,
  Settings,
  Sparkles,
  Tv,
} from 'lucide-react';
import type {
  AppSettings,
  DisplayInfo,
  LocalWallpaperItem,
  StartupStatusDto,
  SystemCapabilitiesDto,
} from '@aurawall/shared';
import type { WallpaperStateSnapshot } from '../shared/ipc.js';
import { AdBanner } from './components/AdBanner.js';
import { ShareWallpaperModal } from './components/ShareWallpaperModal.js';
import { CommunityTab } from './pages/CommunityTab.js';
import { LibraryTab } from './pages/LibraryTab.js';
import { ScreensaverTab } from './pages/ScreensaverTab.js';
import { SettingsTab } from './pages/SettingsTab.js';
import { SurfaceView } from './pages/SurfaceView.js';
import { WallpaperTab } from './pages/WallpaperTab.js';

type TabKey = 'library' | 'wallpaper' | 'screensaver' | 'community' | 'settings';

export const App: React.FC = () => {
  const isSurfaceRoute = window.location.hash.startsWith('#/surface');
  if (isSurfaceRoute) {
    return <SurfaceView />;
  }

  return <StudioApp />;
};

const StudioApp: React.FC = () => {
  const [activeTab, setActiveTab] = useState<TabKey>('library');
  const [settings, setSettings] = useState<AppSettings | null>(null);
  const [library, setLibrary] = useState<LocalWallpaperItem[]>([]);
  const [displays, setDisplays] = useState<DisplayInfo[]>([]);
  const [startupStatus, setStartupStatus] = useState<StartupStatusDto | null>(null);
  const [capabilities, setCapabilities] = useState<SystemCapabilitiesDto | null>(null);
  const [wallpaperState, setWallpaperState] = useState<WallpaperStateSnapshot>({
    active: false,
    paused: false,
    pauseReason: null,
    screensaverActive: false,
    ffmpegAvailable: false,
  });

  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [shareModalMode, setShareModalMode] = useState<'share' | 'import'>('share');
  const [pendingImportPaths, setPendingImportPaths] = useState<string[]>([]);
  const [shareInitialItem, setShareInitialItem] = useState<LocalWallpaperItem | null>(null);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  useEffect(() => {
    const loadAll = async () => {
      const [s, lib, disp, st, cap, wpState] = await Promise.all([
        window.auraWall.getSettings(),
        window.auraWall.getLibrary(),
        window.auraWall.getDisplays(),
        window.auraWall.getStartupStatus(),
        window.auraWall.getSystemCapabilities(),
        window.auraWall.getWallpaperState(),
      ]);
      setSettings(s);
      setLibrary(lib);
      setDisplays(disp);
      setStartupStatus(st);
      setCapabilities(cap);
      setWallpaperState(wpState);
    };

    void loadAll();

    const unsubState = window.auraWall.onStateChanged(setWallpaperState);
    const unsubDisplays = window.auraWall.onDisplaysChanged(setDisplays);

    return () => {
      unsubState();
      unsubDisplays();
    };
  }, []);

  if (!settings) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-surface-950 text-sm text-slate-300">
        Carregando AuraWall Studio...
      </div>
    );
  }

  const handleUpdateSettings = async (patch: Partial<AppSettings>) => {
    const updated = await window.auraWall.updateSettings(patch);
    setSettings(updated);
  };

  const handleApplyAsWallpaper = async (item: LocalWallpaperItem) => {
    const updated = await window.auraWall.updateSettings({
      wallpaperEnabled: true,
      globalWallpaper: {
        ...settings.globalWallpaper,
        mediaId: item.id,
      },
    });
    setSettings(updated);
    setActiveTab('wallpaper');
  };

  const handleApplyAsScreensaver = async (item: LocalWallpaperItem) => {
    const updated = await window.auraWall.updateSettings({
      screensaver: {
        ...settings.screensaver,
        enabled: true,
        useSameAsWallpaper: false,
        mediaId: item.id,
      },
    });
    setSettings(updated);
    setActiveTab('screensaver');
  };

  const handleCommunityItemDownloaded = async () => {
    const lib = await window.auraWall.getLibrary();
    setLibrary(lib);
  };

  const handleUseCommunityItem = async (item: LocalWallpaperItem) => {
    const lib = await window.auraWall.getLibrary();
    setLibrary(lib);
    await handleApplyAsWallpaper(item);
  };

  const navItems: Array<{ key: TabKey; label: string; icon: React.ReactNode }> = [
    { key: 'library', label: 'Biblioteca', icon: <FolderHeart className="h-4 w-4" /> },
    { key: 'wallpaper', label: 'Plano de Fundo', icon: <Monitor className="h-4 w-4" /> },
    { key: 'screensaver', label: 'Proteção de Tela', icon: <Tv className="h-4 w-4" /> },
    { key: 'community', label: 'Comunidade', icon: <Globe className="h-4 w-4" /> },
    { key: 'settings', label: 'Configurações', icon: <Settings className="h-4 w-4" /> },
  ];

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-surface-950 text-slate-100">
      {/* Sidebar */}
      <aside
        className={`flex shrink-0 flex-col justify-between border-r border-slate-800/90 bg-surface-900 transition-all duration-200 ${
          sidebarCollapsed ? 'w-[72px] p-3' : 'w-60 p-4'
        }`}
      >
        <div className="space-y-6">
          <div
            className={`flex items-center ${
              sidebarCollapsed ? 'justify-center' : 'justify-between px-1'
            }`}
          >
            {!sidebarCollapsed && (
              <div className="flex min-w-0 items-center gap-2.5">
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-accent-500 to-indigo-600 text-white shadow-lg shadow-accent-600/25">
                  <Sparkles className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <div className="truncate text-sm font-bold tracking-tight text-white">
                    AuraWall
                  </div>
                  <div className="truncate text-[11px] text-slate-400">
                    Wallpaper & Screensaver
                  </div>
                </div>
              </div>
            )}

            <button
              type="button"
              onClick={() => setSidebarCollapsed((prev) => !prev)}
              title={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
              aria-label={sidebarCollapsed ? 'Expandir menu' : 'Recolher menu'}
              className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-slate-300 transition hover:bg-surface-800 hover:text-white"
            >
              <Menu className="h-4 w-4" />
            </button>
          </div>

          <nav className="space-y-1">
            {navItems.map((nav) => (
              <button
                key={nav.key}
                type="button"
                onClick={() => setActiveTab(nav.key)}
                title={nav.label}
                aria-label={nav.label}
                className={`flex w-full items-center rounded-xl py-2.5 text-xs font-semibold transition ${
                  sidebarCollapsed ? 'justify-center px-0' : 'gap-3 px-3'
                } ${
                  activeTab === nav.key
                    ? 'bg-accent-600 text-white shadow-md shadow-accent-600/20'
                    : 'text-slate-300 hover:bg-surface-800 hover:text-white'
                }`}
              >
                <span className="shrink-0">{nav.icon}</span>
                {!sidebarCollapsed && <span className="whitespace-nowrap">{nav.label}</span>}
              </button>
            ))}
          </nav>
        </div>

        {sidebarCollapsed ? (
          <div
            className="flex flex-col items-center gap-2 rounded-xl border border-slate-800 bg-surface-950/70 py-2.5"
            title={`Wallpaper: ${
              wallpaperState.active ? (wallpaperState.paused ? 'Pausado' : 'Ativo') : 'Inativo'
            } | Proteção de Tela: ${
              settings.screensaver.enabled ? `${settings.screensaver.idleTimeoutSeconds}s` : 'Desativada'
            }`}
          >
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                wallpaperState.active
                  ? wallpaperState.paused
                    ? 'bg-amber-300'
                    : 'bg-emerald-400'
                  : 'bg-slate-600'
              }`}
            />
            <span
              className={`h-2.5 w-2.5 rounded-full ${
                settings.screensaver.enabled ? 'bg-emerald-400' : 'bg-slate-600'
              }`}
            />
          </div>
        ) : (
          <div className="space-y-2 rounded-xl border border-slate-800 bg-surface-950/70 p-3 text-[11px]">
            <div className="flex items-center justify-between gap-2">
              <span className="whitespace-nowrap text-slate-400">Wallpaper</span>
              <span
                className={`whitespace-nowrap font-semibold ${
                  wallpaperState.active
                    ? wallpaperState.paused
                      ? 'text-amber-300'
                      : 'text-emerald-400'
                    : 'text-slate-500'
                }`}
              >
                {wallpaperState.active
                  ? wallpaperState.paused
                    ? 'Pausado'
                    : 'Ativo'
                  : 'Inativo'}
              </span>
            </div>
            <div className="flex items-center justify-between gap-2">
              <span className="whitespace-nowrap text-slate-400">Proteção de Tela</span>
              <span
                className={`whitespace-nowrap ${
                  settings.screensaver.enabled
                    ? 'font-semibold text-emerald-400'
                    : 'text-slate-500'
                }`}
              >
                {settings.screensaver.enabled
                  ? `${settings.screensaver.idleTimeoutSeconds}s`
                  : 'Desativada'}
              </span>
            </div>
          </div>
        )}
      </aside>

      {/* Main Area + Discreet Studio Ad Footer */}
      <div className="flex min-w-0 flex-1 flex-col overflow-hidden">
        <main className="flex-1 overflow-y-auto p-6">
          {activeTab === 'library' && (
            <LibraryTab
              library={library}
              settings={settings}
              onImportPick={() => {
                void window.auraWall.pickMediaFiles().then((paths) => {
                  if (paths.length > 0) {
                    setShareModalMode('import');
                    setPendingImportPaths(paths);
                    setShareInitialItem(null);
                    setShareModalOpen(true);
                  }
                });
              }}
              onImportPaths={(paths) => {
                if (paths.length > 0) {
                  void window.auraWall.registerPreviewPaths(paths).then(() => {
                    setShareModalMode('import');
                    setPendingImportPaths(paths);
                    setShareInitialItem(null);
                    setShareModalOpen(true);
                  });
                }
              }}
              onApplyAsWallpaper={(item) => void handleApplyAsWallpaper(item)}
              onApplyAsScreensaver={(item) => void handleApplyAsScreensaver(item)}
              onShareItem={(item) => {
                setShareModalMode('share');
                setPendingImportPaths([]);
                setShareInitialItem(item);
                setShareModalOpen(true);
              }}
              onDeleteItem={(id) => void window.auraWall.deleteLibraryItem(id).then(setLibrary)}
            />
          )}

          {activeTab === 'wallpaper' && (
            <WallpaperTab
              settings={settings}
              library={library}
              displays={displays}
              state={wallpaperState}
              ffmpegAvailable={capabilities?.ffmpegAvailable ?? false}
              onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
              onTogglePause={() => void window.auraWall.toggleWallpaperPause().then(setWallpaperState)}
            />
          )}

          {activeTab === 'screensaver' && (
            <ScreensaverTab
              settings={settings}
              library={library}
              onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
              onTriggerNow={() => void window.auraWall.triggerScreensaverNow()}
            />
          )}

          {activeTab === 'community' && (
            <CommunityTab
              apiBaseUrl={settings.communityApiUrl}
              clientId={settings.clientId}
              downloadedCommunityIds={library
                .map((x) => x.communityId)
                .filter((id): id is string => Boolean(id))}
              onOpenShareModal={() => {
                setShareModalMode('share');
                setPendingImportPaths([]);
                setShareInitialItem(null);
                setShareModalOpen(true);
              }}
              onDownloadedItem={handleCommunityItemDownloaded}
              onUseDownloadedItem={handleUseCommunityItem}
            />
          )}

          {activeTab === 'settings' && (
            <SettingsTab
              settings={settings}
              startupStatus={startupStatus}
              capabilities={capabilities}
              onUpdateSettings={(patch) => void handleUpdateSettings(patch)}
              onToggleStartWithWindows={(enabled) =>
                void window.auraWall.setStartWithWindows(enabled).then((st) => {
                  setStartupStatus(st);
                  void window.auraWall.getSettings().then(setSettings);
                })
              }
            />
          )}
        </main>

        {/* Banner de anúncios apenas dentro da janela do Estúdio (conforme política Microsoft Store) */}
        <footer className="border-t border-slate-800/80 bg-surface-950 px-6 py-3">
          <AdBanner
            apiBaseUrl={settings.communityApiUrl}
            slot="studio-footer"
            hidden={settings.proAdFreeUnlocked}
            onInternalNavigate={(tab) => setActiveTab(tab)}
          />
        </footer>
      </div>

      <ShareWallpaperModal
        open={shareModalOpen}
        mode={shareModalMode}
        pendingImportPaths={pendingImportPaths}
        apiBaseUrl={settings.communityApiUrl}
        library={library}
        initialItem={shareInitialItem}
        defaultPlaybackMode={settings.globalWallpaper.playbackMode}
        defaultFitMode={settings.globalWallpaper.fitMode}
        onClose={() => setShareModalOpen(false)}
        onLibraryUpdated={setLibrary}
        onPublished={() => {
          if (shareModalMode === 'share') {
            setActiveTab('community');
          }
        }}
      />
    </div>
  );
};
