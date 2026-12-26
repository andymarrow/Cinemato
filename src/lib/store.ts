/** What the app remembers between visits. When the phone has no room, or forbids it, things are remembered until the app closes. */
const kept = new Map<string, string>();
export const store = {
  get(key: string): string | null { if (kept.has(key)) return kept.get(key)!; try { return localStorage.getItem(key); } catch { return null; } },
  /** False when it will be forgotten once the app closes. */
  set(key: string, value: string): boolean { try { localStorage.setItem(key, value); kept.delete(key); return true; } catch { kept.set(key, value); return false; } },
  drop(key: string) { kept.delete(key); try { localStorage.removeItem(key); } catch { /* nothing to forget */ } },
  read<T>(key: string, or: T): T { try { return (JSON.parse(this.get(key) ?? 'null') as T) ?? or; } catch { return or; } },
};
