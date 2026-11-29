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
- `/finances/settings` — periodicidade e data inicial dos ciclos.

## Resumo do ciclo (`/finances`)

Deve responder rapidamente:

- Quanto está previsto entrar?
- Quanto está previsto sair e quanto já foi pago?
- Quanto há disponível ou projetado ao fim do ciclo?
- Há risco de saldo insuficiente? Qual o valor e quais obrigações contribuem para isso?

Elementos sugeridos:

- Seletor de ciclo.
- Seletor em formato de carrossel para ciclos passados, atual e futuros estimados.
- Entradas e saídas previstas, saldo projetado por conta e obrigação por cartão.
- Indicadores de recebido/pago versus pendente.
- Aviso de projeção negativa ou insuficiente.
- Próximos recebimentos e operações planejadas.
- Alerta de saldo projetado negativo e acesso rápido para registrar uma operação.

## Contas a pagar (`/finances/payables`)

Lista de obrigações com descrição, valor estimado, ciclo, origem (recorrência ou avulsa), meio de pagamento e valor ainda não liquidado. Não exibe vencimentos. Filtros: ciclo, pendente/parcial/paga, conta e cartão.

Fluxo de pagamento:

1. Abrir uma obrigação estimada.
2. Informar valor e data efetivos (hoje por padrão, editável) e escolher dinheiro/conta ou cartão.
3. Se dinheiro, criar saída na conta escolhida; se cartão, criar uma compra no cartão escolhido.
4. Atualizar o valor liquidado e o saldo projetado; permitir repetir o fluxo para pagamentos parciais.

Pagamento de fatura é um fluxo separado, sempre integral, da conta para o cartão.

## Receitas (`/finances/income`)

Permite criar receitas avulsas ou recorrentes (uma por ciclo), com descrição, valor estimado e ciclo/data esperada. Registrar recebimento cria uma operação de entrada em uma conta; o valor efetivo pode diferir do previsto.

## Despesas (`/finances/expenses`)

Permite criar despesas recorrentes (uma por ciclo) e avulsas, com descrição, valor estimado, ciclo/data e meio preferido. Despesas previstas para cartão já compõem a projeção do cartão. Registrar pagamento cria uma saída na conta ou uma compra no cartão e concilia a previsão, sem duplicá-la; a data e o ciclo podem ser distintos.

## Cartões (`/finances/cards`)

Lista cartões e compras por ciclo, detalhadas ou agregadas como “Fatura”. Permite cadastrar compras parceladas em todos os cartões, com ciclo da primeira parcela, quantidade total e parcelas já pagas quando aplicável. O pagamento integral da fatura transfere o valor da conta para o cartão. Datas de fechamento/vencimento não são configuradas.

## Contas (`/finances/accounts`)

Lista as contas e os saldos projetados. Permite criar contas e transferir dinheiro entre elas. A sincronização solicita o saldo observado e registra como operação o ajuste entre o projetado e o informado.

## Operações (`/finances/operations`)

Histórico cronológico de recebimentos, pagamentos, compras, pagamentos de fatura, transferências e ajustes. A data da operação é hoje por padrão e editável; o ciclo pode ser selecionado separadamente.

## Ciclos (`/finances/cycles`)

Permite navegar em ciclos anteriores e avançar quantos ciclos futuros forem necessários. Ciclos futuros são estimativas calculadas a partir das recorrências e parcelas conhecidas.

## Configurações (`/finances/settings`)

Configura uma data inicial e uma periodicidade (semanal, quinzenal, mensal, bimestral, trimestral, semestral ou anual). Os ciclos refletem o período financeiro em torno do recebimento e pagamento de obrigações, sem manter vencimentos de cartão.

## Importação CSV (`/finances/import`)

Permite selecionar um arquivo, validar cabeçalhos e linhas e visualizar prévia. Cada linha que exige cartão ou ciclo declara o nome exato do cartão cadastrado e a data inicial do ciclo. A importação segue o [contrato CSV](./05-contrato-importacao-csv.md); erros devem apontar linha e coluna. Se houver um `id` já importado ou repetido no próprio arquivo, recusar o arquivo inteiro antes de alterar dados.

## Estados vazios e alertas

- Sem saldo inicial sincronizado: explicar que a projeção depende desse valor e permitir informar o saldo atual.
- Sem receitas ou despesas cadastradas: oferecer ações iniciais de cadastro.
- Projeção negativa: indicar conta, ciclo e operações que contribuem para o saldo projetado negativo.
- Ciclos futuros: deixar claro que os valores são estimativas e podem mudar.
