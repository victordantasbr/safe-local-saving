import tailwindcss from '@tailwindcss/vite'

const appBaseURL = process.env.NUXT_APP_BASE_URL || '/'

export default defineNuxtConfig({
  compatibilityDate: '2025-01-01',
  srcDir: 'app/',
  app: {
    baseURL: appBaseURL,
  },
  css: ['~/assets/css/tailwind.css'],
  devtools: { enabled: true },
  modules: [
    './app/modules/safe-storage/module',
    '@pinia/nuxt',
    '@vite-pwa/nuxt',
    'shadcn-nuxt',
  ],
  shadcn: {
    prefix: '',
    componentDir: '@/components/ui',
  },
  vite: {
    plugins: [tailwindcss()],
  },
  typescript: {
    strict: true,
    typeCheck: true,
  },
  nitro: {
    esbuild: {
      options: {
        target: 'es2020',
      },
    },
  },
  pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: 'Passkey Secure Vault',
      short_name: 'Secure Vault',
      description: 'Offline notes encrypted with a passkey.',
      theme_color: '#111827',
      background_color: '#111827',
      display: 'standalone',
      start_url: appBaseURL,
      scope: appBaseURL,
    },
    workbox: {
      navigateFallback: appBaseURL,
      globPatterns: ['**/*.{js,css,html,ico,png,svg,woff2}'],
    },
    devOptions: {
      enabled: false,
      type: 'module',
    },
  },
})
