import { router, Stack, useLocalSearchParams } from 'expo-router';
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useFamily } from '@/data/store';
import { checkFields, cleanFields, relWord } from '@/domain/changes';
import { COUNTRIES, MONTHS, parseIntSafe, T } from '@/domain/format';
import { type Change, EMPTY_FIELDS, type Fields, fieldsOf, type Gender, type Rel } from '@/domain/types';
import { Button, Choice, Field, Gap, H2, Muted, Notice, Page, Toggle, Txt } from '@/ui/components';
import { confirm, inform } from '@/ui/confirm';
import { C, R, S } from '@/ui/theme';

const RELS: Rel[] = ['parent', 'spouse', 'child', 'sibling', 'uncleP', 'uncleM'];
const NONE = '-';

/** Adds a relative (anchor + rel) or edits a person (id). Members send their change as a proposal. */
export default function EditScreen() {
  const params = useLocalSearchParams<{ id?: string; anchor?: string; rel?: string; g?: string }>();
  const s = useFamily();
  const { kin, isAdmin } = s;
  const person = params.id ? kin.get(params.id) : undefined;
  const anchor = params.anchor ? kin.get(params.anchor) : undefined;
  const rel = RELS.includes(params.rel as Rel) ? (params.rel as Rel) : null;
  const adding = !person && !!anchor && !!rel;

  const [f, setF] = useState<Fields>(() => {
    if (person) return { ...fieldsOf(person), name: person.unknown ? '' : person.name };
    const g: Gender = params.g === 'f' ? 'f' : 'm';
    // A father, child (of a man), brother or paternal uncle usually carries the anchor's family name.
    const inherits = anchor && (rel === 'sibling' || rel === 'uncleP' || (rel === 'parent' && g === 'm') || (rel === 'child' && anchor.gender === 'm'));
    return { ...EMPTY_FIELDS, gender: g, familyName: inherits && anchor ? kin.familyNameOf(anchor) : '' };
  });
  const spouses = anchor && rel === 'child' ? kin.spousesOf(anchor) : [];
  const [other, setOther] = useState<string>(spouses[0]?.id ?? NONE);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  if (!person && !adding) {
    return (
      <Page>
        <Muted>لم يعد هذا الشخص في الشجرة.</Muted>
      </Page>
    );
  }

  const set = <K extends keyof Fields>(k: K, v: Fields[K]) => setF((o) => ({ ...o, [k]: v }));
  const num = (k: 'birthDay' | 'birthMonth' | 'birthYear' | 'deathDay' | 'deathMonth' | 'deathYear') => ({
    value: f[k] == null ? '' : String(f[k]),
    onChangeText: (v: string) => set(k, parseIntSafe(v)),
    keyboardType: 'number-pad' as const,
  });

  const fixedGender = rel === 'parent' || rel === 'spouse';
  const title = person
    ? person.unknown
      ? 'إضافة الاسم'
      : `تعديل ${person.name}`
    : `إضافة ${relWord(rel as Rel, f.gender)} لـ${anchor?.unknown ? 'شخص غير معروف' : anchor?.name}`;

  const save = async () => {
    setError('');
    const clean = cleanFields(f);
    const ctx = person ? { id: person.id } : { anchor: anchor?.id, rel: rel ?? undefined, otherParent: other === NONE ? undefined : other };
    if (person && !person.unknown && JSON.stringify(cleanFields(fieldsOf(person))) === JSON.stringify(clean)) return setError('لم تغيّر شيئًا بعد.');
    const check = checkFields(kin.people, clean, ctx);
    if (check.error) return setError(check.error);
    if (check.warning && !(await confirm('تنبيه', check.warning, 'حفظ على أي حال'))) return;
    const change: Change = person
      ? { kind: 'edit', pid: person.id, fields: clean }
      : { kind: 'add', anchor: (anchor as { id: string }).id, rel: rel as Rel, otherParent: other === NONE ? undefined : other, fields: clean };
    setBusy(true);
    const r = await s.submit(change);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    if (!r.value.applied) inform('أُرسل الاقتراح', 'سيظهر في الشجرة بعد موافقة مسؤول العائلة.');
    router.back();
  };

  return (
    <Page>
      <Stack.Screen options={{ title }} />
      {!isAdmin ? <Notice style={st.mb}>سيُرسل ما تكتبه إلى مسؤول العائلة، ويظهر في الشجرة بعد موافقته.</Notice> : null}

      <Field label="الاسم الأول" value={f.name} onChangeText={(v) => set('name', v)} maxLength={60} autoFocus={adding} />
      {!fixedGender ? (
        <>
          <Choice<Gender>
            value={f.gender}
            onChange={(v) => set('gender', v)}
            options={[
              { value: 'm', label: adding ? relWord(rel as Rel, 'm') : 'ذكر' },
              { value: 'f', label: adding ? relWord(rel as Rel, 'f') : 'أنثى' },
            ]}
          />
          <Gap />
        </>
      ) : null}

      {spouses.length ? (
        <View style={st.mb}>
          <Txt style={st.label}>{T(anchor?.gender ?? 'm', 'الأم', 'الأب')}</Txt>
          <Choice<string>
            value={other}
            onChange={setOther}
            options={[...spouses.map((x) => ({ value: x.id, label: x.unknown ? 'غير معروف' : x.name })), { value: NONE, label: 'غير ذلك' }]}
          />
        </View>
      ) : null}

      <Field label="اسم العائلة" value={f.familyName} onChangeText={(v) => set('familyName', v)} maxLength={60} />
      <Field label="الكنية (اختياري)" value={f.kunya} onChangeText={(v) => set('kunya', v)} maxLength={60} placeholder={T(f.gender, 'أبو محمد', 'أم محمد')} />

      <H2 style={st.section}>الولادة</H2>
      <View style={st.date}>
        <View style={st.small}>
          <Field label="اليوم" {...num('birthDay')} maxLength={2} />
        </View>
        <View style={st.small}>
          <Field label="الشهر" {...num('birthMonth')} maxLength={2} hint={f.birthMonth && f.birthMonth <= 12 ? MONTHS[f.birthMonth - 1] : undefined} />
        </View>
        <View style={st.year}>
          <Field label="السنة" {...num('birthYear')} maxLength={4} />
        </View>
      </View>
      <Toggle label="التاريخ تقريبي" value={f.approx} onChange={(v) => set('approx', v)} />
      <Field label="مكان الولادة" value={f.birthPlace} onChangeText={(v) => set('birthPlace', v)} maxLength={80} />

      <Toggle label={T(f.gender, 'متوفى', 'متوفاة')} value={f.dead} onChange={(v) => set('dead', v)} />
      {f.dead ? (
        <View style={st.date}>
          <View style={st.small}>
            <Field label="يوم الوفاة" {...num('deathDay')} maxLength={2} />
          </View>
          <View style={st.small}>
            <Field label="الشهر" {...num('deathMonth')} maxLength={2} hint={f.deathMonth && f.deathMonth <= 12 ? MONTHS[f.deathMonth - 1] : undefined} />
          </View>
          <View style={st.year}>
            <Field label="السنة" {...num('deathYear')} maxLength={4} />
          </View>
        </View>
      ) : (
        <>
          <H2 style={st.section}>الإقامة والتواصل</H2>
          <Field label="المدينة" value={f.city} onChangeText={(v) => set('city', v)} maxLength={80} />
          <Txt style={st.label}>البلد</Txt>
          <View style={st.countries}>
            {Object.entries(COUNTRIES).map(([code, label]) => {
              const on = f.country === code;
              return (
                <Pressable key={code} onPress={() => set('country', on ? '' : code)} style={[st.country, on && st.countryOn]}>
                  <Text style={[st.countryText, on && st.countryTextOn]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          <Field label="الهاتف (اختياري)" value={f.phone} onChangeText={(v) => set('phone', v)} keyboardType="phone-pad" maxLength={30} ltr placeholder="+963…" />
        </>
      )}

      <Field label="ملاحظة (اختياري)" value={f.note} onChangeText={(v) => set('note', v)} maxLength={4000} multiline />
      {error ? <Notice tone="burgundy">{error}</Notice> : null}
      <Gap />
      <Button title={isAdmin ? 'حفظ' : 'أرسل الاقتراح'} onPress={save} busy={busy} />
    </Page>
  );
}

const st = StyleSheet.create({
  mb: { marginBottom: S.md },
  label: { fontSize: 14, fontWeight: '600', color: C.muted, marginBottom: 6 },
  section: { marginTop: S.md, marginBottom: S.sm },
  date: { flexDirection: 'row', gap: S.sm },
  small: { flex: 1 },
  year: { flex: 1.6 },
  countries: { flexDirection: 'row', flexWrap: 'wrap', gap: 6, marginBottom: S.md },
  country: { borderRadius: R.pill, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, paddingHorizontal: 12, paddingVertical: 6 },
  countryOn: { backgroundColor: C.olive, borderColor: C.olive },
  countryText: { fontSize: 14, color: C.ink },
  countryTextOn: { color: C.white, fontWeight: '700' },
});
