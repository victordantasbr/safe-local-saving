# Design system

## Direcionamento visual

O produto usa uma interface escura, local-first e discreta: superfícies azul-marinho organizam os dados, texto claro prioriza leitura e o verde-menta destaca ações primárias e estados positivos. Vermelho indica erro ou ação destrutiva; âmbar sinaliza estimativas e atenção; azul é reservado para informação.

O sistema deve parecer consistente entre o cofre e o módulo financeiro, sem competir com os dados. A navegação financeira permanece horizontal e rolável em telas estreitas; formulários e resumos mudam para uma coluna em dispositivos menores.

## Decisões de implementação

- **Componentes:** shadcn-vue com base Reka UI. Os componentes gerados ficam em `app/components/ui/`; telas compõem `Button`, `Card`, `Input`, `Label`, `NativeSelect`, `Textarea`, `Badge` e `Alert`.
- **Semântica:** `Card` aceita a propriedade `as` para manter elementos como `section`, `article`, `form` e `details`. `NativeSelect` mantém o controle nativo de seleção e a compatibilidade com formulários existentes.
- **Estilos:** Tailwind CSS v4 fornece as utilidades e as classes dos componentes. Os valores canônicos dos tokens ficam em `app/app.vue`; `app/assets/css/tailwind.css` somente associa esses valores à nomenclatura semântica do Tailwind/shadcn-vue.
- **Offline e privacidade:** não carregar fontes ou ícones de CDNs. A tipografia usa uma pilha local compatível com Inter e o sistema operacional; os ícones, quando necessários, usam `@lucide/vue`.
- **Node:** usar Node.js 24 LTS (Krypton), indicado em `.nvmrc` e no campo `engines` de `package.json`.

## Tokens

| Grupo | Tokens | Diretriz |
| --- | --- | --- |
| Superfícies | `--background`, `--card`, `--popover` | Fundo marinho e níveis de superfície próximos, separados por borda e contraste. |
| Texto | `--foreground`, `--muted-foreground` | Texto primário claro; conteúdo auxiliar com contraste reduzido, mas legível. |
| Ação | `--primary`, `--primary-foreground`, `--accent` | Menta para ação primária, foco e seleção; usar variantes semânticas dos componentes. |
| Estados | `--destructive`, `--success`, `--warning`, `--info` | Cores reservadas para erro/destruição, sucesso, atenção e informação. |
| Tipografia | `--app-font-sans`, `--font-size-*`, `--line-height-*` | Escala curta e responsiva; evitar tamanhos ad hoc nas telas. |
| Espaçamento | `--space-unit`, `--space-*`, `--space-page`, `--space-section`, `--space-card`, `--space-control` | Escala baseada em múltiplos de 4 px, com tokens semânticos para layout. |
| Forma | `--radius` e aliases `--radius-*` | Cantos arredondados consistentes, sem exagerar em sombras ou ornamentos. |

Ao alterar a paleta, escala tipográfica, espaçamento ou raio, atualizar os tokens em `app/app.vue`. Não introduzir valores de cor hexadecimais diretamente nos SFCs. Para compor novos formulários, priorizar `Label`, `Input`/`Textarea`, `NativeSelect` e `Button`; para superfícies, usar `Card` e seus subcomponentes.

## Uso de componentes

- Use `Button` com `variant="default"`, `"secondary"`, `"outline"`, `"ghost"`, `"link"` ou `"destructive"` em vez de estilizar botões nativos por página.
- Agrupe conteúdo relacionado com `Card`; use `CardHeader`, `CardTitle`, `CardDescription`, `CardContent` e `CardFooter` quando a hierarquia pedir cabeçalho ou rodapé.
- Associe cada campo ao `Label` correspondente. Mantenha validação e estados inválidos próximos do campo.
- Use `Badge` para estados curtos e `Alert` para mensagens que exigem atenção; a cor não deve ser a única indicação do estado.
- Preserve `aria-label`, `role`, estados `disabled` e foco visível durante refatorações.

## Ícones

Use `@lucide/vue` como biblioteca única de ícones. Os ícones são componentes locais, não dependem de fontes ou serviços externos e já fazem parte das dependências do projeto.

- Use ícones para reforçar ações, navegação e estados; não use ícone sem rótulo em ações textuais.
- Botões primários e ações de lista usam ícones de 14 a 16 px.
- Botões exclusivamente com ícone usam `size="icon"`, `aria-label` e título curto sempre que o ícone não é autoexplicativo.
- Ícones decorativos recebem `aria-hidden="true"`.
- Prefira nomes semânticos consistentes: `PencilIcon`, `Trash2Icon`, `ChevronLeftIcon`, `ChevronRightIcon`, `PlusIcon` e `RefreshCwIcon`.
- Não misture ícones Lucide com emoji ou caracteres Unicode usados como ícones.
- Mantenha `stroke-width` e tamanho consistentes com o componente onde o ícone foi inserido.

