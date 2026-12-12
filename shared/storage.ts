/**
 * Namespaced, versioned localStorage saves. Every key is `flash-arcade:<namespace>`,
 * so games never collide. Corrupt, missing or old-version data falls back to defaults,
 * and storage errors (private mode, quota) never throw.
 *
 *   interface Save { unlocked: number; best: Record<string, number> }
 *   const save = createStore<Save>('volt-and-moss', { unlocked: 1, best: {} });
 *   const data = save.load();
 *   data.unlocked = 2;
 *   save.save(data);
 *   save.update((d) => ({ ...d, unlocked: 3 }));
 */

export const STORAGE_PREFIX = 'flash-arcade:';

export interface Store<T> {
  readonly key: string;
  load(): T;
  save(data: T): void;
  update(fn: (current: T) => T): T;
  clear(): void;
}

interface Envelope<T> {
  v: number;
  data: T;
}

export function createStore<T>(namespace: string, defaults: T, version = 1): Store<T> {
  const key = STORAGE_PREFIX + namespace;
  const fresh = (): T => structuredClone(defaults);

  const store: Store<T> = {
    key,
    load() {
      try {
        const raw = localStorage.getItem(key);
        if (!raw) return fresh();
        const parsed = JSON.parse(raw) as Envelope<T>;
        if (parsed?.v !== version || parsed.data === undefined) return fresh();
        if (isPlainObject(defaults)) {
          return isPlainObject(parsed.data) ? ({ ...fresh(), ...parsed.data } as T) : fresh();
        }
        if (Array.isArray(defaults) !== Array.isArray(parsed.data) || typeof parsed.data !== typeof defaults) return fresh();
        return parsed.data;
      } catch {
        return fresh();
      }
    },
    save(data) {
      try {
        localStorage.setItem(key, JSON.stringify({ v: version, data } satisfies Envelope<T>));
      } catch {
        /* storage unavailable or full: progress just isn't persisted */
      }
    },
    update(fn) {
      const next = fn(store.load());
      store.save(next);
      return next;
    },
    clear() {
      try {
        localStorage.removeItem(key);
      } catch {
        /* ignore */
      }
    },
  };
  return store;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}
