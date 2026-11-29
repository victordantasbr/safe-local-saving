# Visão e requisitos

## Objetivo

Oferecer uma visão consolidada de receitas, obrigações e saldos projetados por ciclo. A pessoa deve poder avançar por ciclos futuros estimados, identificar ciclos com saldo projetado negativo e registrar operações que mantêm os saldos das contas e cartões alinhados com a realidade.

O módulo será acessado por páginas sob `/finances` e utilizará o cofre existente. Os dados ficam locais no dispositivo do usuário; não haverá compartilhamento entre usuários/dispositivos no escopo inicial.

## Necessidades identificadas

- Manter várias contas, cada uma com saldo projetado a partir das operações nela registradas.
- Cadastrar vários cartões, cada um com saldo/obrigação projetado a partir das compras e pagamentos de fatura.
- Registrar despesas recorrentes com valor estimado fixo, uma ocorrência por ciclo.
- Registrar despesas avulsas, compras detalhadas de cartão e parcelas futuras.
- Registrar valores a receber previsíveis por ciclo e receitas avulsas.
- Configurar periodicidade e data inicial dos ciclos.
- Navegar por ciclos futuros sem limite fixo de horizonte, entendendo-os como estimativas.
- Marcar obrigações como pagas/recebidas, com operações em dinheiro ou cartão, permitindo pagamentos parciais e múltiplas operações.
- Registrar transferências entre contas e sincronizar saldo com um valor observado.
- Importar dados por planilha usando o contrato CSV definido.

## Requisitos funcionais

### RF-01 — Configurar o ciclo

A pessoa configura uma data inicial e uma periodicidade: semanal, quinzenal, mensal, bimestral, trimestral, semestral ou anual. O padrão inicial é mensal. Ciclos futuros são sequências estimadas a partir dessa configuração. A operação tem data própria (hoje por padrão, editável) e pode ser atribuída a outro ciclo quando necessário.

### RF-02 — Gerenciar cartões

A pessoa pode cadastrar e manter vários cartões. Não serão configuradas datas próprias de fechamento/vencimento; compras e pagamentos são organizados pelos ciclos do usuário. Cada cartão mostra compras e obrigação projetada por ciclo.

### RF-03 — Registrar despesas recorrentes

A pessoa pode cadastrar uma despesa recorrente com descrição, valor estimado fixo e meio preferido de pagamento. Ela gera uma ocorrência por ciclo. O valor efetivamente pago pode diferir da estimativa.

### RF-04 — Registrar despesas avulsas e de cartão

A pessoa pode lançar despesas avulsas e compras em cartões. Uma compra é atribuída explicitamente ao ciclo em que deve contar, independentemente da data em que foi registrada. Compras parceladas geram parcelas nos ciclos selecionados, para todos os cartões.

### RF-05 — Registrar receitas

A pessoa pode cadastrar receitas previsíveis (uma ocorrência por ciclo) e receitas avulsas, informando descrição, valor e ciclo/data esperada. O recebimento efetivo é uma operação separada.

### RF-06 — Gerenciar contas a pagar

A pessoa pode consultar obrigações e registrar pagamentos parciais ou múltiplos. Ao registrar pagamento, informa valor, data (hoje por padrão, editável) e meio: dinheiro de uma conta ou cobrança em um cartão. O registro gera a operação financeira correspondente; não exige comprovante ou observação. Faturas de cartão são pagas integralmente.

### RF-07 — Prever o resultado do ciclo

A aplicação apresenta projeções por conta e cartão, considerando as operações previstas e realizadas. Deve destacar saldo projetado negativo. Não haverá alertas de vencimento, pois vencimentos não serão cadastrados.

### RF-08 — Consultar o resumo do ciclo

A pessoa pode consultar, em um só lugar, o total previsto de entradas, o total de obrigações, o que já foi pago/recebido e o saldo projetado ou realizado.

## Escopo inicial

### Incluído

- Ciclos configuráveis e navegação por ciclos futuros estimados.
- Múltiplas contas e múltiplos cartões.
- Receitas recorrentes e avulsas.
- Despesas recorrentes e avulsas.
- Acompanhamento de obrigações, pagamentos, compras parceladas e transferências.
- Sincronização de saldo por operação de ajuste.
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
