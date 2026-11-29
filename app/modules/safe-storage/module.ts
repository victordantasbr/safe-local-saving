import {
  addImports,
  addPlugin,
  addTypeTemplate,
  createResolver,
  defineNuxtModule,
} from 'nuxt/kit'

const { resolve } = createResolver(import.meta.url)

export default defineNuxtModule({
  meta: {
    name: 'safe-storage',
    configKey: 'safeStorage',
  },
  setup() {
    addPlugin(resolve('./runtime/plugins/safe-storage.client'))
    addImports({
      name: 'useSafeStorage',
      from: resolve('./runtime/composables/useSafeStorage'),
    })
    addTypeTemplate({
      filename: 'types/safe-storage.d.ts',
      getContents: () => `
/// <reference path="${resolve('./runtime/types/webauthn-prf.d.ts')}" />
import type { SafeStorageService } from '${resolve('./runtime/types/safeStorage')}'

declare module '#app' {
  interface NuxtApp {
    $safeStorage: SafeStorageService
  }
}

declare module 'vue' {
  interface ComponentCustomProperties {
    $safeStorage: SafeStorageService
  }
}

export {}
`,
    })
  },
})
