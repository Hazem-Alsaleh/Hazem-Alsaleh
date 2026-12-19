import { router } from 'expo-router';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';

import { type AppStore, useFamily } from '@/data/store';
import { agoText, ar } from '@/domain/format';
import type { Proposal } from '@/domain/types';
import { Avatar, Button, Card, Choice, Field, Gap, H1, Muted, Notice, Page, Pill, Txt } from '@/ui/components';
import { confirm, inform } from '@/ui/confirm';
import { describeChange, diffFields } from '@/ui/describe';
import { C, S } from '@/ui/theme';

type Tab = 'wait' | 'done';

export default function Proposals() {
  const store = useFamily();
  const { proposals, isAdmin, userId } = store;
  const [tab, setTab] = useState<Tab>('wait');
  const mine = isAdmin ? proposals : proposals.filter((p) => p.author === userId);
  const wait = mine.filter((p) => p.status === 'pending');
  const done = mine.filter((p) => p.status !== 'pending');
  const list = tab === 'wait' ? wait : done;

  return (
    <Page padTop tab>
      <H1>{isAdmin ? 'الاقتراحات' : 'اقتراحاتي'}</H1>
      <Muted>
        {isAdmin
          ? 'يقترح أعضاء العائلة إضافات وتعديلات. وافق عليها لتظهر في الشجرة، أو ارفضها مع ذكر السبب.'
          : 'ما تضيفه أو تعدّله يُرسل إلى مسؤول العائلة، ويظهر في الشجرة بعد موافقته.'}
      </Muted>
      <Gap />
      <Choice<Tab>
        value={tab}
        onChange={setTab}
        options={[
          { value: 'wait', label: `بانتظار الموافقة (${ar(wait.length)})` },
          { value: 'done', label: 'تمّ البتّ' },
        ]}
      />
      <Gap />
      {list.length === 0 ? (
        <Notice tone="olive">{tab === 'wait' ? 'لا توجد اقتراحات بانتظار الموافقة.' : 'لا يوجد شيء هنا بعد.'}</Notice>
      ) : (
        list.map((p) => <ProposalCard key={p.id} p={p} store={store} />)
      )}
    </Page>
  );
}

