import { router } from 'expo-router';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useApp } from '@/data/store';
import { Button, Gap, H1, Muted, Page, Txt } from '@/ui/components';
import { C, R, S } from '@/ui/theme';

export default function Start() {
  const { signOut, session } = useApp();
  const who = session?.user.phone ? '+' + session.user.phone : session?.user.email;
  return (
    <Page padTop>
      <H1>أهلًا بك</H1>
      <Muted>كيف تريد أن تبدأ؟</Muted>
      <Gap h={S.xl} />
      <Option icon="🌱" title="إنشاء شجرة عائلة جديدة" body="ابدأ شجرة عائلتك. ستكون مالكها، وتدعو أقاربك إليها." onPress={() => router.push('/create-family')} />
      <Option icon="🔑" title="لديّ رمز دعوة من العائلة" body="انضم إلى شجرة أنشأها أحد أقاربك، واختر بطاقتك فيها." onPress={() => router.push('/join-family')} />
      <View style={st.grow} />
      {who ? <Muted style={st.center}>مسجّل الدخول باسم {'\u2066' + who + '\u2069'}</Muted> : null}
      <Button title="تسجيل الخروج" variant="ghost" onPress={signOut} />
    </Page>
  );
}

function Option({ icon, title, body, onPress }: { icon: string; title: string; body: string; onPress: () => void }) {
  return (
    <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [st.opt, pressed && { opacity: 0.8 }]}>
      <Text style={st.icon}>{icon}</Text>
      <View style={st.body}>
        <Txt style={st.title}>{title}</Txt>
        <Muted>{body}</Muted>
      </View>
      <Text style={st.chev}>‹</Text>
    </Pressable>
  );
}

const st = StyleSheet.create({
  opt: { flexDirection: 'row', alignItems: 'center', gap: S.md, backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.lg, marginBottom: S.md },
  icon: { fontSize: 32 },
  body: { flex: 1 },
  title: { fontWeight: '700', fontSize: 17, marginBottom: 2 },
  chev: { fontSize: 26, color: C.faint },
  grow: { flex: 1, minHeight: S.xl },
  center: { textAlign: 'center' },
});
