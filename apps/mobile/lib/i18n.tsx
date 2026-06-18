import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { I18nManager } from "react-native";
import { I18n } from "i18n-js";
import { getLocales } from "expo-localization";
import * as SecureStore from "expo-secure-store";
import { en, ar } from "./locales";

export type Locale = "en" | "ar";

const i18n = new I18n({ en, ar });
i18n.enableFallback = true;
i18n.defaultLocale = "en";

const STORE_KEY = "sanad.locale";

type Ctx = {
  locale: Locale;
  isRTL: boolean;
  t: (key: string, opts?: Record<string, any>) => string;
  setLocale: (l: Locale) => Promise<void>;
};

const LocaleContext = createContext<Ctx | null>(null);

function deviceLocale(): Locale {
  return getLocales()[0]?.languageCode === "ar" ? "ar" : "en";
}

function applyRTL(l: Locale) {
  const rtl = l === "ar";
  if (I18nManager.isRTL !== rtl) {
    I18nManager.allowRTL(rtl);
    I18nManager.forceRTL(rtl);
    // Direction (layout) fully applies after an app reload; text updates live.
  }
}

export function LocaleProvider({ children }: { children: React.ReactNode }) {
  const [locale, setLocaleState] = useState<Locale>("en");

  useEffect(() => {
    (async () => {
      const stored = (await SecureStore.getItemAsync(STORE_KEY)) as Locale | null;
      const initial = stored || deviceLocale();
      i18n.locale = initial;
      applyRTL(initial);
      setLocaleState(initial);
    })();
  }, []);

  const setLocale = useCallback(async (l: Locale) => {
    i18n.locale = l;
    setLocaleState(l);
    await SecureStore.setItemAsync(STORE_KEY, l);
    applyRTL(l);
  }, []);

  // Recreated when locale changes so consumers re-render with new strings.
  const t = useCallback(
    (key: string, opts?: Record<string, any>) => i18n.t(key, opts),
    [locale]
  );

  return (
    <LocaleContext.Provider value={{ locale, isRTL: locale === "ar", t, setLocale }}>
      {children}
    </LocaleContext.Provider>
  );
}

export function useT() {
  const ctx = useContext(LocaleContext);
  if (!ctx) throw new Error("useT must be used within LocaleProvider");
  return ctx;
}
