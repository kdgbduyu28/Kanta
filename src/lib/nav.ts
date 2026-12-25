import { router } from 'expo-router';

/** Back, or Home when this screen was opened directly and there is nothing behind it. */
export function goBack(): void {
  if (router.canGoBack()) router.back();
  else router.replace('/');
}
