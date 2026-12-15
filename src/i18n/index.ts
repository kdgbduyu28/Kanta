import { createI18n } from '@kdgbduyu28/rn-kit/i18n';
import { fil } from './fil';

export type { Lang } from '@kdgbduyu28/rn-kit/i18n';

/**
 * Translate by English text; untranslated strings fall back to English, `{name}`
 * placeholders are filled from `vars`, and labels with one number ("87 songs") use the
 * `{n}` entry. Like the theme, call `setLang` before rendering; the root layout keys
 * the app on the language so every screen re-renders with it.
 */
export const { t, setLang, getLang } = createI18n(fil);
