import React, { useEffect, useState } from 'react';
import { ExternalLink, Megaphone } from 'lucide-react';
import type { AdPlacementDto } from '@aurawall/shared';
import { getActiveAdForSlot } from '../services/adService.js';

interface AdBannerProps {
  apiBaseUrl: string;
  slot: AdPlacementDto['slot'];
  hidden?: boolean;
  onInternalNavigate?: (target: 'community' | 'settings') => void;
}

export const AdBanner: React.FC<AdBannerProps> = ({
  apiBaseUrl,
  slot,
  hidden = false,
  onInternalNavigate,
}) => {
  const [ad, setAd] = useState<AdPlacementDto | null>(null);

  useEffect(() => {
    if (hidden) return;
    let active = true;
    void getActiveAdForSlot(apiBaseUrl, slot).then((data) => {
      if (active) setAd(data);
    });
    return () => {
      active = false;
    };
  }, [apiBaseUrl, slot, hidden]);

  if (hidden || !ad) {
    return null;
  }

  const handleAction = () => {
    if (ad.targetUrl === 'aurawall://community') {
      onInternalNavigate?.('community');
      return;
    }
    if (ad.targetUrl === 'aurawall://settings') {
      onInternalNavigate?.('settings');
      return;
    }
    void window.auraWall.openExternalUrl(ad.targetUrl);
  };

  return (
    <div className="flex items-center justify-between gap-4 rounded-xl border border-slate-800/90 bg-surface-900/90 px-4 py-2.5 shadow-sm">
      <div className="flex min-w-0 items-center gap-3">
        <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-accent-500/15 text-accent-400">
          <Megaphone className="h-4 w-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="rounded bg-slate-800 px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-slate-300">
              {ad.badge}
            </span>
            <p className="truncate text-xs font-semibold text-slate-100">{ad.title}</p>
          </div>
          <p className="truncate text-xs text-slate-400">{ad.description}</p>
        </div>
      </div>

      <button
        type="button"
        onClick={handleAction}
        className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-slate-700 bg-surface-800 px-3 py-1.5 text-xs font-medium text-slate-100 transition hover:border-accent-500/60 hover:bg-surface-700"
      >
        {ad.ctaLabel}
        {!ad.targetUrl.startsWith('aurawall://') && <ExternalLink className="h-3.5 w-3.5" />}
      </button>
    </div>
  );
};
