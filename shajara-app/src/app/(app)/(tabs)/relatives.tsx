import { router } from 'expo-router';
import { useMemo, useState } from 'react';
import { FlatList, Platform, StyleSheet, TextInput, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFamily } from '@/data/store';
import { count, normalize, placeText, T, yearsText } from '@/domain/format';
import type { Group } from '@/domain/kinship';
import { Avatar, Muted, Row, Txt } from '@/ui/components';
import { C, R, S, TAB_TOP } from '@/ui/theme';

const ORDER: Record<Group, number> = { mine: 0, father: 1, mother: 2, inlaw: 3, other: 4 };

export default function Relatives() {
  const { kin, photoUrl } = useFamily();
  const ins = useSafeAreaInsets();
  const [q, setQ] = useState('');

  const all = useMemo(
    () =>
      kin.people
        .filter((p) => !p.unknown)
        .map((p) => ({ p, rel: kin.relationOf(p), label: kin.labelFor(p), key: normalize([p.name, p.kunya, kin.familyNameOf(p), kin.fullName(p)].join(' ')) }))
        .sort((a, b) => (a.p.id === kin.me.id ? -1 : b.p.id === kin.me.id ? 1 : ORDER[a.rel.group] - ORDER[b.rel.group] || a.rel.a + a.rel.b - (b.rel.a + b.rel.b) || a.p.name.localeCompare(b.p.name, 'ar'))),
    [kin],
  );
  const nq = normalize(q.trim());
  const list = nq ? all.filter((x) => x.key.includes(nq) || normalize(x.label).includes(nq)) : all;

  return (
    <View style={[st.screen, { paddingTop: ins.top + S.sm + TAB_TOP }]}>
      <View style={st.head}>
        <Txt style={st.title}>الأقارب</Txt>
        <Muted>{count(all.length, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا')} في الشجرة</Muted>
        <TextInput value={q} onChangeText={setQ} placeholder="ابحث بالاسم أو القرابة (عمي، خالتي…)" placeholderTextColor={C.faint} style={st.search} clearButtonMode="while-editing" />
      </View>
      <FlatList
        data={list}
        keyExtractor={(x) => x.p.id}
        keyboardShouldPersistTaps="handled"
        contentInsetAdjustmentBehavior="automatic"
        contentContainerStyle={{ paddingBottom: Platform.OS === 'ios' ? S.xl : ins.bottom + S.xl }}
        ListEmptyComponent={<Muted style={st.empty}>لا يوجد أحد بهذا الاسم.</Muted>}
        renderItem={({ item: { p, label } }) => (
          <Row
            title={kin.fullName(p)}
            sub={[label, yearsText(p), p.dead ? T(p.gender, 'رحمه الله', 'رحمها الله') : placeText(p)].filter(Boolean).join(' • ')}
            left={<Avatar name={p.name} gender={p.gender} uri={photoUrl(p.photoPath)} size={40} dead={p.dead} />}
            onPress={() => router.push({ pathname: '/person/[id]', params: { id: p.id } })}
          />
        )}
      />
    </View>
  );
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  head: { paddingHorizontal: S.lg, paddingBottom: S.md, gap: 4 },
  title: { fontSize: 24, fontWeight: '700' },
  search: { marginTop: S.sm, minHeight: 44, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, paddingHorizontal: S.md, fontSize: 16, color: C.ink, writingDirection: 'rtl' },
  empty: { textAlign: 'center', marginTop: S.xl },
});
