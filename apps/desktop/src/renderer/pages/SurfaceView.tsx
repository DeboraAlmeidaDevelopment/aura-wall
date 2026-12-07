import React, { useEffect, useRef, useState } from 'react';
import type { SurfaceInitPayload } from '../../shared/ipc.js';
import { MediaCanvasPlayer } from '../player/MediaCanvasPlayer.js';

export const SurfaceView: React.FC = () => {
  const [payload, setPayload] = useState<SurfaceInitPayload | null>(null);
  const mountedAtRef = useRef<number>(Date.now());
  const startPointerRef = useRef<{ x: number; y: number } | null>(null);

  const hashQuery = window.location.hash.split('?')[1] || '';
  const search = new URLSearchParams(hashQuery);
  const surfaceId = search.get('surfaceId') || '';
  const role = (search.get('role') as 'wallpaper' | 'screensaver') || 'wallpaper';

  useEffect(() => {
    let active = true;
    if (surfaceId && window.auraWall) {
      void window.auraWall.getSurfacePayload(surfaceId).then((initial) => {
        if (active && initial) {
          setPayload(initial);
        }
      });
    }

    const unsubscribe = window.auraWall?.onSurfaceConfigUpdated((next) => {
      if (!surfaceId || next.surfaceId === surfaceId) {
        setPayload(next);
      }
    });

    return () => {
      active = false;
      unsubscribe?.();
    };
  }, [surfaceId]);

  // Em modo proteção de tela: qualquer interação após 400ms dispensa o screensaver
  useEffect(() => {
    if (role !== 'screensaver') return;

    const dismiss = () => {
      if (Date.now() - mountedAtRef.current < 400) return;
      void window.auraWall?.dismissScreensaver();
    };

    const onMouseMove = (e: MouseEvent) => {
      if (Date.now() - mountedAtRef.current < 400) return;
      if (!startPointerRef.current) {
        startPointerRef.current = { x: e.screenX, y: e.screenY };
        return;
      }
      const dist = Math.hypot(
        e.screenX - startPointerRef.current.x,
        e.screenY - startPointerRef.current.y
      );
      if (dist > 8) {
        dismiss();
      }
    };

    window.addEventListener('mousemove', onMouseMove);
    window.addEventListener('mousedown', dismiss);
    window.addEventListener('keydown', dismiss);
    window.addEventListener('wheel', dismiss);

    return () => {
      window.removeEventListener('mousemove', onMouseMove);
      window.removeEventListener('mousedown', dismiss);
      window.removeEventListener('keydown', dismiss);
      window.removeEventListener('wheel', dismiss);
    };
  }, [role]);

  return (
    <div
      className={`h-screen w-screen overflow-hidden bg-black ${
        role === 'screensaver' ? 'cursor-none' : ''
      }`}
    >
      <MediaCanvasPlayer config={payload?.config ?? null} paused={payload?.paused ?? false} />
    </div>
  );
};
