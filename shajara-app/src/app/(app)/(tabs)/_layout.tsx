import { NativeTabs } from 'expo-router/native-tabs';

import { useApp } from '@/data/store';
import { ar } from '@/domain/format';
import { C } from '@/ui/theme';

export default function TabsLayout() {
  const { pendingCount } = useApp();
  return (
    <NativeTabs tintColor={C.burgundy} backgroundColor={C.card} indicatorColor={C.burgundySoft} labelStyle={{ selected: { color: C.burgundy } }}>
      <NativeTabs.Trigger name="tree">
        <NativeTabs.Trigger.Label>الشجرة</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="tree" md="account_tree" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="relatives">
        <NativeTabs.Trigger.Label>الأقارب</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.2" md="groups" />
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="proposals">
        <NativeTabs.Trigger.Label>الاقتراحات</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="tray" md="inbox" />
        {pendingCount > 0 ? <NativeTabs.Trigger.Badge>{ar(pendingCount)}</NativeTabs.Trigger.Badge> : null}
      </NativeTabs.Trigger>
      <NativeTabs.Trigger name="account">
        <NativeTabs.Trigger.Label>حسابي</NativeTabs.Trigger.Label>
        <NativeTabs.Trigger.Icon sf="person.crop.circle" md="account_circle" />
      </NativeTabs.Trigger>
    </NativeTabs>
  );
}
