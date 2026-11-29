# Testes unitários com Vitest para componentes Vue

Testes de componentes verificam comportamento de um componente isolado: conteúdo renderizado, interação, eventos, props e estados visíveis. Use-os para lógica de apresentação que não precisa de servidor ou browser real. Para fluxos completos de navegação e integração do browser, prefira Playwright.

## Estado atual do projeto

O Vitest está configurado com ambiente `node`, sem uma configuração explícita de montagem de componentes Vue. Além disso, `test.include` atualmente descobre testes apenas em `app/modules/**/*.spec.ts`. Assim, testes de componentes em `app/components/` ou `app/pages/` ainda não são executados com a configuração atual.

Antes de adicionar testes executáveis de SFC (`.vue`), configure um ambiente compatível com Nuxt/Vue e amplie a descoberta de testes. Para componentes que usam auto-imports, plugins ou contexto Nuxt, prefira integrar `@nuxt/test-utils`; para componentes Vue isolados, use Vue Test Utils com o transformador Vue e um DOM de teste. Alinhe as versões com Nuxt/Vue do projeto e atualize `vitest.config.ts` para incluir o caminho escolhido, por exemplo `app/**/*.spec.ts`.

## Exemplo com ambiente Nuxt

Depois de instalar e configurar `@nuxt/test-utils` no Vitest, um teste de componente Nuxt pode usar `mountSuspended`:

```ts
import { mountSuspended } from '@nuxt/test-utils/runtime'
import { expect, it } from 'vitest'
import PasskeyUsageTutorial from './PasskeyUsageTutorial.vue'

it('renderiza o tutorial de uso da Passkey', async () => {
  const wrapper = await mountSuspended(PasskeyUsageTutorial)

  expect(wrapper.text()).toContain('Passkey')
})
```

O exemplo só funciona depois que a configuração de Nuxt/Vitest e a descoberta de `*.spec.ts` estiverem habilitadas; não faz parte do setup atual.

## Exemplo de interação com Vue Test Utils

Para um componente Vue isolado, teste pela interface pública usando `mount`, seletores acessíveis e interações:

```ts
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import NoteEditor from './NoteEditor.vue'

it('emite o texto submetido', async () => {
  const wrapper = mount(NoteEditor)

  await wrapper.get('input').setValue('Nota de teste')
  await wrapper.get('form').trigger('submit')

  expect(wrapper.emitted('save')?.[0]).toEqual(['Nota de teste'])
})
```

Esse exemplo também exige que o transformador Vue e um ambiente DOM (por exemplo, jsdom ou happy-dom) estejam configurados.

## Boas práticas

- Teste o que o usuário vê e faz; evite verificar estrutura interna ou classes de estilo sem importância funcional.
- Prefira roles, labels e texto acessível em vez de seletores CSS frágeis.
- Use stubs ou mocks somente para dependências externas ao componente; teste o componente real.
- Para componentes que dependem de Pinia, plugins ou injeções, monte com o contexto necessário ou use os helpers de teste do Nuxt.
- Cubra estados relevantes (carregando, vazio, erro e sucesso), eventos emitidos e ações desabilitadas.
- Mantenha testes de unidade rápidos; reserve persistência real, WebAuthn e navegação para E2E.

Enquanto o suporte de componentes não estiver configurado, valide a página e os componentes pela suíte Playwright descrita em `./testes-e2e-playwright.md`.