## Modais

Use os componentes `Dialog` e `AlertDialog` do shadcn-vue para qualquer camada modal. Os componentes gerados ficam em `app/components/ui/dialog/` e `app/components/ui/alert-dialog/` e usam Reka UI como base. Não implemente overlays ou tratamento manual de foco, foco preso, Escape ou scroll da página.

- Use `Dialog` para conteúdo ou formulários que precisam de uma interação estruturada.
- Use `AlertDialog` para decisões importantes, especialmente ações destrutivas ou irreversíveis.
- Um modal deve conter exatamente estas três regiões visuais:

  1. **Cabeçalho:** título à esquerda e botão de fechar à direita.
  2. **Texto:** descrição principal ou conteúdo no corpo do modal.
  3. **Ações:** um ou mais botões alinhados à direita no rodapé.

Use `DialogHeader`, `DialogTitle`, `DialogDescription`, `DialogContent` e `DialogFooter` para preservar essa estrutura. `DialogClose` sempre envolve o botão de fechar. Para formulários, mantenha os campos no corpo ou em `DialogContent`; o fluxo de validação não deve ficar no cabeçalho.

```vue
<script setup lang="ts">
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { X } from '@lucide/vue'

const open = ref(false)
</script>

<template>
  <Dialog v-model:open="open">
    <DialogTrigger as-child>
      <Button variant="outline">Abrir modal</Button>
    </DialogTrigger>

    <DialogContent :show-close-button="false">
      <DialogHeader>
        <DialogTitle>Título do modal</DialogTitle>

        <DialogClose as-child>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label="Fechar modal"
          >
            <X aria-hidden="true" />
          </Button>
        </DialogClose>
      </DialogHeader>

      <DialogDescription>
        Explique claramente o contexto da ação e o que acontecerá em seguida.
      </DialogDescription>

      <DialogFooter>
        <DialogClose as-child>
          <Button type="button" variant="outline">Cancelar</Button>
        </DialogClose>
        <Button type="button" variant="default" @click="open = false">
          Confirmar
        </Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>
</template>
```

Regras práticas:

- O título deve ser curto e específico; evite "Confirmação" sem indicar o objeto da ação.
- Use `DialogDescription` para o texto principal e mantenha o `id` e a associação gerados pelo componente.
- O botão de fechar é obrigatório em todos os modais. Use o ícone `X`, tamanho compacto e `aria-label="Fechar modal"`.
- A ação primária fica à direita e a ação de cancelar fica à esquerda dela.
- Para remoções ou outras ações irreversíveis, use `variant="destructive"` na ação primária e prefira `AlertDialog`.
- Não use links como ações nem botões vazios; toda ação precisa de rótulo claro.
- Desabilite ações durante operações assíncronas e mantenha o modal aberto quando houver erro que exija correção ou nova tentativa.
- Fechar o modal no sucesso deve ocorrer apenas depois da operação ser concluída.
- Trate o estado controlado com `v-model:open` quando a página precisar executar efeitos de abertura, fechamento ou envio.

Para adicionar os componentes oficiais ao projeto, use o CLI na versão configurada:

```bash
pnpm dlx shadcn-vue@latest add dialog
pnpm dlx shadcn-vue@latest add alert-dialog
```

Mantenha os componentes locais, revise o código gerado e preserve os tokens semânticos do design system.

## Notificações toast

Para confirmação breve de uma ação (por exemplo, cópia, download ou gravação concluída), use o Sonner do shadcn-vue em vez de inserir texto de sucesso no fluxo da página. O componente `<Toaster />` já fica montado uma vez no `app/app.vue`, com tema escuro, posição inferior direita e botão de fechar no canto superior direito.

Importe `toast` de `vue-sonner` e use o método semântico adequado:

```ts
import { toast } from 'vue-sonner'

toast.success('Alterações salvas.')
toast.error('Não foi possível salvar as alterações.')
```

Mantenha mensagens que exigem correção ou revisão junto ao conteúdo relevante: erros de validação continuam próximos do formulário e resultados da validação de CSV continuam visíveis com a prévia. Não use toast para substituir esse conteúdo persistente. O componente Toast antigo do shadcn-vue está obsoleto; use Sonner.

## Instalação e extensão

O módulo Nuxt e o CLI são configurados em `nuxt.config.ts` e `components.json`. Para adicionar um componente oficial, use o CLI shadcn-vue com o Node indicado em `.nvmrc`, revise o código gerado e mantenha os tokens semânticos. Os componentes são locais ao projeto e podem ser adaptados sem criar dependência de um serviço remoto em runtime.
