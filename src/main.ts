import './assets/main.css'
import 'bootstrap'
import './assets/scss/custom.scss'

import { createApp } from 'vue'
import { createPinia } from 'pinia'

import App from './App.vue'
import router from './router'
import axios from 'axios'
import Vue3linkify from 'vue-3-linkify'
import { useLocaleStore } from '@/stores/locale'
import { getApiBase } from '@/utils/config'
import { loadSiteConfig, siteConfig } from '@/stores/site'

// @ts-ignore
import { createI18n } from 'vue-i18n'

const app = createApp(App)

// Create Pinia instance first
const pinia = createPinia()
app.use(pinia)

// Site branding (name, theme, default locale) is loaded before anything else.
loadSiteConfig().then(() => {
  // A ?locale= / ?lang= / ?language= query param (e.g. /?language=ca) forces the
  // language and is remembered like a manual switch. It's validated against the
  // available locales below and then stripped from the URL.
  const url = new URL(window.location.href)
  const LOCALE_PARAMS = ['locale', 'lang', 'language']
  const queryLocale = LOCALE_PARAMS.map((p) => url.searchParams.get(p)).find(Boolean)?.toLowerCase()
  if (LOCALE_PARAMS.some((p) => url.searchParams.has(p))) {
    LOCALE_PARAMS.forEach((p) => url.searchParams.delete(p))
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash)
  }

  // Query param, else localStorage, else the site's default locale, else 'en'
  let currentLocale =
    queryLocale || localStorage.getItem('locale') || siteConfig.defaultLocale || 'en'

  // Create i18n instance
  const i18n = createI18n({
    legacy: false,
    locale: currentLocale,
    fallbackLocale: 'en',
    availableLocales: [] // Will be populated after loading locales
  })

  // First, get the list of available locales
  const apiBase = getApiBase()

  axios
    .get(apiBase + '/api/i18n/locales?_sort=name')
    .then((localesResponse) => {
      const availableLocales = localesResponse.data.map((locale: any) => locale.code)
      const localeData = localesResponse.data // Store full locale data with names

      // Store locale data in Pinia store
      const localeStore = useLocaleStore()
      localeStore.setAvailableLocales(localeData)

      // Ignore unknown locales (bad query param or stale localStorage)
      if (!availableLocales.includes(currentLocale)) {
        const fallback = siteConfig.defaultLocale || 'en'
        currentLocale = availableLocales.includes(fallback) ? fallback : 'en'
        i18n.global.locale.value = currentLocale
      } else if (queryLocale) {
        localStorage.setItem('locale', currentLocale)
      }

      // availableLocales is used by vue-i18n and the language switcher

      // Then load translations for all available locales
      return axios
        .get(
          apiBase + '/api/translations?pagination[pageSize]=1000&locale=en&populate=localizations'
        )
        .then((response) => {
          const translations = response.data.data

          // Build translations for current locale only
          const localeTranslations: Record<string, string> = {}

          translations.forEach((translation: any) => {
            const mainKey = translation.attributes.key

            if (currentLocale === 'en') {
              // For English, use the main entry
              localeTranslations[mainKey] =
                translation.attributes.text || translation.attributes.textHtml
            } else {
              // For other locales, look in localizations.data
              const localization = translation.attributes.localizations?.data?.find(
                (loc: any) => loc.attributes.locale === currentLocale
              )

              const localized =
                localization &&
                (localization.attributes.text || localization.attributes.textHtml)
              // Untranslated keys show the English text rather than the bare key
              localeTranslations[mainKey] =
                localized || translation.attributes.text || translation.attributes.textHtml

            }
          })

          // Set locale messages for all available locales
          availableLocales.forEach((locale: string) => {
            if (locale === currentLocale) {
              // Set translations for current locale
              i18n.global.setLocaleMessage(locale, localeTranslations)
            } else {
              // Set empty translations for other locales (they'll be loaded when switched)
              i18n.global.setLocaleMessage(locale, {})
            }
          })

          // Configure and mount the app after i18n is ready
          app.use(router)
          app.use(i18n)
          app.use(Vue3linkify)
          app.mount('#app')
        })
    })
    .catch((error) => {
      console.error('Error loading locales or translations:', error)

      // Fallback: just mount the app with basic i18n
      app.use(router)
      app.use(i18n)
      app.use(Vue3linkify)
      app.mount('#app')
    })
})
