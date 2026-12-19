import { Image } from 'expo-image';
import type { ReactNode } from 'react';
import {
  ActivityIndicator,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  type TextProps,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import type { Gender } from '@/domain/types';

import { C, R, S, TAB_TOP } from './theme';

/** Text in the app's ink colour, right-to-left. */
export function Txt({ style, ...p }: TextProps) {
  return <Text {...p} style={[st.txt, style]} />;
}

export function H1({ style, ...p }: TextProps) {
  return <Txt accessibilityRole="header" {...p} style={[st.h1, style]} />;
}

export function H2({ style, ...p }: TextProps) {
  return <Txt accessibilityRole="header" {...p} style={[st.h2, style]} />;
}

export function Muted({ style, ...p }: TextProps) {
  return <Txt {...p} style={[st.muted, style]} />;
}

/** A page with the paper background. With `scroll`, the content scrolls and keeps clear of the keyboard. */
export function Page({ children, scroll = true, padTop = false, tab = false, style }: { children: ReactNode; scroll?: boolean; padTop?: boolean; tab?: boolean; style?: ViewStyle }) {
  const ins = useSafeAreaInsets();
  // On iOS the scroll view itself keeps clear of the status bar, tab bar and home indicator.
  const ios = Platform.OS === 'ios' && scroll;
  const pad = { paddingTop: (padTop && !ios ? ins.top : 0) + (padTop ? S.md : S.lg) + (tab ? TAB_TOP : 0), paddingBottom: (ios ? 0 : ins.bottom) + S.xl };
  if (!scroll) return <View style={[st.page, pad, style]}>{children}</View>;
  return (
    <ScrollView
      style={st.pageBg}
      contentContainerStyle={[st.pageInner, pad, style]}
      keyboardShouldPersistTaps="handled"
      automaticallyAdjustKeyboardInsets
      contentInsetAdjustmentBehavior="automatic">
      {children}
    </ScrollView>
  );
}

type Variant = 'primary' | 'secondary' | 'ghost' | 'danger' | 'olive';

export function Button({
  title,
  onPress,
  variant = 'primary',
  busy = false,
  disabled = false,
  small = false,
  style,
}: {
  title: string;
  onPress: () => void;
  variant?: Variant;
  busy?: boolean;
  disabled?: boolean;
  small?: boolean;
  style?: ViewStyle;
}) {
  const v = VARIANTS[variant];
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy }}
      onPress={onPress}
      disabled={disabled || busy}
      style={({ pressed }) => [st.btn, small && st.btnSmall, { backgroundColor: v.bg, borderColor: v.border }, (pressed || disabled) && { opacity: disabled ? 0.45 : 0.8 }, style]}>
      {busy ? <ActivityIndicator color={v.fg} /> : <Text style={[st.btnText, small && st.btnTextSmall, { color: v.fg }]}>{title}</Text>}
    </Pressable>
  );
}

const VARIANTS: Record<Variant, { bg: string; fg: string; border: string }> = {
  primary: { bg: C.burgundy, fg: C.white, border: C.burgundy },
  olive: { bg: C.olive, fg: C.white, border: C.olive },
  secondary: { bg: C.card, fg: C.ink, border: C.border },
  ghost: { bg: 'transparent', fg: C.burgundy, border: 'transparent' },
  danger: { bg: C.card, fg: C.danger, border: '#E3C1C1' },
};

export function Field({ label, hint, style, ltr, ...p }: TextInputProps & { label: string; hint?: string; ltr?: boolean }) {
  return (
    <View style={st.field}>
      <Txt style={st.label}>{label}</Txt>
      <TextInput
        placeholderTextColor={C.faint}
        {...p}
        style={[st.input, ltr ? st.inputLtr : st.inputRtl, p.multiline && st.inputMulti, style]}
      />
      {hint ? <Muted style={st.hint}>{hint}</Muted> : null}
    </View>
  );
}

