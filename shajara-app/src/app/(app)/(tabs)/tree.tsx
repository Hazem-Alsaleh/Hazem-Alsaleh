import { router, useLocalSearchParams } from 'expo-router';
import { useMemo, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';

import { useFamily } from '@/data/store';
import { count } from '@/domain/format';
import { type Card, layoutTree } from '@/domain/layout';
import type { Person } from '@/domain/types';
import { Choice, Muted, Txt } from '@/ui/components';
import { C, R, S, TAB_TOP } from '@/ui/theme';
import { TreeView } from '@/ui/TreeView';

type Mode = 'focus' | 'descendants';

export default function TreeScreen() {
  const { kin, family, isAdmin, pendingCount, photoUrl } = useFamily();
  const params = useLocalSearchParams<{ focus?: string }>();
  const ins = useSafeAreaInsets();
  const [mode, setMode] = useState<Mode>('focus');
  const [focusId, setFocusId] = useState<string>(params.focus || kin.me.id);

  // Opened from a person's page with «عرض شجرته»: follow the new focus parameter.
  const [seenParam, setSeenParam] = useState(params.focus);
  if (params.focus !== seenParam) {
    setSeenParam(params.focus);
    if (params.focus) {
      setFocusId(params.focus);
      setMode('focus');
    }
  }

  const focus = kin.get(focusId) ?? kin.me;
  const root = useMemo(() => topAncestor(kin.fatherOf.bind(kin), focus), [kin, focus]);
  const layout = useMemo(() => layoutTree(kin, mode === 'focus' ? { mode, id: focus.id } : { mode, id: root.id }), [kin, mode, focus.id, root.id]);

  const onCard = (c: Card) => {
    if (c.placeholder) {
      if (c.placeholder === 'father' || c.placeholder === 'mother') {
        router.push({ pathname: '/edit', params: { anchor: focus.id, rel: 'parent', g: c.placeholder === 'father' ? 'm' : 'f' } });
      } else if (c.placeholder === 'spouse') {
        router.push({ pathname: '/edit', params: { anchor: focus.id, rel: 'spouse', g: focus.gender === 'm' ? 'f' : 'm' } });
      } else {
        router.push({ pathname: '/edit', params: { anchor: focus.id, rel: 'child', g: 'm' } });
      }
      return;
    }
    if (!c.person) return;
    if (mode === 'focus' && c.person.id !== focus.id) setFocusId(c.person.id);
    else router.push({ pathname: '/person/[id]', params: { id: c.person.id } });
  };

  const isMe = focus.id === kin.me.id;
  const label = isMe ? 'أنت' : focus.unknown ? 'غير معروف' : kin.labelFor(focus);

  return (
    <View style={st.screen}>
      <View style={[st.header, { paddingTop: ins.top + S.sm + TAB_TOP }]}>
        <View style={st.titleRow}>
          <View style={st.flex}>
            <Txt style={st.family} numberOfLines={1}>
              {family.name}
            </Txt>
            <Muted numberOfLines={1}>
              {mode === 'focus' ? `شجرة ${focus.unknown ? 'شخص غير معروف' : focus.name} • ${label}` : `ذرية ${root.unknown ? 'الجد' : root.name}`}
            </Muted>
          </View>
          {!isMe ? (
            <Pressable accessibilityRole="button" onPress={() => setFocusId(kin.me.id)} style={st.meBtn}>
              <Text style={st.meText}>شجرتي</Text>
            </Pressable>
          ) : null}
        </View>
        <Choice<Mode>
          value={mode}
          onChange={setMode}
          options={[
            { value: 'focus', label: 'حول الشخص' },
            { value: 'descendants', label: 'الذرية كاملة' },
          ]}
        />
        {isAdmin && pendingCount > 0 ? (
          <Pressable onPress={() => router.navigate('/proposals')} style={st.banner}>
            <Text style={st.bannerText}>{count(pendingCount, 'اقتراح واحد ينتظر', 'اقتراحان ينتظران', 'اقتراحات تنتظر', 'اقتراحًا ينتظر')} موافقتك ‹</Text>
          </Pressable>
        ) : null}
      </View>
      <TreeView layout={layout} kin={kin} photoUrl={photoUrl} onCard={onCard} resetKey={`${mode}:${mode === 'focus' ? focus.id : root.id}`} />
      {/* SafeAreaView measures its own insets, so the button stays above the tab bar. */}
      <SafeAreaView edges={['bottom']} style={st.footer} pointerEvents="box-none">
        <Muted style={st.hint}>اسحب للتنقّل وقرّب بإصبعين. اضغط على شخص لترى شجرته.</Muted>
        <Pressable accessibilityRole="button" onPress={() => router.push({ pathname: '/add-relative', params: { id: focus.id } })} style={({ pressed }) => [st.fab, pressed && { opacity: 0.85 }]}>
          <Text style={st.fabText}>+ أضف قريبًا {focus.id === kin.me.id ? 'لك' : `لـ${focus.unknown ? 'هذا الشخص' : focus.name}`}</Text>
        </Pressable>
      </SafeAreaView>
    </View>
  );
}

/** The oldest known ancestor on the father's side, where a descendants tree starts. */
function topAncestor(fatherOf: (p: Person) => Person | undefined, p: Person): Person {
  let cur = p;
  for (let i = 0; i < 30; i++) {
    const f = fatherOf(cur);
    if (!f) break;
    cur = f;
  }
  return cur;
}

const st = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.paper },
  header: { paddingHorizontal: S.lg, paddingBottom: S.sm, gap: S.sm, backgroundColor: C.paper, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border, zIndex: 2 },
  titleRow: { flexDirection: 'row', alignItems: 'center', gap: S.sm },
  flex: { flex: 1 },
  family: { fontSize: 20, fontWeight: '700' },
  meBtn: { backgroundColor: C.burgundySoft, borderRadius: R.pill, paddingHorizontal: 12, paddingVertical: 6 },
  meText: { color: C.burgundy, fontWeight: '700', fontSize: 14 },
  banner: { backgroundColor: C.goldSoft, borderRadius: R.md, paddingVertical: 8, paddingHorizontal: S.md },
  bannerText: { color: C.gold, fontWeight: '700', fontSize: 14, writingDirection: 'rtl' },
  footer: { position: 'absolute', left: 0, right: 0, bottom: 0, paddingBottom: S.md, alignItems: 'center', gap: S.sm, paddingHorizontal: S.lg },
  hint: { fontSize: 12, textAlign: 'center', backgroundColor: 'rgba(248,243,234,0.85)', paddingHorizontal: 8, borderRadius: 6 },
  fab: { backgroundColor: C.burgundy, borderRadius: R.pill, paddingHorizontal: S.xl, paddingVertical: 14, shadowColor: '#000', shadowOpacity: 0.18, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 5, maxWidth: '100%' },
  fabText: { color: C.white, fontWeight: '700', fontSize: 16, writingDirection: 'rtl' },
});
