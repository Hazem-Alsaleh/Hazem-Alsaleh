import { createClient } from '@supabase/supabase-js';
import { AppState, Platform } from 'react-native';

import { kv } from './kv';

const url = process.env.EXPO_PUBLIC_SUPABASE_URL ?? '';
const key = process.env.EXPO_PUBLIC_SUPABASE_KEY ?? '';

/** False until the project's URL and publishable key are set in .env (see README). */
export const configured = /^https?:\/\//.test(url) && key.length > 20;

export const supabase = createClient(configured ? url : 'https://not-configured.supabase.co', configured ? key : 'not-configured', {
  auth: {
    storage: kv,
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});

// Refresh the session only while the app is in the foreground (recommended for React Native).
if (Platform.OS !== 'web' && configured) {
  AppState.addEventListener('change', (state) => {
    if (state === 'active') supabase.auth.startAutoRefresh();
    else supabase.auth.stopAutoRefresh();
  });
}