/** A row of choices (segmented control). */
export function Choice<T extends string>({ value, options, onChange }: { value: T; options: { value: T; label: string }[]; onChange: (v: T) => void }) {
  return (
    <View style={st.choice}>
      {options.map((o) => {
        const on = o.value === value;
        return (
          <Pressable key={o.value} accessibilityRole="button" accessibilityState={{ selected: on }} onPress={() => onChange(o.value)} style={[st.choiceItem, on && st.choiceOn]}>
            <Text style={[st.choiceText, on && st.choiceTextOn]}>{o.label}</Text>
          </Pressable>
        );
      })}
    </View>
  );
}

export function Toggle({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return (
    <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: value }} onPress={() => onChange(!value)} style={st.toggle}>
      <View style={[st.box, value && st.boxOn]}>{value ? <Text style={st.tick}>✓</Text> : null}</View>
      <Txt style={st.toggleText}>{label}</Txt>
    </Pressable>
  );
}

export function Notice({ children, tone = 'gold', style }: { children: ReactNode; tone?: 'gold' | 'olive' | 'burgundy'; style?: ViewStyle }) {
  const bg = tone === 'olive' ? C.oliveSoft : tone === 'burgundy' ? C.burgundySoft : C.goldSoft;
  return (
    <View style={[st.notice, { backgroundColor: bg }, style]}>
      {typeof children === 'string' ? <Txt style={st.noticeText}>{children}</Txt> : children}
    </View>
  );
}

export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[st.card, style]}>{children}</View>;
}

/** A tappable row in a list. */
export function Row({ title, sub, left, onPress, right }: { title: string; sub?: string; left?: ReactNode; onPress?: () => void; right?: ReactNode }) {
  return (
    <Pressable onPress={onPress} disabled={!onPress} style={({ pressed }) => [st.row, pressed && { backgroundColor: '#F2EBDD' }]}>
      {left}
      <View style={st.rowBody}>
        <Txt style={st.rowTitle} numberOfLines={1}>
          {title}
        </Txt>
        {sub ? (
          <Muted style={st.rowSub} numberOfLines={2}>
            {sub}
          </Muted>
        ) : null}
      </View>
      {right ?? (onPress ? <Text style={st.chev}>‹</Text> : null)}
    </Pressable>
  );
}

export function Pill({ text, tone = 'olive' }: { text: string; tone?: 'olive' | 'gold' | 'burgundy' | 'muted' }) {
  const map = { olive: [C.oliveSoft, C.olive], gold: [C.goldSoft, C.gold], burgundy: [C.burgundySoft, C.burgundy], muted: ['#EEE7DA', C.muted] };
  const [bg, fg] = map[tone];
  return (
    <View style={[st.pill, { backgroundColor: bg }]}>
      <Text style={[st.pillText, { color: fg }]}>{text}</Text>
    </View>
  );
}

/** Oval portrait: the photo, or the first letter of the name on a soft colour. */
export function Avatar({ name, gender, uri, size = 44, dead = false }: { name: string; gender: Gender; uri?: string; size?: number; dead?: boolean }) {
  const soft = gender === 'f' ? C.femaleSoft : C.maleSoft;
  const fg = gender === 'f' ? C.female : C.male;
  const box = { width: size, height: size * 1.18, borderRadius: size, backgroundColor: soft, borderColor: dead ? C.line : fg };
  return (
    <View style={[st.avatar, box]}>
      {uri ? (
        <Image source={{ uri }} style={StyleSheet.absoluteFill} contentFit="cover" transition={150} />
      ) : (
        <Text style={[st.avatarText, { color: fg, fontSize: size * 0.42 }]}>{(name || '؟').trim().charAt(0)}</Text>
      )}
    </View>
  );
}

export function Gap({ h = S.md }: { h?: number }) {
  return <View style={{ height: h }} />;
}

export function Center({ children }: { children: ReactNode }) {
  return <View style={st.center}>{children}</View>;
}

