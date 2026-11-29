# Visão e requisitos

## Objetivo

Oferecer uma visão consolidada de promessas de operações, operações consolidadas e saldos por ciclo. A pessoa deve poder avançar por ciclos futuros estimados, identificar saldos projetados insuficientes e registrar operações consolidadas que mantêm os saldos das contas e o limite disponível dos cartões alinhados com a realidade.

O módulo será acessado por páginas sob `/finances` e utilizará o cofre existente. Os dados ficam locais no dispositivo do usuário; não haverá compartilhamento entre usuários/dispositivos no escopo inicial.

## Necessidades identificadas

- Manter várias contas, distinguindo o saldo realizado das projeções de entradas e saídas prometidas.
- Cadastrar vários cartões e acompanhar o limite disponível realizado e projetado.
- Registrar promessas de operações recorrentes com valor estimado, uma ocorrência por ciclo.
- Registrar operações consolidadas somente quando o evento financeiro tiver ocorrido.
- Registrar despesas avulsas, compras detalhadas de cartão e parcelas futuras.
- Registrar valores a receber previsíveis por ciclo e receitas avulsas.
- Configurar o dia de início do único ciclo mensal, compartilhado pelas projeções financeiras e pelas faturas dos cartões.
- Navegar por ciclos futuros sem limite fixo de horizonte, entendendo-os como estimativas.
- Marcar obrigações como pagas/recebidas, com operações em dinheiro ou cartão, permitindo pagamentos parciais e múltiplas operações.
- Registrar transferências entre contas e sincronizar os saldos observados de contas e cartões.
- Importar dados por planilha usando o contrato CSV definido.

## Requisitos funcionais

### RF-01 — Configurar o ciclo

A pessoa configura a data inicial que define o dia em que cada ciclo vira. A periodicidade é fixa: sempre mensal, com o mesmo calendário para as projeções financeiras e para as faturas dos cartões; não há configuração de ciclos distintos. Cada ciclo começa nessa data e termina no dia anterior ao início do próximo ciclo. Sua identificação legível é o mês/ano em que termina: por exemplo, o intervalo iniciado em 05/10/2026 e que vira em 05/11/2026 é o ciclo 11/2026. A pessoa seleciona o ciclo pelo mês/ano ou navega para o anterior/próximo. A operação tem data própria (hoje por padrão, editável) e pertence ao ciclo que contém essa data, salvo correção explícita.

### RF-02 — Gerenciar cartões

A pessoa pode cadastrar e manter vários cartões. O saldo acompanhado representa o limite disponível observado, distinto do limite máximo contratado, do valor da fatura e da dívida em aberto. Deve ser possível iniciar ou sincronizar esse saldo. Uma compra consolidada o reduz e o pagamento efetivo da fatura o recompõe. Promessas de despesas no cartão reduzem apenas o limite projetado, não o realizado. Cobranças recorrentes no cartão podem ter uma regra recorrente, mas cada ocorrência só se torna operação consolidada quando a cobrança realmente acontece. A fatura de cada cartão usa o mesmo ciclo mensal financeiro e inclui as compras avulsas e recorrentes consolidadas, além das parcelas de compras parceladas devidas naquele ciclo; não há calendário separado nem datas de vencimento individuais por cartão.

### RF-03 — Registrar despesas recorrentes

A pessoa pode cadastrar uma promessa de despesa recorrente com descrição, valor estimado fixo, ciclo e meio preferido de pagamento. Ela gera uma ocorrência prometida por ciclo. O valor e a data da operação consolidada podem diferir da estimativa. Uma regra de cobrança recorrente no cartão não consolida automaticamente ocorrências futuras.

### RF-04 — Registrar despesas avulsas e de cartão

A pessoa pode registrar promessas avulsas e operações consolidadas de despesas em dinheiro ou cartão. Uma operação consolidada é atribuída explicitamente ao ciclo em que deve contar, independentemente da data em que foi registrada. Uma compra consolidada no cartão reduz o limite disponível; a promessa correspondente é conciliada para não duplicar a projeção. Compras parceladas têm suas ocorrências distribuídas pelos ciclos selecionados.

### RF-05 — Registrar receitas

A pessoa pode cadastrar promessas de receitas previsíveis (uma ocorrência por ciclo) e avulsas, informando descrição, valor e ciclo/data esperada. O recebimento efetivo é uma operação consolidada separada.

### RF-06 — Gerenciar contas a pagar

A pessoa pode consultar promessas de saída e registrar operações consolidadas parciais ou múltiplas que as liquidem. Uma saída em dinheiro reduz o saldo realizado da conta; uma compra no cartão reduz o limite disponível realizado. O pagamento efetivo e integral da fatura reduz a conta pagadora e recompõe o limite disponível do cartão, sem registrar a compra novamente como despesa. Não exige comprovante ou observação.

### RF-07 — Prever o resultado do ciclo

A aplicação apresenta separadamente saldos realizados e projetados por conta e limite disponível realizado e projetado por cartão. As projeções consideram promessas ainda não liquidadas e operações consolidadas. Deve destacar saldo ou limite projetado insuficiente. Não haverá alertas de vencimento, pois vencimentos não serão cadastrados.

### RF-08 — Consultar o resumo do ciclo

A pessoa pode consultar, em um só lugar, promessas de entradas e saídas, operações consolidadas que as liquidam, saldos realizados e saldos projetados. O encerramento de cada ciclo mensal consolida, por cartão, as operações efetivas daquele período em uma fatura; promessas ainda não realizadas aparecem somente na projeção da fatura.

## Escopo inicial

### Incluído

- Ciclos configuráveis e navegação por ciclos futuros estimados.
- Múltiplas contas e múltiplos cartões.
- Receitas recorrentes e avulsas.
- Despesas recorrentes e avulsas.
- Acompanhamento de obrigações, pagamentos, compras parceladas e transferências.
- Sincronização do saldo realizado das contas e do limite disponível dos cartões por operação de ajuste.
- Importação por CSV com contrato explícito.
- Armazenamento local por dispositivo.

### Fora do escopo inicial

- Integração automática com bancos, cartões ou serviços de pagamento.
- Importação do formato ad hoc das planilhas atuais (será usado um formato CSV novo e definido).
- Orçamento por categoria, metas de economia ou investimentos.
- Categorias e grupos.
- Cadastro e alertas de vencimentos de cartões/obrigações.
- Sincronização de dados entre dispositivos/usuários.

## Referência da planilha

A planilha de previsão confirma a necessidade de conciliar proventos, saldos, obrigações por cartão e despesas recorrentes. A marcação C/D indica cartão ou dinheiro e deve ser representada como meio de pagamento, independente da recorrência. Itens sem detalhamento de compras em um cartão podem ser importados/registrados como uma compra agregada chamada “Fatura”.
