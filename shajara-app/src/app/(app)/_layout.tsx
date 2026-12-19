import { Stack } from 'expo-router';

import { useApp } from '@/data/store';
import { Loading } from '@/ui/components';
import { C } from '@/ui/theme';

export default function AppLayout() {
  const { kin, family } = useApp();
  // Screens below can rely on a loaded family.
  if (!kin || !family) return <Loading />;
  return (
    <Stack
      screenOptions={{
        headerStyle: { backgroundColor: C.paper },
        headerTintColor: C.burgundy,
        headerTitleStyle: { color: C.ink },
        headerShadowVisible: false,
        headerBackTitle: 'رجوع',
        contentStyle: { backgroundColor: C.paper },
      }}>
      <Stack.Screen name="(tabs)" options={{ headerShown: false }} />
      <Stack.Screen name="person/[id]" options={{ title: '' }} />
      <Stack.Screen name="edit" options={{ title: '' }} />
      <Stack.Screen name="add-relative" options={{ title: 'أضف قريبًا', presentation: 'formSheet', sheetAllowedDetents: [0.8, 1], sheetGrabberVisible: true }} />
      <Stack.Screen name="members" options={{ title: 'أعضاء العائلة' }} />
    </Stack>
  );
}
