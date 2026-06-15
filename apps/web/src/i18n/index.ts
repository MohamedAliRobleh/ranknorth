// i18next setup — bilingual FR/EN (Canadian). Language persists in localStorage.

import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import fr from "./locales/fr.json";
import en from "./locales/en.json";

const stored = typeof localStorage !== "undefined" ? localStorage.getItem("lang") : null;

void i18n.use(initReactI18next).init({
  resources: {
    fr: { translation: fr },
    en: { translation: en },
  },
  lng: stored ?? "fr",
  fallbackLng: "en",
  interpolation: { escapeValue: false },
});

export function setLanguage(lang: "fr" | "en") {
  void i18n.changeLanguage(lang);
  localStorage.setItem("lang", lang);
}

export default i18n;
