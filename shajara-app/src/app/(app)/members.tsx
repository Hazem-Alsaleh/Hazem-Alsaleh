import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { useFamily } from '@/data/store';
import { agoText } from '@/domain/format';
import type { Member } from '@/domain/types';
import { Avatar, Button, Muted, Notice, Page, Pill, Row } from '@/ui/components';
import { confirm, inform } from '@/ui/confirm';
import { ROLE_LABEL } from '@/ui/describe';
import { C, R, S } from '@/ui/theme';

export default function Members() {
  const s = useFamily();
  const { members, kin, role, userId, names, photoUrl, family } = s;
  const [open, setOpen] = useState<string | null>(null);
  const [busy, setBusy] = useState('');

  const nameOf = (m: Member) => (m.personId ? kin.get(m.personId)?.name : '') || names[m.userId] || 'عضو';
  const sorted = members.slice().sort((a, b) => rank(a) - rank(b));

  const act = async (key: string, question: [string, string, string, boolean?] | null, fn: () => Promise<{ ok: boolean; error?: string }>) => {
    if (question && !(await confirm(question[0], question[1], question[2], question[3]))) return;
    setBusy(key);
    const r = await fn();
    setBusy('');
    if (!r.ok) inform('تعذّر ذلك', r.error ?? '');
    else setOpen(null);
  };

  return (
    <Page>
      <Notice tone="olive">
        المالك يدير العائلة وأعضاءها. المسؤول يضيف ويعدّل ويوافق على الاقتراحات. العضو يقترح الإضافات والتعديلات.
      </Notice>
      <View style={st.list}>
        {sorted.map((m) => {
          const p = m.personId ? kin.get(m.personId) : undefined;
          const self = m.userId === userId;
          const canManage = !self && (role === 'owner' ? m.role !== 'owner' : role === 'admin' && m.role === 'member');
          const n = nameOf(m);
          return (
            <View key={m.userId}>
              <Row
                title={self ? `${n} (أنت)` : n}
                sub={`انضم ${agoText(m.joinedAt)}`}
                left={<Avatar name={n} gender={p?.gender ?? 'm'} uri={p ? photoUrl(p.photoPath) : undefined} size={40} />}
                right={<Pill text={ROLE_LABEL[m.role]} tone={m.role === 'owner' ? 'burgundy' : m.role === 'admin' ? 'olive' : 'muted'} />}
                onPress={canManage ? () => setOpen(open === m.userId ? null : m.userId) : undefined}
              />
              {open === m.userId ? (
                <View style={st.actions}>
                  {role === 'owner' && m.role === 'member' ? (
                    <Button title="اجعله مسؤولًا" small variant="olive" busy={busy === 'admin'} onPress={() => act('admin', null, () => s.setRole(m.userId, 'admin'))} />
                  ) : null}
                  {role === 'owner' && m.role === 'admin' ? (
                    <Button title="اجعله عضوًا" small variant="secondary" busy={busy === 'member'} onPress={() => act('member', null, () => s.setRole(m.userId, 'member'))} />
                  ) : null}
                  {role === 'owner' ? (
                    <Button
                      title="نقل الملكية إليه"
                      small
                      variant="secondary"
                      busy={busy === 'owner'}
                      onPress={() => act('owner', ['نقل الملكية؟', `سيصبح ${n} مالك «${family.name}»، وتصبح أنت مسؤولًا.`, 'نقل الملكية'], () => s.transferOwnership(m.userId))}
                    />
                  ) : null}
                  <Button
                    title="إزالة من العائلة"
                    small
                    variant="danger"
                    busy={busy === 'remove'}
                    onPress={() => act('remove', [`إزالة ${n}؟`, 'لن يرى الشجرة بعد الآن. تبقى بطاقته في الشجرة.', 'إزالة', true], () => s.removeMember(m.userId))}
                  />
                </View>
              ) : null}
            </View>
          );
        })}
      </View>
      {role !== 'member' ? <Muted style={st.hint}>اضغط على عضو لتغيير دوره أو إزالته. يدخل الأعضاء الجدد برمز الدعوة من «حسابي».</Muted> : null}
    </Page>
  );
}

function rank(m: Member) {
  return m.role === 'owner' ? 0 : m.role === 'admin' ? 1 : 2;
}

const st = StyleSheet.create({
  list: { marginTop: S.lg, borderRadius: R.lg, overflow: 'hidden', borderWidth: 1, borderColor: C.border },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: S.sm, padding: S.md, backgroundColor: '#F4EEE3' },
  hint: { textAlign: 'center', fontSize: 12, marginTop: S.md },
});
