import { View } from 'react-native';
import { ListRow } from '../../components/ListRow';
import { Screen } from '../../components/Screen';
import { ScreenHeader } from '../../components/ScreenHeader';
import { t, type Lang } from '../../i18n';
import { useLibrary } from '../../store/library';

const LANGS: { id: Lang; name: string }[] = [
  { id: 'en', name: 'English' },
  { id: 'fil', name: 'Filipino' },
];

export default function Language() {
  const { prefs, setPref } = useLibrary();
  return (
    <Screen>
      <ScreenHeader title={t('Language')} back />
      <View style={{ gap: 10 }} accessibilityRole="radiogroup" accessibilityLabel={t('Language')}>
        {LANGS.map((l) => (
          <ListRow
            key={l.id}
            title={l.name}
            selected={prefs.lang === l.id}
            onPress={() => void setPref('lang', l.id)}
          />
        ))}
      </View>
    </Screen>
  );
}
