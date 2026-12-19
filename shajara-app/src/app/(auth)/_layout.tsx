import { Stack } from 'expo-router';

import { C } from '@/ui/theme';

export default function AuthLayout() {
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
      <Stack.Screen name="welcome" options={{ headerShown: false }} />
      <Stack.Screen name="sign-in" options={{ title: 'تسجيل الدخول' }} />
    </Stack>
  );
}