export function Loading() {
  return (
    <Center>
      <ActivityIndicator color={C.burgundy} size="large" />
    </Center>
  );
}

export const st = StyleSheet.create({
  // No textAlign: React Native swaps left and right in RTL, so the natural alignment (right for Arabic) is used.
  txt: { color: C.ink, fontSize: 16, writingDirection: 'rtl' },
  h1: { fontSize: 26, fontWeight: '700', lineHeight: 36 },
  h2: { fontSize: 18, fontWeight: '700', lineHeight: 26 },
  muted: { color: C.muted, fontSize: 14, lineHeight: 21 },
  page: { flex: 1, backgroundColor: C.paper, paddingHorizontal: S.lg },
  pageBg: { flex: 1, backgroundColor: C.paper },
  pageInner: { paddingHorizontal: S.lg, flexGrow: 1 },
  btn: { minHeight: 50, borderRadius: R.md, borderWidth: 1, alignItems: 'center', justifyContent: 'center', paddingHorizontal: S.lg },
  btnSmall: { minHeight: 36, paddingHorizontal: S.md, borderRadius: R.sm },
  btnText: { fontSize: 16, fontWeight: '700' },
  btnTextSmall: { fontSize: 14 },
  field: { marginBottom: S.md },
  label: { fontSize: 14, fontWeight: '600', color: C.muted, marginBottom: 6 },
  input: { minHeight: 48, borderRadius: R.md, borderWidth: 1, borderColor: C.border, backgroundColor: C.card, paddingHorizontal: S.md, fontSize: 16, color: C.ink },
  inputRtl: { writingDirection: 'rtl' },
  inputLtr: { writingDirection: 'ltr' },
  inputMulti: { minHeight: 96, paddingTop: S.md, textAlignVertical: 'top' },
  hint: { fontSize: 12, marginTop: 4 },
  choice: { flexDirection: 'row', backgroundColor: '#EFE7D8', borderRadius: R.md, padding: 3, gap: 3 },
  choiceItem: { flex: 1, minHeight: 40, alignItems: 'center', justifyContent: 'center', borderRadius: R.sm, paddingHorizontal: 6 },
  choiceOn: { backgroundColor: C.card, shadowColor: '#000', shadowOpacity: 0.08, shadowRadius: 3, shadowOffset: { width: 0, height: 1 }, elevation: 1 },
  choiceText: { fontSize: 14, color: C.muted, fontWeight: '600' },
  choiceTextOn: { color: C.ink },
  toggle: { flexDirection: 'row', alignItems: 'center', gap: S.sm, paddingVertical: S.sm },
  box: { width: 24, height: 24, borderRadius: 6, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center', backgroundColor: C.card },
  boxOn: { backgroundColor: C.olive, borderColor: C.olive },
  tick: { color: C.white, fontSize: 14, fontWeight: '700' },
  toggleText: { flex: 1 },
  notice: { borderRadius: R.md, padding: S.md },
  noticeText: { fontSize: 14, lineHeight: 21 },
  card: { backgroundColor: C.card, borderRadius: R.lg, borderWidth: 1, borderColor: C.border, padding: S.lg },
  row: { flexDirection: 'row', alignItems: 'center', gap: S.md, paddingVertical: S.md, paddingHorizontal: S.md, backgroundColor: C.card, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: C.border },
  rowBody: { flex: 1 },
  rowTitle: { fontSize: 16, fontWeight: '600' },
  rowSub: { fontSize: 13, marginTop: 2 },
  chev: { fontSize: 22, color: C.faint },
  pill: { borderRadius: R.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: 'flex-start' },
  pillText: { fontSize: 12, fontWeight: '700' },
  avatar: { alignItems: 'center', justifyContent: 'center', overflow: 'hidden', borderWidth: 1.5 },
  avatarText: { fontWeight: '700' },
  center: { flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: C.paper, padding: S.xl },
});
