import {
  Inter_400Regular,
  Inter_500Medium,
  Inter_600SemiBold,
  Inter_700Bold,
  useFonts,
} from '@expo-google-fonts/inter';
import { router, Stack, useSegments } from 'expo-router';
import type { ErrorBoundaryProps } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { StatusBar } from 'expo-status-bar';
import { useEffect } from 'react';
import { Platform, Pressable, Text, View } from 'react-native';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import * as Media from '../../modules/kanta-media';
import { Toast } from '../components/Toast';
import { TrackMenuHost } from '../components/TrackMenu';
import { t } from '../i18n';
import { heading } from '../lib/a11y';
import { installErrorReporting, reportError } from '../lib/report';
import { useLibrary } from '../store/library';
import { usePlayer } from '../store/player';
import { toast } from '../store/toast';
import { colors } from '../theme';

void SplashScreen.preventAutoHideAsync();
installErrorReporting();

// The share sheet only exists on Android; keep the package out of the web preview.
// eslint-disable-next-line @typescript-eslint/no-require-imports
const shareIntent: typeof import('expo-share-intent') | null = Platform.OS === 'android' ? require('expo-share-intent') : null;

export default function RootLayout() {
  const content = (
    <GestureHandlerRootView style={{ flex: 1, backgroundColor: colors.background }}>
      <SafeAreaProvider>
        <App />
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
  return shareIntent ? <shareIntent.ShareIntentProvider>{content}</shareIntent.ShareIntentProvider> : content;
}

function App() {
  const [fontsReady, fontsError] = useFonts({
    'Inter-Regular': Inter_400Regular,
    'Inter-Medium': Inter_500Medium,
    'Inter-SemiBold': Inter_600SemiBold,
    'Inter-Bold': Inter_700Bold,
  });
  // Without its font the app still works in the system one; waiting for it would hang on the splash.
  const fontsLoaded = fontsReady || fontsError != null;
  const ready = useLibrary((s) => s.ready);
  const failed = useLibrary((s) => s.failed);
  const setupDone = useLibrary((s) => s.prefs.setupDone);
  const lang = useLibrary((s) => s.prefs.lang);
  const segments = useSegments();

  useEffect(() => {
    void useLibrary.getState().init();
    const stop = usePlayer.getState().start();
    const history = Media.addListener('historyChanged', () => void useLibrary.getState().reload());
    // Music files can be allowed here or in Android settings; either way, scan them right after.
    const scan = usePlayer.subscribe((s, before) => {
      if (!s.audioPermission || before.audioPermission || !useLibrary.getState().ready) return;
      useLibrary.getState().syncLocal().catch(() => toast(t("Couldn't read the music files. Try again.")));
    });
    return () => {
      scan();
      stop();
      history.remove();
    };
  }, []);

  useEffect(() => {
    if (fontsLoaded && (ready || failed)) void SplashScreen.hideAsync();
  }, [fontsLoaded, ready, failed]);

  useEffect(() => {
    if (Platform.OS === 'web') document.documentElement.lang = lang;
  }, [lang]);

  // First run goes through Welcome → Setup.
  useEffect(() => {
    if (!ready) return;
    const inSetup = segments[0] === 'welcome' || segments[0] === 'setup';
    if (!setupDone && !inSetup) router.replace('/welcome');
  }, [ready, setupDone, segments]);

  if (fontsLoaded && failed) {
    return (
      <Problem
        title={t("Your library didn't open")}
        body={t('Nothing was deleted. Try again, and if it keeps happening, restart the phone.')}
        onRetry={() => void useLibrary.getState().init()}
      />
    );
  }
  if (!fontsLoaded || !ready) return <View style={{ flex: 1, backgroundColor: colors.background }} />;

  return (
    // Keyed on the language so every screen re-renders with it (Pabili pattern).
    <View key={lang} style={{ flex: 1, backgroundColor: colors.background }}>
      <StatusBar style="light" />
      {shareIntent ? <ShareHandler /> : null}
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
          animation: 'slide_from_right',
        }}
      >
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="welcome" options={{ animation: 'fade' }} />
        <Stack.Screen name="setup" />
        <Stack.Screen name="now-playing" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
        <Stack.Screen name="lyrics" options={{ presentation: 'modal', animation: 'slide_from_bottom' }} />
      </Stack>
      <TrackMenuHost />
      <Toast />
    </View>
  );
}

/** Songs shared to Kanta from Spotify / YouTube Music / Apple Music. */
function ShareHandler() {
  const { hasShareIntent, shareIntent: incoming, resetShareIntent } = shareIntent!.useShareIntentContext();
  const saveText = useLibrary((s) => s.saveText);
  useEffect(() => {
    if (!hasShareIntent) return;
    const text = [incoming.text, incoming.webUrl].filter(Boolean).join(' ');
    resetShareIntent();
    saveText(text).then(
      (tr) => toast(tr ? t('Saved to Kanta: {title}', { title: tr.title }) : t("That link isn't a Spotify, YouTube Music or Apple Music song")),
      () => toast(t("Couldn't save this song. Try again.")),
    );
  }, [hasShareIntent, incoming, resetShareIntent, saveText]);
  return null;
}

/** Shown instead of the app when a screen throws while rendering. Uses the language the
 *  app last set, since the providers above it are gone at this point. */
export function ErrorBoundary({ error, retry }: ErrorBoundaryProps) {
  useEffect(() => reportError(error), [error]);
  return (
    <Problem
      title={t('Something went wrong')}
      body={t('This screen hit an error. Try again, and if it keeps happening, restart the app.')}
      onRetry={() => void retry()}
    />
  );
}

function Problem({ title, body, onRetry }: { title: string; body: string; onRetry: () => void }) {
  return (
    <View style={{ flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.background }}>
      <Text {...heading(1)} style={{ fontSize: 20, fontWeight: '700', color: colors.text, textAlign: 'center' }}>
        {title}
      </Text>
      <Text style={{ marginTop: 8, fontSize: 15, color: colors.textMuted, textAlign: 'center', maxWidth: 360 }}>{body}</Text>
      <Pressable
        accessibilityRole="button"
        onPress={onRetry}
        style={({ pressed }) => ({ marginTop: 20, minHeight: 48, justifyContent: 'center', paddingHorizontal: 24, paddingVertical: 12, borderRadius: 999, backgroundColor: colors.primaryFill, opacity: pressed ? 0.85 : 1 })}
      >
        <Text style={{ color: colors.onPrimary, fontSize: 16, fontWeight: '600' }}>{t('Retry')}</Text>
      </Pressable>
    </View>
  );
}
