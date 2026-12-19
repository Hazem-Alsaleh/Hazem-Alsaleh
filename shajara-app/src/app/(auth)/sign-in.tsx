import * as AppleAuthentication from 'expo-apple-authentication';
import { useEffect, useState } from 'react';
import { Platform, StyleSheet, View } from 'react-native';

import { en } from '@/domain/format';
import { errorText } from '@/lib/rows';
import { supabase } from '@/lib/supabase';
import { Button, Choice, Field, Gap, H2, Muted, Notice, Page } from '@/ui/components';
import { S } from '@/ui/theme';

type Way = 'phone' | 'email';

/** Turns what the user typed into an international number (+963…), or '' when it is not one. */
function cleanPhone(v: string): string {
  let s = en(v).replace(/[^\d+]/g, '');
  if (s.startsWith('00')) s = '+' + s.slice(2);
  return /^\+\d{8,15}$/.test(s) ? s : '';
}

export default function SignIn() {
  const [way, setWay] = useState<Way>('phone');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [sentTo, setSentTo] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [apple, setApple] = useState(false);

  useEffect(() => {
    if (Platform.OS === 'ios') AppleAuthentication.isAvailableAsync().then(setApple).catch(() => {});
  }, []);

  const send = async () => {
    setError('');
    const target = way === 'phone' ? cleanPhone(phone) : email.trim().toLowerCase();
    if (way === 'phone' && !target) return setError('اكتب الرقم كاملًا مع رمز الدولة، مثل ‎+963 9xx xxx xxx');
    if (way === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(target)) return setError('اكتب بريدًا إلكترونيًا صحيحًا.');
    setBusy(true);
    const { error: e } = way === 'phone' ? await supabase.auth.signInWithOtp({ phone: target }) : await supabase.auth.signInWithOtp({ email: target });
    setBusy(false);
    if (e) return setError(errorText(e));
    setCode('');
    setSentTo(target);
  };

  const verify = async () => {
    if (!sentTo) return;
    const token = en(code).replace(/\D/g, '');
    if (token.length < 6) return setError('اكتب الرمز المكوّن من ٦ أرقام.');
    setError('');
    setBusy(true);
    const { error: e } =
      way === 'phone' ? await supabase.auth.verifyOtp({ phone: sentTo, token, type: 'sms' }) : await supabase.auth.verifyOtp({ email: sentTo, token, type: 'email' });
    setBusy(false);
    if (e) setError(errorText(e));
    // On success the app moves on by itself (the session changes).
  };

  const signInWithApple = async () => {
    setError('');
    try {
      const cred = await AppleAuthentication.signInAsync({
        requestedScopes: [AppleAuthentication.AppleAuthenticationScope.FULL_NAME, AppleAuthentication.AppleAuthenticationScope.EMAIL],
      });
      if (!cred.identityToken) return setError('تعذّر تسجيل الدخول عبر Apple.');
      const { error: e } = await supabase.auth.signInWithIdToken({ provider: 'apple', token: cred.identityToken });
      if (e) setError(errorText(e));
    } catch (e) {
      if ((e as { code?: string }).code !== 'ERR_REQUEST_CANCELED') setError('تعذّر تسجيل الدخول عبر Apple.');
    }
  };

  if (sentTo) {
    return (
      <Page>
        <H2>أدخل الرمز</H2>
        <Muted>
          أرسلنا رمزًا من ٦ أرقام إلى {'\u2066'}
          {sentTo}
          {'\u2069'}.
        </Muted>
        <Gap />
        <Field label="الرمز" value={code} onChangeText={setCode} keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code" maxLength={8} ltr autoFocus />
        {error ? <Notice tone="burgundy">{error}</Notice> : null}
        <Gap />
        <Button title="تأكيد" onPress={verify} busy={busy} />
        <Gap h={S.sm} />
        <Button title="تغيير الرقم أو البريد" variant="ghost" onPress={() => setSentTo(null)} />
        <Button title="أرسل الرمز مجددًا" variant="ghost" onPress={send} disabled={busy} />
      </Page>
    );
  }

  return (
    <Page>
      <Muted>سجّل الدخول أو أنشئ حسابًا جديدًا. سنرسل لك رمزًا للتأكيد، بلا كلمة مرور.</Muted>
      <Gap />
      <Choice<Way>
        value={way}
        onChange={(v) => {
          setWay(v);
          setError('');
        }}
        options={[
          { value: 'phone', label: 'رقم الهاتف' },
          { value: 'email', label: 'البريد الإلكتروني' },
        ]}
      />
      <Gap />
      {way === 'phone' ? (
        <Field
          label="رقم الهاتف"
          value={phone}
          onChangeText={setPhone}
          keyboardType="phone-pad"
          textContentType="telephoneNumber"
          autoComplete="tel"
          placeholder="+963 9xx xxx xxx"
          hint="مع رمز الدولة، مثل ‎+963‎ لسوريا أو ‎+47‎ للنرويج."
          ltr
        />
      ) : (
        <Field
          label="البريد الإلكتروني"
          value={email}
          onChangeText={setEmail}
          keyboardType="email-address"
          textContentType="emailAddress"
          autoComplete="email"
          autoCapitalize="none"
          autoCorrect={false}
          placeholder="name@example.com"
          ltr
        />
      )}
      {error ? <Notice tone="burgundy">{error}</Notice> : null}
      <Gap />
      <Button title="أرسل الرمز" onPress={send} busy={busy} />
      {apple ? (
        <View style={st.apple}>
          <Muted style={st.or}>أو</Muted>
          <AppleAuthentication.AppleAuthenticationButton
            buttonType={AppleAuthentication.AppleAuthenticationButtonType.CONTINUE}
            buttonStyle={AppleAuthentication.AppleAuthenticationButtonStyle.BLACK}
            cornerRadius={12}
            style={st.appleBtn}
            onPress={signInWithApple}
          />
        </View>
      ) : null}
    </Page>
  );
}

const st = StyleSheet.create({
  apple: { marginTop: S.lg },
  or: { textAlign: 'center', marginBottom: S.md },
  appleBtn: { height: 50, width: '100%' },
});
