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
