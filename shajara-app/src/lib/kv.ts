// Session storage for Supabase on iOS and Android: a localStorage backed by SQLite.
import 'expo-sqlite/localStorage/install';

export const kv: Storage = globalThis.localStorage;
