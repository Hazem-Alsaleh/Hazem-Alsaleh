import { type Href, router, useLocalSearchParams } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useFamily } from '@/data/store';
import { T } from '@/domain/format';
import type { Gender, Rel } from '@/domain/types';
import { Muted, Page, Txt } from '@/ui/components';
import { C, R, S } from '@/ui/theme';

interface Option {
  label: string;
  sub?: string;
  disabled?: boolean;
  to: Href;
}

/** «Add a relative» menu for one person: parents, spouse and children, siblings, uncles and aunts. */
export default function AddRelative() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const { kin } = useFamily();
  const p = kin.get(id);
  if (!p) return null;

  const add = (rel: Rel, g: Gender): Href => ({ pathname: '/edit', params: { anchor: p.id, rel, g } });
  const parentOption = (g: Gender): Option => {
    const ex = kin.parentsOf(p).find((x) => x.gender === g);
    const label = g === 'm' ? 'أب' : 'أم';
    if (ex && ex.unknown) return { label, sub: T(g, 'مسجَّل كغير معروف — أضف اسمه', 'مسجَّلة كغير معروفة — أضف اسمها'), to: { pathname: '/edit', params: { id: ex.id } } };
    if (ex) return { label, sub: `${T(g, 'مسجَّل', 'مسجَّلة')}: ${ex.name}`, disabled: true, to: add('parent', g) };
    return { label, to: add('parent', g) };
  };
  const spouseG: Gender = p.gender === 'm' ? 'f' : 'm';
  const groups: [string, Option[]][] = [
    ['الوالدان', [parentOption('m'), parentOption('f')]],
    [
      'الزواج والأبناء',
      [
        { label: T(p.gender, 'زوجة', 'زوج'), to: add('spouse', spouseG) },
        { label: 'ابن', to: add('child', 'm') },
        { label: 'ابنة', to: add('child', 'f') },
      ],
    ],
    [
      'الإخوة',
      [
        { label: 'أخ', to: add('sibling', 'm') },
        { label: 'أخت', to: add('sibling', 'f') },
      ],
    ],
    [
      'الأعمام والأخوال',
      [
        { label: 'عم', sub: 'أخو الأب', to: add('uncleP', 'm') },
        { label: 'عمة', sub: 'أخت الأب', to: add('uncleP', 'f') },
        { label: 'خال', sub: 'أخو الأم', to: add('uncleM', 'm') },
        { label: 'خالة', sub: 'أخت الأم', to: add('uncleM', 'f') },
      ],
    ],
  ];

  return (
    <Page>
      <Txt style={st.title}>أضف قريبًا {p.id === kin.me.id ? 'لك' : `لـ${p.unknown ? 'هذا الشخص' : p.name}`}</Txt>
      <Muted>إذا لم يكن الوالد مسجَّلًا بعد، يضيف التطبيق بطاقة «غير معروف» لتربط الأقارب، ويمكنك إكمالها لاحقًا.</Muted>
      {groups.map(([title, opts]) => (
        <View key={title} style={st.group}>
          <Muted style={st.groupTitle}>{title}</Muted>
          <View style={st.grid}>
            {opts.map((o) => (
              <Pressable
                key={o.label}
                accessibilityRole="button"
                disabled={o.disabled}
                onPress={() => router.replace(o.to)}
                style={({ pressed }) => [st.opt, o.disabled && st.disabled, pressed && { opacity: 0.8 }]}>
                <Text style={st.optLabel}>{o.label}</Text>
                {o.sub ? (
                  <Text style={st.optSub} numberOfLines={2}>
                    {o.sub}
                  </Text>
                ) : null}
              </Pressable>
            ))}
          </View>
        </View>
      ))}
    </Page>
  );
}

const st = StyleSheet.create({
  title: { fontSize: 20, fontWeight: '700', marginBottom: 4 },
  group: { marginTop: S.lg },
  groupTitle: { fontWeight: '700', marginBottom: S.sm },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm },
  opt: { minWidth: '30%', flexGrow: 1, backgroundColor: C.card, borderRadius: R.md, borderWidth: 1, borderColor: C.border, paddingVertical: S.md, paddingHorizontal: S.sm, alignItems: 'center' },
  disabled: { opacity: 0.45 },
  optLabel: { fontSize: 17, fontWeight: '700', color: C.burgundy, writingDirection: 'rtl' },
  optSub: { fontSize: 11.5, color: C.muted, marginTop: 2, textAlign: 'center', writingDirection: 'rtl' },
});
