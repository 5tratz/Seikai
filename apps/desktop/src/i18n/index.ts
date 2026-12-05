import { en, type TranslationKey } from "./locales/en";

export type { TranslationKey };

/**
 * Registered dictionaries. Keys must match `en`; the `Record<TranslationKey,
 * string>` type makes a missing translation a compile error rather than a
 * runtime fallback.
 */
export const dictionaries: Record<string, Record<TranslationKey, string>> = {
  en,
};

export type Locale = keyof typeof dictionaries;

export interface LocaleOption {
  id: Locale;
  /** Shown in its own language, as language pickers normally do. */
  label: string;
  /** BCP 47 tag, for `Intl` formatting. */
  tag: string;
}

export const LOCALES: LocaleOption[] = [{ id: "en", label: "English", tag: "en-GB" }];

export const DEFAULT_LOCALE: Locale = "en";

/** Pure translation with `{name}` interpolation; unit tested. */
export function translate(
  dictionary: Record<TranslationKey, string>,
  key: TranslationKey,
  variables?: Record<string, string | number>,
): string {
  let text: string = dictionary[key] ?? en[key] ?? key;

  if (variables) {
    for (const [name, value] of Object.entries(variables)) {
      text = text.split(`{${name}}`).join(String(value));
    }
  }

  return text;
}
