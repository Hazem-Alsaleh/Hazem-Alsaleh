import { Redirect } from 'expo-router';
import { View } from 'react-native';

import { useApp } from '@/data/store';
import { C } from '@/ui/theme';

/** Sends the user to the right place for where they are: sign in, start a family, or the tree. */
export default function Index() {
  const { status } = useApp();
  if (status === 'signedOut') return <Redirect href="/welcome" />;
  if (status === 'noFamily') return <Redirect href="/start" />;
  if (status === 'ready') return <Redirect href="/tree" />;
  return <View style={{ flex: 1, backgroundColor: C.paper }} />;
}
