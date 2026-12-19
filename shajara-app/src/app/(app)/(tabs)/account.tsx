import * as Clipboard from 'expo-clipboard';
import Constants from 'expo-constants';
import { router } from 'expo-router';
import { useState } from 'react';
import { Share, StyleSheet, Text, View } from 'react-native';

import { useFamily } from '@/data/store';
import { count } from '@/domain/format';
import { Avatar, Button, Card, Field, Gap, H1, H2, Muted, Notice, Page, Pill, Row, Txt } from '@/ui/components';
import { confirm, inform } from '@/ui/confirm';
import { ROLE_LABEL } from '@/ui/describe';
import { C, R, S } from '@/ui/theme';

export default function Account() {
  const s = useFamily();
  const { kin, family, me, role, isAdmin, members, session, names, userId, photoUrl } = s;
  const myCard = me?.personId ? kin.get(me.personId) : undefined;
  const [name, setName] = useState((userId && names[userId]) || myCard?.name || '');
  const [editing, setEditing] = useState(false);
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState('');
  const who = session?.user.phone ? '+' + session.user.phone : session?.user.email || 'Apple';

  const invite = `انضم إلى شجرة «${family.name}» في تطبيق شجرة العائلة.\nرمز الدعوة: ${family.inviteCode}`;

  const saveName = async () => {
    setBusy('name');
    const r = await s.setDisplayName(name);
    setBusy('');
    if (!r.ok) inform('تعذّر الحفظ', r.error);
    else setEditing(false);
  };

  const copy = async () => {
    await Clipboard.setStringAsync(family.inviteCode);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  const newCode = async () => {
    if (!(await confirm('رمز دعوة جديد؟', 'لن يعمل الرمز القديم بعد الآن. الأعضاء الحاليون يبقون في العائلة.', 'رمز جديد'))) return;
    const r = await s.regenerateCode();
    if (!r.ok) inform('تعذّر ذلك', r.error);
  };

  const leave = async () => {
    if (!userId) return;
    if (!(await confirm('مغادرة العائلة؟', `لن ترى شجرة «${family.name}» بعد الآن. تبقى بطاقتك في الشجرة.`, 'مغادرة', true))) return;
    const r = await s.removeMember(userId);
    if (!r.ok) inform('تعذّر ذلك', r.error);
  };

  const deleteAccount = async () => {
    const warn =
      role === 'owner'
        ? `أنت مالك «${family.name}». بحذف حسابك تُحذف الشجرة كاملة مع صورها لجميع الأعضاء، ولا يمكن التراجع. لتجنّب ذلك انقل الملكية لعضو آخر أولًا من صفحة الأعضاء.`
        : 'سيُحذف حسابك نهائيًا. تبقى بطاقتك وما أضفته في شجرة العائلة.';
    if (!(await confirm('حذف الحساب نهائيًا؟', warn, 'حذف الحساب', true))) return;
    setBusy('delete');
    const r = await s.deleteAccount();
    setBusy('');
    if (!r.ok) inform('تعذّر حذف الحساب', r.error);
  };

  return (
    <Page padTop tab>
      <H1>حسابي</H1>
      <Gap h={S.sm} />
      <Card>
        <View style={st.profile}>
          <Avatar name={myCard?.name ?? name} gender={myCard?.gender ?? 'm'} uri={myCard ? photoUrl(myCard.photoPath) : undefined} size={56} />
          <View style={st.flex}>
            <Txt style={st.name}>{(userId && names[userId]) || myCard?.name || 'بدون اسم'}</Txt>
            <Muted>{'\u2066' + who + '\u2069'}</Muted>
            <Gap h={4} />
            <Pill text={ROLE_LABEL[role]} tone={role === 'member' ? 'muted' : 'olive'} />
          </View>
        </View>
        {editing ? (
          <View style={st.mt}>
            <Field label="اسمك كما يراه الأعضاء" value={name} onChangeText={setName} maxLength={60} autoFocus />
            <View style={st.rowBtns}>
              <Button title="حفظ" small onPress={saveName} busy={busy === 'name'} style={st.flex} />
              <Button title="إلغاء" small variant="secondary" onPress={() => setEditing(false)} style={st.flex} />
            </View>
          </View>
        ) : (
          <Button title="تعديل الاسم" variant="ghost" small onPress={() => setEditing(true)} style={st.start} />
        )}
      </Card>

      <Gap />
      <H2>بطاقتي في الشجرة</H2>
      {myCard ? (
        <View style={st.list}>
          <Row title={kin.fullName(myCard)} sub="اضغط لعرض بطاقتك وتعديلها" left={<Avatar name={myCard.name} gender={myCard.gender} uri={photoUrl(myCard.photoPath)} size={36} />} onPress={() => router.push({ pathname: '/person/[id]', params: { id: myCard.id } })} />
        </View>
      ) : (
        <Notice>حسابك غير مرتبط ببطاقة في الشجرة. افتح بطاقتك من «الأقارب» واضغط «هذا أنا».</Notice>
      )}

      <Gap />
      <H2>{family.name}</H2>
      <Card>
        <Muted>رمز الدعوة لأقاربك</Muted>
        <Text style={st.code} selectable>
          {family.inviteCode}
        </Text>
        <View style={st.rowBtns}>
          <Button title={copied ? 'تمّ النسخ ✓' : 'نسخ'} small variant="secondary" onPress={copy} style={st.flex} />
          <Button title="مشاركة" small onPress={() => Share.share({ message: invite })} style={st.flex} />
        </View>
        {isAdmin ? <Button title="إنشاء رمز جديد" variant="ghost" small onPress={newCode} style={st.start} /> : null}
        <Muted style={st.small}>من ينضم بهذا الرمز يختار بطاقته في الشجرة، ويصبح عضوًا يقترح الإضافات والتعديلات.</Muted>
      </Card>
      <Gap h={S.sm} />
      <View style={st.list}>
        <Row title="أعضاء العائلة" sub={count(members.length, 'عضو واحد', 'عضوان', 'أعضاء', 'عضوًا')} onPress={() => router.push('/members')} />
      </View>

      <Gap h={S.xl} />
      <Button title="تسجيل الخروج" variant="secondary" onPress={s.signOut} />
      <Gap h={S.sm} />
      {role !== 'owner' ? (
        <>
          <Button title="مغادرة العائلة" variant="danger" onPress={leave} />
          <Gap h={S.sm} />
        </>
      ) : null}
      <Button title="حذف الحساب" variant="danger" onPress={deleteAccount} busy={busy === 'delete'} />
      <Gap />
      <Muted style={st.version}>شجرة العائلة • الإصدار {Constants.expoConfig?.version ?? ''}</Muted>
    </Page>
  );
}

const st = StyleSheet.create({
  profile: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  flex: { flex: 1 },
  name: { fontSize: 18, fontWeight: '700' },
  mt: { marginTop: S.md },
  rowBtns: { flexDirection: 'row', gap: S.sm, marginTop: S.sm },
  start: { alignSelf: 'flex-start', marginTop: S.sm, paddingHorizontal: 0 },
  list: { borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.border, marginTop: S.sm },
  code: { fontSize: 30, fontWeight: '700', letterSpacing: 3, color: C.burgundy, textAlign: 'center', marginVertical: S.sm, writingDirection: 'ltr' },
  small: { fontSize: 12, marginTop: S.sm },
  version: { textAlign: 'center', fontSize: 12 },
});
