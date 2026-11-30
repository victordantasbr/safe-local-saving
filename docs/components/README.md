# Componentes reutilizáveis por domínio

Os componentes reutilizáveis padronizam porções recorrentes das telas sem concentrar toda a interface em componentes genéricos ou duplicar a mesma apresentação em várias páginas. Cada domínio é responsável pelos componentes que conhece e utiliza.

## Organização

Manter componentes específicos de um domínio dentro do próprio módulo:

```text
app/
  components/
    PageHeader.vue               # Cabeçalho neutro compartilhado entre módulos
    ui/                         # Primitivos visuais compartilhados pelo produto
  modules/
    financial/
      components/
        FinancialMetric.vue
        FinancialOverviewContainer.vue
      composables/              # Lógica reutilizável do módulo
      domain/                   # Regras e modelos do domínio
```

O exemplo usa `financial`; aplicar o mesmo padrão aos demais módulos. Os dois papéis de componente ficam juntos em `components/` e são distinguidos pelo nome: containers inteligentes terminam em `Container`; componentes de apresentação não usam esse sufixo. Os componentes de `app/components/ui/` continuam sendo a base visual compartilhada (por exemplo, `Button`, `Card` e `Input`). Componentes que compõem conceitos financeiros ficam no módulo financeiro, mesmo quando são usados por várias páginas desse módulo.

O Nuxt autoimporta componentes de `app/components/`, mas não se deve presumir que diretórios dentro de `app/modules/` serão descobertos automaticamente. Até que o módulo registre explicitamente seu diretório de componentes, importar os componentes de forma explícita nas páginas e nos componentes consumidores.

## Componentes do módulo financeiro

O `PageHeader` em `app/components/` é compartilhado entre módulos e padroniza nome do módulo, título e descrição. Use `eyebrow` e `variant="hero"` para cabeçalhos fora do padrão de módulo e o slot `supplement` para conteúdo contextual adicional.

Os padrões compartilhados entre as telas financeiras ficam em `app/modules/financial/components/`, com imports explícitos:

- `CycleSelector` navega entre ciclos e apresenta o intervalo e o estado de estimativa; recebe os dados por props e emite a direção da navegação.
- `FinancialComparisonCard` compara valores previstos e efetivados sem conhecer a origem dos totais.
- `FinancialResourceList` apresenta contas ou cartões, estado vazio, detalhes e ações declaradas pelo consumidor; também pode oferecer um link para gerenciar o recurso.
- `FinancialLockedPanel` padroniza o estado de cofre bloqueado, permitindo descrição, link de retorno e mensagem de erro por página.
- `DateInput` padroniza a edição de datas; `MoneyInput` interpreta os dígitos digitados como centavos e mantém duas casas decimais.
- `FinancialTabs` apresenta navegação por links; `FinancialNavigation` fornece a configuração específica das rotas financeiras.

As páginas continuam responsáveis por carregar os dados, calcular os valores e executar ações de domínio. Use os componentes acima para padronizar a apresentação e a interação, sem transferir essas regras para eles.

## Tipos de componente

### Componentes de apresentação

Componentes “burros”, focados em reaproveitar diagramação e estilo. Recebem dados por props e, quando necessário, notificam intenções do usuário por eventos. Não decidem regras do domínio nem carregam dados por conta própria.

Responsabilidades típicas:

- apresentar um resumo, linha, cartão ou seção padronizada;
- definir a hierarquia semântica e o estilo local;
- expor uma API pequena e clara de props e eventos;
- manter acessibilidade, como rótulos, foco visível e semântica HTML.

```vue
<!-- app/modules/financial/components/FinancialMetric.vue -->
<script setup lang="ts">
defineProps<{
  label: string
  value: string
}>()
</script>

<template>
  <section class="financial-metric" aria-label="Resumo financeiro">
    <h2>{{ label }}</h2>
    <p>{{ value }}</p>
  </section>
</template>
```

Um componente desse tipo pode emitir, por exemplo, `select` ou `remove` para que o consumidor execute a ação. Deve declarar os eventos emitidos e não alterar diretamente props recebidas.