function ProposalCard({ p, store }: { p: Proposal; store: ReturnType<typeof useFamily> }) {
  const { kin, isAdmin, userId, accept, reject, withdraw, photoUrl } = store;
  const [rejecting, setRejecting] = useState(false);
  const [why, setWhy] = useState('');
  const [busy, setBusy] = useState<'' | 'accept' | 'reject' | 'withdraw'>('');
  const ch = p.change;
  const author = authorName(store, p.author);
  const target = ch.kind === 'add' ? null : kin.get(ch.pid);

  const run = async (what: 'accept' | 'reject' | 'withdraw') => {
    setBusy(what);
    const r = what === 'accept' ? await accept(p) : what === 'reject' ? await reject(p, why) : await withdraw(p);
    setBusy('');
    if (!r.ok) inform('تعذّر ذلك', r.error);
    else if (what === 'reject') setRejecting(false);
  };

  return (
    <Card style={st.card}>
      <View style={st.top}>
        <Txt style={st.who}>{p.author === userId ? 'أنت' : author}</Txt>
        <Muted style={st.ago}>{agoText(p.createdAt)}</Muted>
      </View>
      <Txt style={st.what}>{describeChange(kin, ch)}</Txt>

      {ch.kind === 'add' ? (
        <Muted>
          {[ch.fields.birthYear ? `مواليد ${ar(ch.fields.birthYear)}` : '', ch.fields.dead ? (ch.fields.gender === 'f' ? 'متوفاة' : 'متوفى') : '', ch.fields.city].filter(Boolean).join(' • ')}
        </Muted>
      ) : null}
      {ch.kind === 'edit'
        ? diffFields(p.snapshot, ch.fields).map(([label, a, b]) => (
            <View key={label} style={st.diff}>
              <Muted style={st.diffLabel}>{label}</Muted>
              <Txt style={st.old}>{a}</Txt>
              <Muted>←</Muted>
              <Txt style={st.new}>{b}</Txt>
            </View>
          ))
        : null}
      {ch.kind === 'photo' && target ? (
        <View style={st.photos}>
          <Avatar name={target.name} gender={target.gender} uri={photoUrl(target.photoPath)} size={48} />
          <Muted>←</Muted>
          <Avatar name={target.name} gender={target.gender} uri={photoUrl(ch.photoPath)} size={48} />
        </View>
      ) : null}
      {ch.kind === 'del' ? <Notice tone="burgundy">سيُحذف هذا الشخص وروابطه من الشجرة.</Notice> : null}

      {target && ch.kind !== 'del' ? (
        <Button title="عرض الشخص" variant="ghost" small onPress={() => router.push({ pathname: '/person/[id]', params: { id: target.id } })} style={st.link} />
      ) : null}

      {p.status === 'pending' ? (
        isAdmin ? (
          rejecting ? (
            <View>
              <Field label="سبب الرفض (يراه صاحب الاقتراح)" value={why} onChangeText={setWhy} maxLength={500} multiline />
              <View style={st.actions}>
                <Button title="إرسال الرفض" variant="danger" onPress={() => run('reject')} busy={busy === 'reject'} style={st.flex} />
                <Button title="إلغاء" variant="secondary" onPress={() => setRejecting(false)} style={st.flex} />
              </View>
            </View>
          ) : (
            <View style={st.actions}>
              <Button title="قبول" variant="olive" onPress={() => run('accept')} busy={busy === 'accept'} style={st.flex} />
              <Button title="رفض" variant="danger" onPress={() => setRejecting(true)} style={st.flex} />
            </View>
          )
        ) : p.author === userId ? (
          <View style={st.actions}>
            <Pill text="بانتظار الموافقة" tone="gold" />
            <View style={st.flex} />
            <Button
              title="سحب الاقتراح"
              variant="ghost"
              small
              busy={busy === 'withdraw'}
              onPress={async () => {
                if (await confirm('سحب الاقتراح؟', 'لن يصل هذا الاقتراح إلى المسؤول.', 'سحب')) run('withdraw');
              }}
            />
          </View>
        ) : null
      ) : (
        <View style={st.result}>
          <Pill text={p.status === 'accepted' ? 'تمّت الموافقة' : p.status === 'rejected' ? 'مرفوض' : 'مسحوب'} tone={p.status === 'accepted' ? 'olive' : p.status === 'rejected' ? 'burgundy' : 'muted'} />
          {p.decidedBy && p.status !== 'withdrawn' ? <Muted style={st.ago}>{`${authorName(store, p.decidedBy)} • ${agoText(p.decidedAt)}`}</Muted> : null}
          {p.reason ? <Muted style={st.reason}>السبب: {p.reason}</Muted> : null}
        </View>
      )}
    </Card>
  );
}

function authorName(store: AppStore, uid: string | null): string {
  if (!uid) return 'عضو سابق';
  const m = store.members.find((x) => x.userId === uid);
  const p = m?.personId ? store.kin?.get(m.personId) : undefined;
  return p?.name || store.names[uid] || 'عضو سابق';
}

const st = StyleSheet.create({
  card: { marginBottom: S.md, gap: 6 },
  top: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  who: { fontWeight: '700', color: C.burgundy },
  ago: { fontSize: 12 },
  what: { fontSize: 16, fontWeight: '600' },
  diff: { flexDirection: 'row', alignItems: 'center', gap: 6, flexWrap: 'wrap' },
  diffLabel: { minWidth: 70 },
  old: { textDecorationLine: 'line-through', color: C.muted },
  new: { fontWeight: '700', color: C.olive },
  photos: { flexDirection: 'row', alignItems: 'center', gap: S.md },
  link: { alignSelf: 'flex-start', paddingHorizontal: 0 },
  actions: { flexDirection: 'row', alignItems: 'center', gap: S.sm, marginTop: S.sm },
  flex: { flex: 1 },
  result: { gap: 4, marginTop: 4 },
  reason: { fontSize: 13 },
});
