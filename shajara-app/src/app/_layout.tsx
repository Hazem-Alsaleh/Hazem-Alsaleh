import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { I18nManager, Platform, StyleSheet } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';

import { AppProvider, useApp } from '@/data/store';
import { Center, H1, Muted } from '@/ui/components';
import { C } from '@/ui/theme';

// The app is Arabic only. Builds are right-to-left through the expo-localization plugin (app.json);
// this covers Expo Go, where it applies from the next start.
if (Platform.OS !== 'web' && !I18nManager.isRTL) {
  I18nManager.allowRTL(true);
  I18nManager.forceRTL(true);
}

SplashScreen.preventAutoHideAsync().catch(() => {});

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={st.root}>
      <AppProvider>
        <StatusBar style="dark" />
        <Gate />
      </AppProvider>
    </GestureHandlerRootView>
  );
}

function Gate() {
  const { status } = useApp();
  useEffect(() => {
    if (status !== 'loading') SplashScreen.hideAsync().catch(() => {});
  }, [status]);

  // Wait (behind the splash screen) until we know who is signed in, so a link to a screen is kept.
  if (status === 'loading') return null;

  if (status === 'unconfigured') {
    return (
      <Center>
        <H1>الإعداد غير مكتمل</H1>
        <Muted style={st.center}>
          أضف عنوان مشروع Supabase ومفتاحه في ملف ‎.env‎ ثم أعد تشغيل التطبيق. الخطوات في ملف README.
        </Muted>
      </Center>
    );
  }

  return (
    <Stack screenOptions={{ headerShown: false, contentStyle: { backgroundColor: C.paper } }}>
      <Stack.Screen name="index" />
      <Stack.Protected guard={status === 'signedOut'}>
        <Stack.Screen name="(auth)" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'noFamily'}>
        <Stack.Screen name="(onboard)" />
      </Stack.Protected>
      <Stack.Protected guard={status === 'ready'}>
        <Stack.Screen name="(app)" />
      </Stack.Protected>
    </Stack>
  );
}

const st = StyleSheet.create({
  // direction: 'rtl' also turns the web version right-to-left.
  root: { flex: 1, direction: 'rtl', backgroundColor: C.paper },
  center: { textAlign: 'center', marginTop: 8 },
});
