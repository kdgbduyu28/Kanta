import { Linking, PermissionsAndroid, Platform, type Permission } from 'react-native';

/**
 * Asks once. After two refusals Android stops showing its question and answers by itself, so the
 * button would seem dead: open Kanta's page in Android settings instead, where it can be turned on.
 */
async function ask(perm: Permission): Promise<boolean> {
  const r = await PermissionsAndroid.request(perm);
  if (r === PermissionsAndroid.RESULTS.NEVER_ASK_AGAIN) await Linking.openSettings().catch(() => undefined);
  return r === PermissionsAndroid.RESULTS.GRANTED;
}

/** Asks for music-file access (READ_MEDIA_AUDIO on Android 13+, storage before that). */
export async function requestAudioPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return false;
  const perm =
    Number(Platform.Version) >= 33
      ? PermissionsAndroid.PERMISSIONS.READ_MEDIA_AUDIO
      : PermissionsAndroid.PERMISSIONS.READ_EXTERNAL_STORAGE;
  return ask(perm);
}

/** Android 13+ asks before an app may show notifications. During setup a refusal is simply accepted. */
export async function requestNotificationPermission(o: { duringSetup?: boolean } = {}): Promise<boolean> {
  if (Platform.OS !== 'android' || Number(Platform.Version) < 33) return true;
  const perm = PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS;
  if (!o.duringSetup) return ask(perm);
  return (await PermissionsAndroid.request(perm)) === PermissionsAndroid.RESULTS.GRANTED;
}
