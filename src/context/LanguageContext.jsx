import { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { currentLanguage, LANGUAGES, setCurrentLanguage, translate } from "../i18n/index.js";

const LanguageContext = createContext(null);

// const { t, lang, setLang, locale } = useI18n();
export const useI18n = () => useContext(LanguageContext);

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState(currentLanguage);

  useEffect(() => {
    setCurrentLanguage(lang);
  }, [lang]);

  const setLang = useCallback((next) => {
    if (!LANGUAGES[next]) return;
    setCurrentLanguage(next); // update right away so API errors in the same tick use it
    setLangState(next);
  }, []);

  const value = useMemo(
    () => ({
      lang,
      setLang,
      locale: LANGUAGES[lang].locale,
      t: (key, vars) => translate(key, vars, lang),
    }),
    [lang, setLang]
  );

  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}
