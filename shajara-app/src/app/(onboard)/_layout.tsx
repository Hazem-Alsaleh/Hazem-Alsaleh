import { Stack } from 'expo-router';

import { C } from '@/ui/theme';

export default function OnboardLayout() {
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
      <Stack.Screen name="start" options={{ headerShown: false }} />
      <Stack.Screen name="create-family" options={{ title: 'شجرة جديدة' }} />
      <Stack.Screen name="join-family" options={{ title: 'الانضمام إلى عائلة' }} />
    </Stack>
  );
}
