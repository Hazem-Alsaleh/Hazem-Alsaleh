import { randomUUID } from 'expo-crypto';
import { ImageManipulator, SaveFormat } from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { supabase } from './supabase';

/** Lets the user pick a square photo, shrinks it and uploads it to the family's private folder. */
export async function pickAndUploadPhoto(familyId: string): Promise<{ path: string } | { cancelled: true } | { error: string }> {
  const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!perm.granted && perm.accessPrivileges !== 'limited') return { error: 'اسمح للتطبيق بالوصول إلى الصور من إعدادات الهاتف.' };
  const pick = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsEditing: true, aspect: [1, 1], quality: 1 });
  if (pick.canceled || !pick.assets?.length) return { cancelled: true };
  try {
    const ctx = ImageManipulator.manipulate(pick.assets[0].uri);
    ctx.resize({ width: 640 });
    const img = await ctx.renderAsync();
    const out = await img.saveAsync({ compress: 0.75, format: SaveFormat.JPEG });
    const body = await (await fetch(out.uri)).arrayBuffer();
    const path = `${familyId}/${randomUUID()}.jpg`;
    const { error } = await supabase.storage.from('photos').upload(path, body, { contentType: 'image/jpeg', upsert: false });
    if (error) return { error: 'تعذّر رفع الصورة. حاول مجددًا.' };
    return { path };
  } catch {
    return { error: 'تعذّر تجهيز الصورة. جرّب صورة أخرى.' };
  }
}

/** Signed links for private photos, valid for a day. */
export async function signPhotos(paths: string[]): Promise<Record<string, string>> {
  if (!paths.length) return {};
  const { data } = await supabase.storage.from('photos').createSignedUrls(paths, 60 * 60 * 24);
  const out: Record<string, string> = {};
  (data ?? []).forEach((d) => {
    if (d.path && d.signedUrl) out[d.path] = d.signedUrl;
  });
  return out;
}

/** Removes every photo in a family's folder (used before the family is deleted). */
export async function removeFamilyPhotos(familyId: string): Promise<void> {
  const { data } = await supabase.storage.from('photos').list(familyId, { limit: 1000 });
  const paths = (data ?? []).map((o) => `${familyId}/${o.name}`);
  if (paths.length) await supabase.storage.from('photos').remove(paths);
}