### Containers (`Container`)

Componentes inteligentes que conectam a interface à lógica de domínio. O nome termina com `Container` e eles carregam um composable específico do módulo para obter estado e ações, mantendo as regras e efeitos fora do arquivo visual.

Responsabilidades típicas:

- chamar composables do próprio domínio;
- coordenar os estados de carregamento, vazio, sucesso e erro;
- ligar ações do usuário às funções expostas pelo composable;
- compor componentes de apresentação e os primitivos visuais compartilhados.

```vue
<!-- app/modules/financial/components/FinancialOverviewContainer.vue -->
<script setup lang="ts">
import { useFinancialOverview } from '../composables/useFinancialOverview'
import FinancialMetric from './FinancialMetric.vue'

const { balanceLabel, balanceValue } = useFinancialOverview()
</script>

<template>
  <FinancialMetric :label="balanceLabel" :value="balanceValue" />
</template>
```

O exemplo é ilustrativo: cada container deve importar o composable real do seu módulo. O composable começa com `use` e concentra a lógica reutilizável com estado; regras puras de negócio devem continuar em `domain/` quando não dependerem da Composition API.

## Fluxo e limites

Preferir este fluxo:

```text
página → *Container → composable → domínio/store/repositório
             ↘ componentes de apresentação → markup e eventos
```

- A página organiza a rota e as grandes áreas da tela.
- O componente com sufixo `Container` faz a integração de interface com o caso de uso do domínio.
- O composable gerencia lógica e estado que fazem parte desse caso de uso.
- O componente sem sufixo `Container` apresenta os dados e emite eventos declarados; não acessa store, API, repositório ou composable de domínio.
- As regras de negócio permanecem independentes de markup e estilos.
- Componentes compartilhados entre domínios só devem sair do módulo quando forem realmente neutros em relação ao domínio. Primitivos de interface pertencem a `app/components/ui/`; não mover para lá componentes que carreguem conceitos ou regras de negócio.

Não é necessário criar os dois papéis para toda seção. Extrair um componente quando houver repetição real ou uma unidade visual/funcional com responsabilidade clara; evitar abstrações genéricas para uma única ocorrência sem benefício evidente.

## Boas práticas

- Manter componentes pequenos, com uma responsabilidade e nomes PascalCase que descrevam o conceito, como `FinancialMetric.vue`.
- Declarar e tipar props e eventos. Preferir fluxo unidirecional: dados entram por props e intenções saem por eventos.
- Manter estados e efeitos colaterais em composables ou stores apropriados; evitar estado mutável global criado no escopo do módulo, especialmente em aplicações com SSR.
- Não duplicar regras de domínio em componentes. Extrair lógica reutilizada para composables e regras puras para funções testáveis em `domain/`.
- Usar HTML semântico, associar rótulos a campos, preservar navegação por teclado e foco visível, e não comunicar estados apenas por cor.
- Seguir os tokens e os componentes do [design system](../design-system/README.md), em vez de introduzir estilos ou valores visuais isolados.
- Cobrir componentes de apresentação com testes de renderização, props e eventos relevantes. Testar lógica de composables separadamente e manter testes de integração para o comportamento dos containers quando houver coordenação importante.

## Referências

- [Vue — Composables](https://vuejs.org/guide/reusability/composables.html): extração e reutilização de lógica stateful, convenção `use` e composição de composables.
- [Vue — Props](https://vuejs.org/guide/components/props.html): declarar props explicitamente e manter o fluxo de dados do pai para o filho.
- [Vue — Eventos de componentes](https://vuejs.org/guide/components/events.html): declarar eventos e comunicar mudanças ao componente consumidor.
- [Vue — Gerenciamento de estado](https://vuejs.org/guide/scaling-up/state-management.html): centralizar estado compartilhado e considerar isolamento entre requisições SSR.
- [Vue — Style Guide](https://vuejs.org/style-guide/): consistência e recomendações de estilo para aplicações Vue.

Referências consultadas em 29/11/2026.
