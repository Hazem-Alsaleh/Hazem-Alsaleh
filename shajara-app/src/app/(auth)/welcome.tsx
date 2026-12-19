import { router } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';

import { Button, H1, Muted, Page, Txt } from '@/ui/components';
import { C, R, S } from '@/ui/theme';

const POINTS = [
  ['🌳', 'شجرة لكل شخص', 'اضغط على أي فرد لترى أجداده وأعمامه وإخوته وأبناءه.'],
  ['🤝', 'العائلة كلها تشارك', 'يدخل الأقارب برمز دعوة، ويقترحون إضافة الأشخاص وتعديل البيانات.'],
  ['✅', 'أنت تقرّر', 'مسؤول العائلة يوافق على الاقتراحات أو يرفضها، فتبقى الشجرة صحيحة.'],
];

export default function Welcome() {
  return (
    <Page padTop>
      <View style={st.hero}>
        <Text style={st.logo}>🌳</Text>
        <H1 style={st.title}>شجرة العائلة</H1>
        <Muted style={st.tag}>احفظ شجرة عائلتك مع أهلك، في مكان واحد.</Muted>
      </View>
      {POINTS.map(([icon, title, body]) => (
        <View key={title} style={st.point}>
          <Text style={st.icon}>{icon}</Text>
          <View style={st.pointBody}>
            <Txt style={st.pointTitle}>{title}</Txt>
            <Muted>{body}</Muted>
          </View>
        </View>
      ))}
      <View style={st.grow} />
      <Button title="ابدأ" onPress={() => router.push('/sign-in')} />
    </Page>
  );
}

const st = StyleSheet.create({
  hero: { alignItems: 'center', marginTop: S.xl, marginBottom: S.xl },
  logo: { fontSize: 64 },
  title: { marginTop: S.sm, textAlign: 'center' },
  tag: { textAlign: 'center', marginTop: S.xs, fontSize: 16 },
  point: { flexDirection: 'row', gap: S.md, backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.lg, marginBottom: S.md },
  icon: { fontSize: 28 },
  pointBody: { flex: 1 },
  pointTitle: { fontWeight: '700', marginBottom: 2 },
  grow: { flex: 1, minHeight: S.xl },
});
