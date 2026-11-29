import { beforeAll, describe, expect, it, vi } from 'vitest'

const kit = vi.hoisted(() => ({
  addImports: vi.fn(),
  addPlugin: vi.fn(),
  addTypeTemplate: vi.fn(),
}))

vi.mock('nuxt/kit', () => ({
  addImports: kit.addImports,
  addPlugin: kit.addPlugin,
  addTypeTemplate: kit.addTypeTemplate,
  createResolver: () => ({ resolve: (path: string) => `/resolved${path}` }),
  defineNuxtModule: (definition: unknown) => definition,
}))

let moduleDefinition: {
  meta: { name: string; configKey: string }
  setup: () => void
}

beforeAll(async () => {
  ;({ default: moduleDefinition } = await import('./module'))
})

describe('safe-storage Nuxt module', () => {
  it('declares the module metadata', () => {
    expect(moduleDefinition.meta).toEqual({
      name: 'safe-storage',
      configKey: 'safeStorage',
    })
  })

  it('registers the plugin, composable import and type template', () => {
    moduleDefinition.setup()

    expect(kit.addPlugin).toHaveBeenCalledWith(
      '/resolved./runtime/plugins/safe-storage.client',
    )
    expect(kit.addImports).toHaveBeenCalledWith({
      name: 'useSafeStorage',
      from: '/resolved./runtime/composables/useSafeStorage',
    })
    expect(kit.addTypeTemplate).toHaveBeenCalledOnce()

    const template = kit.addTypeTemplate.mock.calls[0]?.[0] as {
      filename: string
      getContents: () => string
    }
    expect(template.filename).toBe('types/safe-storage.d.ts')
    expect(template.getContents()).toContain('$safeStorage: SafeStorageService')
  })
})
