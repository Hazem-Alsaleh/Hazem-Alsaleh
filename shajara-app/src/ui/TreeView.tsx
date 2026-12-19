import { useEffect, useState } from 'react';
import { type LayoutChangeEvent, Pressable, StyleSheet, Text, View } from 'react-native';
import { GestureDetector, usePanGesture, usePinchGesture, useSimultaneousGestures } from 'react-native-gesture-handler';
import Animated, { useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated';

import { T, yearsText } from '@/domain/format';
import type { Family as Kin } from '@/domain/kinship';
import { type Card, CARD_H, CARD_W, type TreeLayout } from '@/domain/layout';

import { Avatar } from './components';
import { C } from './theme';

const MIN_SCALE = 0.3;
const MAX_SCALE = 2.4;
const KEEP = 90; // points of the tree that always stay on screen

/**
 * A family tree you move with one finger and zoom with two.
 * Tapping a card calls onCard; the tree recentres on the focus card whenever resetKey changes.
 * The canvas is laid out left-to-right in physical points (the layout is already mirrored for Arabic).
 */
export function TreeView({
  layout,
  kin,
  photoUrl,
  onCard,
  resetKey,
}: {
  layout: TreeLayout;
  kin: Kin;
  photoUrl: (path: string) => string | undefined;
  onCard: (card: Card) => void;
  resetKey: string;
}) {
  const [size, setSize] = useState({ w: 0, h: 0 });
  const s = useSharedValue(1);
  const tx = useSharedValue(0);
  const ty = useSharedValue(0);
  const W = layout.width;
  const H = layout.height;

  // Centre on the focus card (or the top of a descendants tree).
  useEffect(() => {
    if (!size.w) return;
    const f = layout.cards.find((c) => c.focus) ?? layout.cards[0];
    if (!f) return;
    // Fit the focus person with their parents and spouses (or their placeholders) across the screen.
    const near = new Set([...(f.person?.parents ?? []), ...(f.person?.spouses ?? [])]);
    const group = f.focus ? layout.cards.filter((c) => c === f || (c.person && near.has(c.person.id)) || (c.placeholder && c.placeholder !== 'child')) : [f];
    const x0 = Math.min(...group.map((c) => c.x));
    const x1 = Math.max(...group.map((c) => c.x + CARD_W));
    const sc = Math.min(0.95, Math.max(0.55, (size.w - 24) / (x1 - x0)));
    const nx = size.w / 2 - sc * ((x0 + x1) / 2);
    const ny = (f.focus ? size.h * 0.45 : 90) - sc * (f.y + CARD_H / 2);
    const cfg = { duration: 320 };
    s.set(withTiming(sc, cfg));
    tx.set(withTiming(nx, cfg));
    ty.set(withTiming(ny, cfg));
    // Only when the tree or the view changes, not on every re-render.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [resetKey, size.w, size.h]);

  const vw = size.w;
  const vh = size.h;

  const pan = usePanGesture({
    minDistance: 6,
    onUpdate: (e) => {
      'worklet';
      tx.set(clamp(tx.get() + e.changeX, KEEP - s.get() * W, vw - KEEP));
      ty.set(clamp(ty.get() + e.changeY, KEEP - s.get() * H, vh - KEEP));
    },
  });

  const pinch = usePinchGesture({
    onUpdate: (e) => {
      'worklet';
      const cur = s.get();
      const next = clamp(cur * e.scaleChange, MIN_SCALE, MAX_SCALE);
      const k = next / cur;
      // Keep the point under the fingers where it is.
      tx.set(e.focalX - k * (e.focalX - tx.get()));
      ty.set(e.focalY - k * (e.focalY - ty.get()));
      s.set(next);
    },
  });

  const gesture = useSimultaneousGestures(pan, pinch);

  const moved = useAnimatedStyle(() => ({
    transform: [{ translateX: tx.get() }, { translateY: ty.get() }, { scale: s.get() }],
  }));

  const onLayout = (e: LayoutChangeEvent) => {
    const { width, height } = e.nativeEvent.layout;
    if (width !== size.w || height !== size.h) setSize({ w: width, h: height });
  };

  const focus = layout.cards.find((c) => c.focus)?.person;

  return (
    <GestureDetector gesture={gesture}>
      <View style={st.viewport} onLayout={onLayout} collapsable={false}>
        <Animated.View style={[st.canvas, { width: W, height: H }, moved]}>
          {layout.lines.map((l, i) => (
            <View key={i} style={[st.line, { left: l.x, top: l.y, width: Math.max(l.w, 2), height: Math.max(l.h, 2) }, l.kind === 'ph' && st.linePh]} />
          ))}
          {layout.cards.map((c) => (
            <TreeCard key={c.key} card={c} kin={kin} focusGender={focus?.gender ?? 'm'} photoUrl={photoUrl} onPress={() => onCard(c)} />
          ))}
        </Animated.View>
      </View>
    </GestureDetector>
  );
}

function clamp(v: number, lo: number, hi: number) {
  'worklet';
  if (lo > hi) return (lo + hi) / 2;
  return Math.min(hi, Math.max(lo, v));
}

const PH_TEXT = {
  father: () => 'أضف الأب',
  mother: () => 'أضف الأم',
  spouse: (g: 'm' | 'f') => T(g, 'أضف زوجة', 'أضف زوجًا'),
  child: () => 'أضف ابنًا أو ابنة',
};

function TreeCard({
  card,
  kin,
  focusGender,
  photoUrl,
  onPress,
}: {
  card: Card;
  kin: Kin;
  focusGender: 'm' | 'f';
  photoUrl: (path: string) => string | undefined;
  onPress: () => void;
}) {
  const pos = { left: card.x, top: card.y };
  if (card.placeholder) {
    return (
      <Pressable accessibilityRole="button" onPress={onPress} style={({ pressed }) => [st.card, st.ph, pos, pressed && st.pressed]}>
        <Text style={st.phPlus}>+</Text>
        <Text style={st.phText}>{PH_TEXT[card.placeholder](focusGender)}</Text>
      </Pressable>
    );
  }
  const p = card.person;
  if (!p) return null;
  const label = p.unknown ? T(p.gender, 'غير معروف', 'غير معروفة') : kin.labelFor(p);
  const years = p.unknown ? '' : yearsText(p);
  const tint = p.gender === 'f' ? C.female : C.male;
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${p.name}، ${label}`}
      onPress={onPress}
      style={({ pressed }) => [st.card, pos, card.focus && [st.focus, { borderColor: tint }], p.unknown && st.unknown, p.dead && st.dead, pressed && st.pressed]}>
      <View style={[st.band, { backgroundColor: tint }]} />
      <Avatar name={p.unknown ? '؟' : p.name} gender={p.gender} uri={photoUrl(p.photoPath)} size={40} dead={p.dead} />
      <Text style={st.name} numberOfLines={1}>
        {p.unknown ? '؟' : p.name}
      </Text>
      <Text style={st.rel} numberOfLines={1}>
        {label}
      </Text>
      {years ? (
        <Text style={st.years} numberOfLines={1}>
          {years}
        </Text>
      ) : null}
    </Pressable>
  );
}

const st = StyleSheet.create({
  // direction: 'ltr' makes left/top physical inside the canvas, even when the app runs right-to-left.
  viewport: { flex: 1, overflow: 'hidden', direction: 'ltr', backgroundColor: C.paper },
  canvas: { position: 'absolute', left: 0, top: 0, transformOrigin: 'left top' },
  line: { position: 'absolute', backgroundColor: C.line, borderRadius: 1 },
  linePh: { backgroundColor: C.border },
  card: {
    position: 'absolute',
    width: CARD_W,
    height: CARD_H,
    borderRadius: 14,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.border,
    alignItems: 'center',
    paddingTop: 10,
    paddingHorizontal: 6,
    overflow: 'hidden',
  },
  band: { position: 'absolute', top: 0, left: 0, right: 0, height: 4 },
  focus: { borderWidth: 2.5, shadowColor: '#000', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 }, elevation: 4 },
  unknown: { backgroundColor: '#F4EEE3', borderStyle: 'dashed' },
  dead: { backgroundColor: '#F3EFE8' },
  pressed: { opacity: 0.75 },
  name: { marginTop: 6, fontSize: 14, fontWeight: '700', color: C.ink, textAlign: 'center', writingDirection: 'rtl', alignSelf: 'stretch' },
  rel: { marginTop: 1, fontSize: 11.5, color: C.muted, textAlign: 'center', writingDirection: 'rtl', alignSelf: 'stretch' },
  years: { marginTop: 1, fontSize: 11, color: C.faint, textAlign: 'center', writingDirection: 'rtl', alignSelf: 'stretch' },
  ph: { borderStyle: 'dashed', borderWidth: 1.5, borderColor: C.line, backgroundColor: 'rgba(255,253,248,0.6)', justifyContent: 'center', paddingTop: 0 },
  phPlus: { fontSize: 28, color: C.burgundy, fontWeight: '300', lineHeight: 32 },
  phText: { fontSize: 12.5, color: C.muted, textAlign: 'center', writingDirection: 'rtl', marginTop: 4 },
});
