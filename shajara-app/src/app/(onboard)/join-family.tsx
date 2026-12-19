import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type FamilyPreview, useApp } from '@/data/store';
import { ar, count, en } from '@/domain/format';
import { Avatar, Button, Card, Field, Gap, H2, Muted, Notice, Page, Row, Txt } from '@/ui/components';
import { confirm } from '@/ui/confirm';
import { S } from '@/ui/theme';

/** Formats what is typed as an invite code: letters and digits, with a dash after four. */
function formatCode(v: string) {
  const s = en(v).toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 8);
  return s.length > 4 ? `${s.slice(0, 4)}-${s.slice(4)}` : s;
}

export default function JoinFamily() {
  const { previewFamily, joinFamily } = useApp();
  const [code, setCode] = useState('');
  const [preview, setPreview] = useState<FamilyPreview | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const look = async () => {
    setError('');
    if (code.replace('-', '').length < 8) return setError('رمز الدعوة من ٨ أحرف وأرقام، مثل ABCD-1234.');
    setBusy(true);
    const r = await previewFamily(code);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (!r.value) return setError('لم نجد عائلة بهذا الرمز. تأكّد منه مع من أرسله إليك.');
    setPreview(r.value);
  };

  const pick = async (p: FamilyPreview['people'][number]) => {
    const yes = await confirm('هل هذه بطاقتك؟', `ستنضم إلى «${preview?.name}» باسم ${p.name}.`, 'نعم، انضم');
    if (!yes) return;
    setBusy(true);
    const r = await joinFamily(code, p.id);
    setBusy(false);
    if (!r.ok) setError(r.error);
  };

  if (preview) {
    return (
      <Page>
        <Card>
          <H2>{preview.name}</H2>
          <Muted>
            {count(preview.count, 'شخص واحد', 'شخصان', 'أشخاص', 'شخصًا')} في الشجرة{preview.owner ? ` • المالك: ${preview.owner}` : ''}
          </Muted>
        </Card>
        <Gap />
        <Txt style={st.bold}>اختر بطاقتك في الشجرة</Txt>
        <Muted>بعد الانضمام ترى الشجرة كاملة، وتقترح إضافات وتعديلات يوافق عليها المسؤول.</Muted>
        <Gap h={S.sm} />
        {error ? <Notice tone="burgundy">{error}</Notice> : null}
        <View style={st.list}>
          {preview.people.map((p) => (
            <Row
              key={p.id}
              title={[p.name, p.father, p.familyName].filter(Boolean).join(' ')}
              sub={[p.birthYear ? `مواليد ${ar(p.birthYear)}` : '', p.city].filter(Boolean).join(' • ') || undefined}
              left={<Avatar name={p.name} gender={p.gender} size={36} />}
              onPress={() => pick(p)}
            />
          ))}
        </View>
        <Gap />
        <Notice>لم تجد اسمك؟ اطلب من مسؤول العائلة أن يضيفك إلى الشجرة أولًا، ثم أدخل الرمز من جديد.</Notice>
        <Gap />
        <Button title="رمز آخر" variant="ghost" onPress={() => setPreview(null)} />
      </Page>
    );
  }

  return (
    <Page>
      <Muted>اطلب رمز الدعوة من مالك الشجرة أو أحد مسؤوليها. تجده عنده في «حسابي».</Muted>
      <Gap />
      <Field
        label="رمز الدعوة"
        value={code}
        onChangeText={(v) => setCode(formatCode(v))}
        autoCapitalize="characters"
        autoCorrect={false}
        placeholder="ABCD-1234"
        ltr
        style={st.code}
      />
      {error ? <Notice tone="burgundy">{error}</Notice> : null}
      <Gap />
      <Button title="متابعة" onPress={look} busy={busy} />
    </Page>
  );
}

const st = StyleSheet.create({
  bold: { fontWeight: '700', fontSize: 17 },
  list: { borderRadius: 14, overflow: 'hidden', borderWidth: 1, borderColor: '#D9CDB8' },
  code: { fontSize: 22, letterSpacing: 2, textAlign: 'center' },
});
