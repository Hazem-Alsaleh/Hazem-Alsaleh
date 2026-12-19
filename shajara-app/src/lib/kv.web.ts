// Session storage for Supabase on the web: the browser's own localStorage.
const memory = new Map<string, string>();
const fallback = {
  getItem: (k: string) => memory.get(k) ?? null,
  setItem: (k: string, v: string) => void memory.set(k, v),
  removeItem: (k: string) => void memory.delete(k),
} as unknown as Storage;

export const kv: Storage = typeof window !== 'undefined' && window.localStorage ? window.localStorage : fallback;
