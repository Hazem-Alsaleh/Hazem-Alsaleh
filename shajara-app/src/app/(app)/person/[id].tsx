import { router, Stack, useLocalSearchParams } from 'expo-router';
import { type ReactNode, useState } from 'react';
import { Linking, Pressable, StyleSheet, View } from 'react-native';

import { useFamily } from '@/data/store';
import { COUNTRIES, dateText, T } from '@/domain/format';
import type { Person } from '@/domain/types';
import { pickAndUploadPhoto } from '@/lib/photos';
import { Avatar, Button, Center, Gap, H1, H2, Muted, Notice, Page, Pill, Row, Txt } from '@/ui/components';
import { confirm, inform } from '@/ui/confirm';
import { C, R, S } from '@/ui/theme';

export default function PersonScreen() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const s = useFamily();
  const { kin, isAdmin, members, me, family, photoUrl } = s;
  const [busy, setBusy] = useState('');
  const p = kin.get(id);

  if (!p) {
    return (
      <Center>
        <Muted>لم يعد هذا الشخص في الشجرة.</Muted>
      </Center>
    );
  }

  const linked = members.find((m) => m.personId === p.id);
  const isMine = me?.personId === p.id;
  const label = p.unknown ? T(p.gender, 'غير معروف', 'غير معروفة') : kin.labelFor(p);
  const parents = kin.parentsOf(p);
  const spouses = kin.spousesOf(p);
  const kids = kin.kidsOf(p);
  const sibs = kin.siblingsOf(p);
  const birth = dateText(p.birthDay, p.birthMonth, p.birthYear, p.approx);
  const death = p.dead ? dateText(p.deathDay, p.deathMonth, p.deathYear, p.approx) : '';
  const residence = [p.city, p.country && p.country !== 'xx' ? COUNTRIES[p.country] : ''].filter(Boolean).join('، ');

  const sent = () => inform('أُرسل الاقتراح', 'سيظهر التغيير في الشجرة بعد موافقة مسؤول العائلة.');

  const changePhoto = async () => {
    setBusy('photo');
    const up = await pickAndUploadPhoto(family.id);
    if ('error' in up) {
      setBusy('');
      return inform('الصورة', up.error);
    }
    if ('cancelled' in up) return setBusy('');
    const r = await s.submit({ kind: 'photo', pid: p.id, photoPath: up.path });
    setBusy('');
    if (!r.ok) inform('تعذّر ذلك', r.error);
    else if (!r.value.applied) sent();
  };

  const remove = async () => {
    const extra = kids.length ? `\n${T(p.gender, 'له', 'لها')} أبناء في الشجرة، وسيبقون فيها بدون هذا الرابط.` : '';
    const yes = isAdmin
      ? await confirm(`حذف ${p.name}؟`, `سيُحذف من الشجرة مع روابطه، ولا يمكن التراجع.${extra}`, 'حذف', true)
      : await confirm(`اقتراح حذف ${p.name}؟`, `سيُرسل الاقتراح إلى مسؤول العائلة.${extra}`, 'أرسل الاقتراح', true);
    if (!yes) return;
    setBusy('del');
    const r = await s.submit({ kind: 'del', pid: p.id });
    setBusy('');
    if (!r.ok) return inform('تعذّر ذلك', r.error);
    if (r.value.applied) router.back();
    else sent();
  };

  const thisIsMe = async () => {
    if (!(await confirm('هل هذه بطاقتك؟', `سيرتبط حسابك ببطاقة ${p.name}، وتُعرض القرابة منها.`, 'نعم'))) return;
    const r = await s.setMyPerson(p.id);
    if (!r.ok) inform('تعذّر ذلك', r.error);
  };

  const go = (q: Person) => router.push({ pathname: '/person/[id]', params: { id: q.id } });
  const relRow = (q: Person) => (
    <Row
      key={q.id}
      title={q.unknown ? T(q.gender, 'غير معروف', 'غير معروفة') : kin.fullName(q)}
      sub={q.unknown ? 'اضغط لإضافة الاسم' : kin.labelFor(q)}
      left={<Avatar name={q.unknown ? '؟' : q.name} gender={q.gender} uri={photoUrl(q.photoPath)} size={36} dead={q.dead} />}
      onPress={() => go(q)}
    />
  );

  return (
    <Page>
      <Stack.Screen options={{ title: p.unknown ? '' : p.name }} />
      <View style={st.head}>
        <Pressable accessibilityRole="button" accessibilityLabel="تغيير الصورة" onPress={changePhoto} disabled={p.unknown || busy === 'photo'}>
          <Avatar name={p.unknown ? '؟' : p.name} gender={p.gender} uri={photoUrl(p.photoPath)} size={92} dead={p.dead} />
          {!p.unknown ? <Txt style={st.photoHint}>{busy === 'photo' ? 'جارٍ الرفع…' : p.photoPath ? 'تغيير الصورة' : 'أضف صورة'}</Txt> : null}
        </Pressable>
        <H1 style={st.center}>{p.unknown ? 'شخص غير معروف' : kin.fullName(p)}</H1>
        <Muted style={st.center}>{isMine ? T(p.gender, 'أنت', 'أنتِ') : label}</Muted>
        <View style={st.pills}>
          {linked ? <Pill text={isMine ? 'حسابك' : 'لديه حساب في التطبيق'} tone="olive" /> : null}
          {p.dead ? <Pill text={T(p.gender, 'رحمه الله', 'رحمها الله')} tone="muted" /> : null}
        </View>
      </View>

      {p.unknown ? (
        <Notice>
          أضاف التطبيق هذا الشخص ليربط الأقارب ببعضهم، لأن اسمه لم يُسجَّل بعد. إن كنت تعرفه فأضف اسمه.
        </Notice>
      ) : (
        <View style={st.info}>
          {p.kunya ? <Info k="الكنية" v={p.kunya} /> : null}
          <Info k="الولادة" v={[birth, p.birthPlace].filter(Boolean).join(' • ') || '—'} />
          <Info k="الوفاة" v={p.dead ? death || T(p.gender, 'متوفى', 'متوفاة') : 'على قيد الحياة'} />
          {!p.dead && residence ? <Info k="الإقامة" v={residence} /> : null}
          {!p.dead && p.phone ? <Info k="الهاتف" v={'\u2066' + p.phone + '\u2069'} onPress={() => Linking.openURL(`tel:${p.phone.replace(/[^\d+]/g, '')}`)} /> : null}
          {p.note ? <Info k="ملاحظة" v={p.note} /> : null}
        </View>
      )}

      <Gap />
      <View style={st.actions}>
        {p.unknown ? (
          <Button title="أضف اسمه" onPress={() => router.push({ pathname: '/edit', params: { id: p.id } })} style={st.flex} />
        ) : (
          <>
            <Button title="عرض شجرته" onPress={() => router.navigate({ pathname: '/tree', params: { focus: p.id } })} style={st.flex} />
            <Button title="أضف قريبًا" variant="secondary" onPress={() => router.push({ pathname: '/add-relative', params: { id: p.id } })} style={st.flex} />
          </>
        )}
      </View>
      {!p.unknown ? (
        <>
          <Gap h={S.sm} />
          <Button title={isAdmin ? 'تعديل البيانات' : 'اقترح تعديلًا'} variant="secondary" onPress={() => router.push({ pathname: '/edit', params: { id: p.id } })} />
        </>
      ) : null}
      {!isAdmin ? <Muted style={st.note}>ما تقترحه يظهر في الشجرة بعد موافقة مسؤول العائلة.</Muted> : null}

      {parents.length ? <Section title="الوالدان">{parents.map(relRow)}</Section> : null}
      {spouses.length ? <Section title={T(p.gender, spouses.length > 1 ? 'الزوجات' : 'الزوجة', 'الزوج')}>{spouses.map(relRow)}</Section> : null}
      {kids.length ? <Section title="الأبناء">{kids.map(relRow)}</Section> : null}
      {sibs.length ? <Section title="الإخوة والأخوات">{sibs.map(relRow)}</Section> : null}

      <Gap h={S.xl} />
      {!isMine && !linked && !p.unknown && !p.dead ? <Button title="هذا أنا" variant="ghost" onPress={thisIsMe} /> : null}
      {linked ? (
        <Muted style={st.note}>لا يمكن حذف هذه البطاقة لأنها مرتبطة بحساب أحد الأعضاء.</Muted>
      ) : (
        <Button title={isAdmin ? 'حذف من الشجرة' : 'اقترح الحذف'} variant="danger" onPress={remove} busy={busy === 'del'} />
      )}
    </Page>
  );
}

function Info({ k, v, onPress }: { k: string; v: string; onPress?: () => void }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={st.infoRow}>
      <Muted style={st.infoKey}>{k}</Muted>
      <Txt style={[st.infoVal, onPress && { color: C.burgundy }]}>{v}</Txt>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={st.section}>
      <H2>{title}</H2>
      <View style={st.list}>{children}</View>
    </View>
  );
}

const st = StyleSheet.create({
  head: { alignItems: 'center', gap: 4, marginBottom: S.lg },
  photoHint: { fontSize: 12, color: C.burgundy, textAlign: 'center', marginTop: 4 },
  center: { textAlign: 'center' },
  pills: { flexDirection: 'row', gap: S.sm, marginTop: 4 },
  info: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, paddingHorizontal: S.lg },
  infoRow: { flexDirection: 'row', gap: S.md, paddingVertical: S.md, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  infoKey: { width: 72 },
  infoVal: { flex: 1 },
  actions: { flexDirection: 'row', gap: S.sm },
  flex: { flex: 1 },
  note: { textAlign: 'center', fontSize: 12, marginTop: S.sm },
  section: { marginTop: S.xl, gap: S.sm },
  list: { borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.border },
});
