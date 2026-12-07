import React, { useEffect, useRef, useState } from 'react';
import {
  buildBoomerangSequence,
  computeFitRect,
  type MediaPlaybackConfig,
  type ScreenFitMode,
} from '@aurawall/shared';

interface MediaCanvasPlayerProps {
  config: MediaPlaybackConfig | null;
  paused?: boolean;
  className?: string;
}

interface DecodedGifFrame {
  bitmap: ImageBitmap;
  durationMs: number;
}

function mapObjectFit(fitMode: ScreenFitMode): React.CSSProperties['objectFit'] {
  switch (fitMode) {
    case 'fit':
      return 'contain';
    case 'stretch':
      return 'fill';
    case 'center':
      return 'none';
    case 'fill':
    default:
      return 'cover';
  }
}

export const MediaCanvasPlayer: React.FC<MediaCanvasPlayerProps> = ({
  config,
  paused = false,
  className = '',
}) => {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const [imageDecoderFallback, setImageDecoderFallback] = useState(false);

  const isBakedVideo = Boolean(config?.isBoomerangBaked);
  const isGif = config?.mediaType === 'gif' && !isBakedVideo;
  const useGifCanvas =
    Boolean(config) &&
    isGif &&
    (config!.playbackMode === 'boomerang' || config!.fitMode === 'tile') &&
    !imageDecoderFallback;

  const useVideoTileCanvas =
    Boolean(config) && !isGif && config!.fitMode === 'tile';

  // Atualiza volume, velocidade, mute e play/pause do vídeo
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !config || isGif) return;

    video.muted = config.muted;
    video.volume = Math.min(1, Math.max(0, config.volume));
    video.playbackRate = Math.min(4, Math.max(0.25, config.playbackRate || 1));

    if (paused) {
      video.pause();
    } else if (config.playbackMode !== 'boomerang' || isBakedVideo) {
      void video.play().catch(() => {});
    }
  }, [
    config?.mediaPath,
    config?.muted,
    config?.volume,
    config?.playbackRate,
    config?.playbackMode,
    isBakedVideo,
    paused,
    isGif,
  ]);

  // Fallback de boomerang em tempo real caso o vídeo não tenha sido pré-processado pelo FFmpeg
  useEffect(() => {
    const video = videoRef.current;
    if (!video || !config || isGif || config.playbackMode !== 'boomerang' || isBakedVideo) {
      return;
    }

    let rafId = 0;
    let direction: 1 | -1 = 1;
    let virtualTime = 0;
    let lastTs = performance.now();

    if (!paused) {
      void video.play().catch(() => {});
    }

    const tick = (now: number) => {
      const dtSec = Math.min(0.08, Math.max(0, (now - lastTs) / 1000));
      lastTs = now;

      if (!paused && video.duration && Number.isFinite(video.duration) && video.duration > 0.1) {
        const rate = Math.min(4, Math.max(0.25, config.playbackRate || 1));

        if (direction === 1) {
          if (video.paused && !video.ended) {
            void video.play().catch(() => {});
          }
          if (video.ended || video.currentTime >= video.duration - 0.08) {
            direction = -1;
            video.pause();
            virtualTime = Math.min(video.duration - 0.04, video.currentTime || video.duration);
          }
        } else {
          virtualTime -= dtSec * rate;
          if (!video.seeking) {
            if (virtualTime <= 0.04) {
              direction = 1;
              virtualTime = 0;
              video.currentTime = 0;
              void video.play().catch(() => {});
            } else {
              video.currentTime = virtualTime;
            }
          }
        }
      }

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(rafId);
  }, [config?.mediaPath, config?.playbackMode, config?.playbackRate, isBakedVideo, paused, isGif]);

  // Renderiza vídeo em modo Mosaico (tile) em 60fps no canvas
  useEffect(() => {
    if (!useVideoTileCanvas || !config) return;
    const canvas = canvasRef.current;
    const video = videoRef.current;
    const container = containerRef.current;
    if (!canvas || !video || !container) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
    };
    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(container);

    const draw = () => {
      if (video.readyState >= 2) {
        ctx.fillStyle = config.backgroundColor || '#090b10';
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        const pattern = ctx.createPattern(video, 'repeat');
        if (pattern) {
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      }
      rafId = requestAnimationFrame(draw);
    };

    rafId = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(rafId);
      observer.disconnect();
    };
  }, [useVideoTileCanvas, config?.mediaPath, config?.backgroundColor]);

  // Reseta fallback quando muda a mídia
  useEffect(() => {
    setImageDecoderFallback(false);
  }, [config?.mediaPath]);

  // Decodifica GIF/WebP via ImageDecoder para Boomerang perfeito ou Mosaico
  useEffect(() => {
    if (!useGifCanvas || !config) return;

    const ImageDecoderCtor = (
      window as unknown as {
        ImageDecoder?: new (init: { data: BufferSource; type: string }) => {
          completed?: Promise<void>;
          tracks: { ready: Promise<void>; selectedTrack?: { frameCount: number } };
          decode(opts: { frameIndex: number; completeFramesOnly?: boolean }): Promise<{
            image: VideoFrame & { duration?: number | null };
          }>;
          close(): void;
        };
      }
    ).ImageDecoder;

    if (!ImageDecoderCtor) {
      setImageDecoderFallback(true);
      return;
    }

    const canvas = canvasRef.current;
    const container = containerRef.current;
    if (!canvas || !container) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let cancelled = false;
    let rafId = 0;
    const frames: DecodedGifFrame[] = [];
    let sequence: number[] = [0];
    let cursor = 0;

    const drawFrame = (frameIndex: number) => {
      const frame = frames[frameIndex];
      if (!frame) return;

      ctx.fillStyle = config.backgroundColor || '#090b10';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      if (config.fitMode === 'tile') {
        const pattern = ctx.createPattern(frame.bitmap, 'repeat');
        if (pattern) {
          ctx.fillStyle = pattern;
          ctx.fillRect(0, 0, canvas.width, canvas.height);
        }
      } else {
        const rect = computeFitRect(
          frame.bitmap.width,
          frame.bitmap.height,
          canvas.width,
          canvas.height,
          config.fitMode
        );
        ctx.drawImage(frame.bitmap, rect.x, rect.y, rect.width, rect.height);
      }
    };

    const syncSize = () => {
      const rect = container.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      if (frames.length > 0) {
        drawFrame(sequence[cursor % sequence.length]);
      }
    };
    syncSize();
    const observer = new ResizeObserver(syncSize);
    observer.observe(container);

    const run = async () => {
      try {
        const res = await fetch(config.mediaPath);
        const contentType =
          res.headers.get('content-type')?.split(';')[0]?.trim().toLowerCase() || '';
        const buffer = await res.arrayBuffer();
        if (cancelled) return;

        const mime =
          contentType === 'image/webp' || config.mediaPath.toLowerCase().includes('.webp')
            ? 'image/webp'
            : 'image/gif';

        const decoder = new ImageDecoderCtor({ data: buffer, type: mime });
        await decoder.tracks.ready;
        if (decoder.completed) {
          await decoder.completed;
        }
        const count = Math.max(1, decoder.tracks.selectedTrack?.frameCount ?? 1);

        for (let i = 0; i < count; i += 1) {
          if (cancelled) break;
          const result = await decoder.decode({ frameIndex: i, completeFramesOnly: true });
          const bitmap = await createImageBitmap(result.image);
          const rawUs = result.image.duration;
          result.image.close();

          const durationMs =
            rawUs && Number.isFinite(rawUs) && rawUs > 0
              ? Math.min(2000, Math.max(20, Math.round(rawUs / 1000)))
              : 80;

          frames.push({ bitmap, durationMs });
        }
        decoder.close();

        if (cancelled || frames.length === 0) return;

        sequence =
          config.playbackMode === 'boomerang'
            ? buildBoomerangSequence(frames.length)
            : frames.map((_, idx) => idx);

        cursor = 0;
        drawFrame(sequence[0]);

        if (paused || sequence.length <= 1) {
          return;
        }

        let lastTs = performance.now();
        let accumulatedMs = 0;

        const loopTick = (now: number) => {
          if (cancelled) return;
          const dt = Math.min(200, Math.max(0, now - lastTs));
          lastTs = now;
          accumulatedMs += dt;

          const speed = Math.min(4, Math.max(0.25, config.playbackRate || 1));
          let currentFrame = frames[sequence[cursor % sequence.length]];
          let threshold = Math.max(16, (currentFrame?.durationMs ?? 80) / speed);

          let advanced = false;
          while (accumulatedMs >= threshold) {
            accumulatedMs -= threshold;
            cursor = (cursor + 1) % sequence.length;
            currentFrame = frames[sequence[cursor]];
            threshold = Math.max(16, (currentFrame?.durationMs ?? 80) / speed);
            advanced = true;
          }

          if (advanced) {
            drawFrame(sequence[cursor]);
          }

          rafId = requestAnimationFrame(loopTick);
        };

        rafId = requestAnimationFrame(loopTick);
      } catch {
        if (!cancelled) {
          setImageDecoderFallback(true);
        }
      }
    };

    void run();

    return () => {
      cancelled = true;
      cancelAnimationFrame(rafId);
      observer.disconnect();
      for (const f of frames) {
        f.bitmap.close();
      }
    };
  }, [
    useGifCanvas,
    config?.mediaPath,
    config?.playbackMode,
    config?.fitMode,
    config?.playbackRate,
    config?.backgroundColor,
    paused,
  ]);

  if (!config) {
    return (
      <div
        className={`flex h-full w-full items-center justify-center bg-surface-950 text-sm text-slate-400 ${className}`}
      >
        Nenhuma mídia selecionada
      </div>
    );
  }

  const filterStyle: React.CSSProperties = {
    filter: `brightness(${Math.min(1.5, Math.max(0.2, config.brightness ?? 1))})`,
  };

  return (
    <div
      ref={containerRef}
      className={`relative h-full w-full overflow-hidden ${className}`}
      style={{ backgroundColor: config.backgroundColor || '#090b10' }}
    >
      {isGif ? (
        useGifCanvas ? (
          <canvas ref={canvasRef} className="h-full w-full block" style={filterStyle} />
        ) : (
          <img
            src={config.mediaPath}
            alt="AuraWall GIF"
            className="h-full w-full block select-none"
            style={{
              objectFit: mapObjectFit(config.fitMode),
              ...filterStyle,
            }}
            draggable={false}
          />
        )
      ) : (
        <>
          <video
            key={`${config.mediaPath}-${config.playbackMode}-${isBakedVideo ? 'baked' : 'raw'}`}
            ref={videoRef}
            src={config.mediaPath}
            autoPlay={!paused}
            loop={config.playbackMode === 'loop' || isBakedVideo}
            muted={config.muted}
            playsInline
            onLoadedData={(e) => {
              const el = e.currentTarget;
              el.muted = config.muted;
              el.volume = Math.min(1, Math.max(0, config.volume));
              el.playbackRate = Math.min(4, Math.max(0.25, config.playbackRate || 1));
              if (!paused && (config.playbackMode !== 'boomerang' || isBakedVideo)) {
                void el.play().catch(() => {});
              }
            }}
            className={useVideoTileCanvas ? 'hidden' : 'h-full w-full block'}
            style={{
              objectFit: mapObjectFit(config.fitMode),
              ...filterStyle,
            }}
          />
          {useVideoTileCanvas && (
            <canvas ref={canvasRef} className="h-full w-full block" style={filterStyle} />
          )}
        </>
      )}
    </div>
  );
};
