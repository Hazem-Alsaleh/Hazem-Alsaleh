import { useState } from 'react';

import { useApp } from '@/data/store';
import { parseIntSafe } from '@/domain/format';
import { EMPTY_FIELDS, type Gender } from '@/domain/types';
import { Button, Choice, Field, Gap, H2, Muted, Notice, Page } from '@/ui/components';
import { S } from '@/ui/theme';

export default function CreateFamily() {
  const { createFamily } = useApp();
  const [familyName, setFamilyName] = useState('');
  const [name, setName] = useState('');
  const [gender, setGender] = useState<Gender>('m');
  const [year, setYear] = useState('');
  const [city, setCity] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const fam = familyName.trim().replace(/^(عائلة|آل)\s+/, '');
  const treeName = fam ? `عائلة ${fam}` : '';

  const save = async () => {
    setError('');
    if (!fam) return setError('اكتب اسم العائلة.');
    if (!name.trim()) return setError('اكتب اسمك الأول.');
    const y = parseIntSafe(year);
    const now = new Date().getFullYear();
    if (year.trim() && (!y || y < 1900 || y > now)) return setError('سنة الولادة غير صحيحة.');
    setBusy(true);
    const r = await createFamily(treeName, { ...EMPTY_FIELDS, name: name.trim(), gender, familyName: fam, birthYear: y, city: city.trim() });
    setBusy(false);
    if (!r.ok) setError(r.error);
  };

  return (
    <Page>
      <H2>عن العائلة</H2>
      <Field label="اسم العائلة" value={familyName} onChangeText={setFamilyName} placeholder="مثل: الصالح" maxLength={60} />
      {treeName ? <Muted style={{ marginTop: -S.sm, marginBottom: S.md }}>ستظهر الشجرة باسم «{treeName}».</Muted> : null}
      <Gap h={S.sm} />
      <H2>عنك</H2>
      <Muted>ستكون أول بطاقة في الشجرة، ومنها تضيف والديك وإخوتك وأبناءك.</Muted>
      <Gap />
      <Field label="اسمك الأول" value={name} onChangeText={setName} maxLength={60} />
      <Choice<Gender>
        value={gender}
        onChange={setGender}
        options={[
          { value: 'm', label: 'ذكر' },
          { value: 'f', label: 'أنثى' },
        ]}
      />
      <Gap />
      <Field label="سنة الولادة (اختياري)" value={year} onChangeText={setYear} keyboardType="number-pad" maxLength={4} placeholder="١٩٩٠" />
      <Field label="مدينة الإقامة (اختياري)" value={city} onChangeText={setCity} maxLength={80} />
      {error ? <Notice tone="burgundy">{error}</Notice> : null}
      <Gap />
      <Button title="إنشاء الشجرة" onPress={save} busy={busy} />
    </Page>
  );
}
