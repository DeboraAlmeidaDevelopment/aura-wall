import * as Main from 'resource:///org/gnome/shell/ui/main.js';
import { Extension } from 'resource:///org/gnome/shell/extensions/extension.js';

const TITLE_PREFIX = '__AURAWALL_WP__:';

function isActorAlive(actor) {
  if (!actor) return false;
  try {
    if (typeof actor.is_finalized === 'function' && actor.is_finalized()) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

function parseBoundsFromTitle(title) {
  try {
    if (!title || !title.startsWith(TITLE_PREFIX)) return null;
    const rest = title.slice(TITLE_PREFIX.length);
    const colonIdx = rest.indexOf(':');
    if (colonIdx === -1) return null;
    const coords = rest.slice(colonIdx + 1).split(',').map((v) => Number(v.trim()));
    if (coords.length === 4 && coords.every((n) => Number.isFinite(n)) && coords[2] > 0 && coords[3] > 0) {
      return {
        x: Math.round(coords[0]),
        y: Math.round(coords[1]),
        width: Math.round(coords[2]),
        height: Math.round(coords[3]),
      };
    }
  } catch {
    // Fallback below
  }
  return null;
}

export default class AuraWallExtension extends Extension {
  enable() {
    this._tracked = new Map();
    this._titleSignals = new Map();
    this._restacking = false;

    try {
      this._bgGroup = Main.layoutManager?._backgroundGroup ?? null;
      if (this._bgGroup) {
        this._bgChildAddedId = this._bgGroup.connect('child-added', () => {
          this._restackWallpaperActors();
        });
      }

      this._windowCreatedId = global.display.connect('window-created', (_display, metaWindow) => {
        try {
          this._watchWindow(metaWindow);
        } catch (err) {
          console.error('[AuraWall] window-created error:', err);
        }
      });

      this._mapId = global.window_manager.connect('map', (_wm, windowActor) => {
        try {
          const metaWindow = windowActor?.meta_window;
          if (metaWindow) {
            this._tryAttachWindow(metaWindow, windowActor);
          }
        } catch (err) {
          console.error('[AuraWall] map error:', err);
        }
      });

      // Scan existing windows in case AuraWall opened before enable()
      const actors = global.get_window_actors?.() ?? [];
      for (const actor of actors) {
        try {
          const metaWindow = actor?.meta_window;
          if (metaWindow) {
            this._watchWindow(metaWindow);
            this._tryAttachWindow(metaWindow, actor);
          }
        } catch {
          // Ignore single window failures
        }
      }
    } catch (err) {
      console.error('[AuraWall] enable error:', err);
    }
  }

  _watchWindow(metaWindow) {
    if (!metaWindow || this._titleSignals.has(metaWindow)) return;
    try {
      const titleId = metaWindow.connect('notify::title', () => {
        try {
          const actor = this._findActorForWindow(metaWindow);
          this._tryAttachWindow(metaWindow, actor);
        } catch (err) {
          console.error('[AuraWall] notify::title error:', err);
        }
      });
      const unmanagedId = metaWindow.connect('unmanaged', () => {
        this._unwatchWindow(metaWindow);
        this._releaseTrackedByWindow(metaWindow);
      });
      this._titleSignals.set(metaWindow, [titleId, unmanagedId]);
      const actor = this._findActorForWindow(metaWindow);
      this._tryAttachWindow(metaWindow, actor);
    } catch {
      // Safe no-op
    }
  }

  _unwatchWindow(metaWindow) {
    const ids = this._titleSignals.get(metaWindow);
    if (!ids) return;
    for (const id of ids) {
      try {
        metaWindow.disconnect(id);
      } catch {
        // Already disconnected
      }
    }
    this._titleSignals.delete(metaWindow);
  }

  _findActorForWindow(metaWindow) {
    try {
      const direct = metaWindow.get_compositor_private?.();
      if (direct) return direct;
      const actors = global.get_window_actors?.() ?? [];
      return actors.find((a) => a?.meta_window === metaWindow) ?? null;
    } catch {
      return null;
    }
  }

  _applyWindowBounds(metaWindow, title) {
    try {
      const parsed = parseBoundsFromTitle(title);
      const primary = Main.layoutManager?.primaryMonitor;
      const bounds =
        parsed ??
        (primary
          ? {
              x: Math.round(primary.x),
              y: Math.round(primary.y),
              width: Math.round(primary.width),
              height: Math.round(primary.height),
            }
          : null);

      if (bounds && bounds.width > 0 && bounds.height > 0) {
        metaWindow.move_resize_frame(false, bounds.x, bounds.y, bounds.width, bounds.height);
      }
    } catch (err) {
      console.error('[AuraWall] move_resize_frame error:', err);
    }
  }

  _tryAttachWindow(metaWindow, windowActor) {
    if (!metaWindow || !isActorAlive(windowActor)) return;
    const title = metaWindow.get_title?.() || '';
    if (!title.startsWith(TITLE_PREFIX)) return;

    const bgGroup = this._bgGroup || Main.layoutManager?._backgroundGroup;
    if (!bgGroup || !isActorAlive(bgGroup)) return;

    try {
      metaWindow.stick?.();
      metaWindow.make_below?.();
    } catch {
      // Ignore if WM restricts on Wayland
    }

    this._applyWindowBounds(metaWindow, title);

    try {
      windowActor.reactive = false;
    } catch {
      // Ignore
    }

    const existing = this._tracked.get(windowActor);
    if (existing) {
      this._restackWallpaperActors();
      return;
    }

    try {
      const origParent = windowActor.get_parent();
      const destroyId = windowActor.connect('destroy', () => {
        this._tracked.delete(windowActor);
      });

      this._tracked.set(windowActor, {
        metaWindow,
        origParent,
        destroyId,
      });

      if (origParent && origParent !== bgGroup) {
        this._restacking = true;
        try {
          origParent.remove_child(windowActor);
          bgGroup.add_child(windowActor);
        } finally {
          this._restacking = false;
        }
      }
      this._restackWallpaperActors();
    } catch (err) {
      console.error('[AuraWall] attach actor error:', err);
    }
  }

  _restackWallpaperActors() {
    if (this._restacking) return;
    const bgGroup = this._bgGroup || Main.layoutManager?._backgroundGroup;
    if (!bgGroup || !isActorAlive(bgGroup) || !this._tracked) return;

    this._restacking = true;
    try {
      for (const actor of this._tracked.keys()) {
        if (!isActorAlive(actor)) {
          this._tracked.delete(actor);
          continue;
        }
        try {
          if (actor.get_parent() === bgGroup) {
            // Keep AuraWall surfaces right above the static background actors
            bgGroup.set_child_above_sibling(actor, null);
          }
        } catch {
          // Ignore stacking errors
        }
      }
    } finally {
      this._restacking = false;
    }
  }

  _releaseTrackedByWindow(metaWindow) {
    if (!this._tracked) return;
    for (const [actor, entry] of this._tracked.entries()) {
      if (entry.metaWindow === metaWindow) {
        this._restoreActor(actor, entry);
        this._tracked.delete(actor);
      }
    }
  }

  _restoreActor(actor, entry) {
    if (!isActorAlive(actor)) return;
    try {
      if (entry.destroyId) {
        actor.disconnect(entry.destroyId);
      }
    } catch {
      // Ignore
    }
    try {
      actor.reactive = true;
    } catch {
      // Ignore
    }
    try {
      const currentParent = actor.get_parent();
      if (
        entry.origParent &&
        isActorAlive(entry.origParent) &&
        currentParent !== entry.origParent
      ) {
        currentParent?.remove_child(actor);
        entry.origParent.add_child(actor);
      }
    } catch {
      // Ignore during shutdown/unmap
    }
  }

  disable() {
    try {
      if (this._windowCreatedId) {
        global.display.disconnect(this._windowCreatedId);
        this._windowCreatedId = null;
      }
      if (this._mapId) {
        global.window_manager.disconnect(this._mapId);
        this._mapId = null;
      }
      if (this._bgGroup && this._bgChildAddedId && isActorAlive(this._bgGroup)) {
        this._bgGroup.disconnect(this._bgChildAddedId);
        this._bgChildAddedId = null;
      }
      if (this._titleSignals) {
        for (const metaWindow of Array.from(this._titleSignals.keys())) {
          this._unwatchWindow(metaWindow);
        }
        this._titleSignals.clear();
      }
      if (this._tracked) {
        for (const [actor, entry] of this._tracked.entries()) {
          this._restoreActor(actor, entry);
        }
        this._tracked.clear();
      }
    } catch (err) {
      console.error('[AuraWall] disable error:', err);
    } finally {
      this._bgGroup = null;
    }
  }
}
