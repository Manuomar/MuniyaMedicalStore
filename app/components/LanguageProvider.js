"use client";
import { createContext, useContext, useEffect, useState, useCallback } from "react";
import { DICT } from "../../lib/i18n";

const LangContext = createContext({
  lang: "en",
  setLang: () => {},
  t: (key) => DICT.en[key] || key,
});

export function LanguageProvider({ children }) {
  const [lang, setLangState] = useState("en");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("muniya_lang");
      if (saved === "hi" || saved === "en") {
        setLangState(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // ignore storage errors
    }
  }, []);

  const setLang = useCallback((next) => {
    const val = next === "hi" ? "hi" : "en";
    setLangState(val);
    try {
      window.localStorage.setItem("muniya_lang", val);
      document.documentElement.lang = val;
    } catch {
      // ignore
    }
  }, []);

  const t = useCallback(
    (key) => DICT[lang]?.[key] ?? DICT.en[key] ?? key,
    [lang]
  );

  return (
    <LangContext.Provider value={{ lang, setLang, t }}>
      {children}
    </LangContext.Provider>
  );
}

export const useLang = () => useContext(LangContext);
