# Páginas e fluxos

Estrutura inicial de navegação sob `/finances`.

## Navegação

- `/finances` — resumo do ciclo atual.
- `/finances/cycles` — lista e consulta de ciclos.
- `/finances/payables` — contas e obrigações a pagar.
- `/finances/income` — receitas recorrentes e avulsas.
- `/finances/expenses` — despesas recorrentes e avulsas.
- `/finances/cards` — cartões e obrigações por cartão.
- `/finances/accounts` — contas e saldos projetados.
- `/finances/operations` — recebimentos, pagamentos, transferências e sincronizações.
- `/finances/import` — importação de CSV.
- `/finances/settings` — dia de início do ciclo mensal compartilhado.

## Resumo do ciclo (`/finances`)

Deve responder rapidamente:

- Quanto está prometido entrar ou sair?
- Quais operações consolidadas já ocorreram e liquidaram essas promessas?
- Qual é o saldo realizado e qual é o saldo projetado das contas?
- Qual é o limite disponível realizado e projetado dos cartões?
- Há risco de saldo ou limite projetado insuficiente?

Elementos sugeridos:

- Seletor de ciclo.
- Seletor em formato de carrossel para ciclos passados, atual e futuros estimados.
- Rótulo de ciclo no formato `MM/AAAA`, pelo mês/ano em que termina, com seletor de ciclo e botões para avançar/recuar um ciclo.
- Promessas de entrada e saída, com valores liquidados e ainda pendentes.
- Saldo realizado e projetado por conta; limite disponível realizado e projetado por cartão.
- Aviso de projeção negativa ou insuficiente.
- Próximos recebimentos e operações planejadas.
- Alerta de saldo projetado negativo e acesso rápido para registrar uma operação.

## Contas a pagar (`/finances/payables`)

Lista de promessas de saída com descrição, valor estimado, ciclo, origem (recorrência ou avulsa), meio de pagamento e valor ainda não liquidado. Não exibe vencimentos. Filtros: ciclo, pendente/parcial/liquidada, conta e cartão.

Fluxo de pagamento:

1. Abrir uma promessa de saída.
2. Quando o evento ocorrer, informar o valor e a data efetivos (hoje por padrão, editável) e escolher dinheiro/conta ou cartão.
3. Confirmar uma operação consolidada: dinheiro reduz o saldo realizado da conta; compra reduz o limite disponível realizado do cartão.
4. Liquidar a promessa total ou parcialmente e atualizar a projeção sem contar duas vezes o valor consolidado.

O pagamento efetivo e integral da fatura é um fluxo separado: reduz o saldo realizado da conta e aumenta o limite disponível realizado do cartão. A fatura é fechada por cartão ao final do ciclo mensal compartilhado e o pagamento referencia o ciclo da fatura liquidada.

## Receitas (`/finances/income`)

Permite criar promessas de receita avulsas ou recorrentes (uma ocorrência por ciclo), com descrição, valor estimado e ciclo/data esperada. Quando a receita realmente for recebida, registrar uma operação consolidada de entrada na conta; o valor efetivo pode diferir da estimativa.

## Despesas (`/finances/expenses`)

Permite criar promessas de despesas recorrentes (uma ocorrência por ciclo) e avulsas, com descrição, valor estimado, ciclo/data e meio preferido. Promessas no cartão compõem o limite disponível projetado. Quando a cobrança realmente ocorrer, registrar a operação consolidada correspondente e conciliá-la com a promessa, sem duplicá-la. Uma regra recorrente de cobrança no cartão não consolida automaticamente as ocorrências futuras; a data efetiva e o ciclo podem ser distintos.

## Cartões (`/finances/cards`)

Lista cartões com limite disponível realizado e projetado, além de operações, promessas e faturas por ciclo. Cada fatura mensal reúne compras consolidadas avulsas e recorrentes, além das parcelas de compras parceladas devidas naquele ciclo. Promessas de novas compras aparecem somente na projeção. Uma compra consolidada reduz o limite disponível pelo valor total uma única vez; parcelas futuras não voltam a reduzi-lo. O pagamento integral da fatura reduz a conta pagadora e recompõe o limite disponível, referenciando o ciclo da fatura e mantendo a data efetiva do pagamento. Não há calendário separado nem vencimentos individuais por cartão.

## Contas (`/finances/accounts`)

Lista as contas e seus saldos realizados e projetados. Permite criar contas e transferir dinheiro entre elas. A sincronização registra um ajuste pontual entre o saldo realizado calculado e o observado; não cria promessa recorrente.

## Operações (`/finances/operations`)

Histórico cronológico somente de operações consolidadas: recebimentos, pagamentos, compras de cartão, pagamentos de fatura, transferências e ajustes. A data da operação é hoje por padrão e editável; o ciclo pode ser selecionado separadamente. Promessas e regras recorrentes são consultadas separadamente e não alteram o saldo realizado.

## Ciclos (`/finances/cycles`)

Permite navegar em ciclos mensais anteriores e avançar quantos ciclos futuros forem necessários. Ciclos futuros são estimativas calculadas a partir das promessas recorrentes e avulsas ainda não liquidadas e dos compromissos parcelados de compras já consolidadas. Cada ciclo é compartilhado pelas projeções financeiras e pelas faturas dos cartões.

## Configurações (`/finances/settings`)

Configura somente a data inicial, que define o dia mensal em que o ciclo compartilhado vira. Não oferece escolha de periodicidade nem configuração de ciclo diferente para cartões. O ciclo é identificado pelo mês/ano em que termina; por exemplo, o período iniciado em 05/10/2026 e que vira em 05/11/2026 é `11/2026`. O pagamento de uma fatura pode ocorrer em outro ciclo; nesse caso, referencia a fatura liquidada e atualiza o saldo da conta no ciclo da data efetiva do pagamento.

## Importação CSV (`/finances/import`)

Permite selecionar um arquivo, validar cabeçalhos e linhas e visualizar prévia. Cada linha que exige cartão ou ciclo declara o nome exato do cartão cadastrado e a data inicial do ciclo. A importação segue o [contrato CSV](./05-contrato-importacao-csv.md); erros devem apontar linha e coluna. Se houver um `id` já importado ou repetido no próprio arquivo, recusar o arquivo inteiro antes de alterar dados.

## Estados vazios e alertas

- Sem saldo inicial sincronizado: explicar que a projeção depende desse valor e permitir informar o saldo atual.
- Sem receitas ou despesas cadastradas: oferecer ações iniciais de cadastro.
- Projeção negativa: indicar conta, ciclo e operações que contribuem para o saldo projetado negativo.
- Ciclos futuros: deixar claro que os valores são estimativas e podem mudar.
