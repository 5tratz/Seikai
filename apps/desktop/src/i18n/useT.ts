import { useCallback } from "react";

import { dictionaries, translate, type TranslationKey } from "../i18n";
import { useLocaleStore } from "../stores/locale";

/**
 * Returns a `t(key, vars?)` function bound to the chosen language.
 *
 * Falls back to English for a key that a translation has not covered yet, so an
 * incomplete language never renders a raw key.
 */
export function useT() {
  const locale = useLocaleStore((state) => state.locale);

  return useCallback(
    (key: TranslationKey, variables?: Record<string, string | number>) =>
      translate(dictionaries[locale] ?? dictionaries.en!, key, variables),
    [locale],
  );
}
