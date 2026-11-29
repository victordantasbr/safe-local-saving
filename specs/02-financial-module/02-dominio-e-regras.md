# Domínio e regras — mudanças desta iteração

> Este documento contém apenas as alterações ao [domínio da iteração 01](../01-financial-module/02-dominio-e-regras.md).
> Contas, cartões, receitas, despesas, transferências, UUIDv7 e regras monetárias já executadas não são repetidos aqui.

## Correções de modelo

### Ciclo financeiro mensal único

Remover periodicidades do estado e das entidades futuras. Projeções e faturas passam a usar o mesmo ciclo mensal.
A âncora continua configurada no dia inicial; dias inexistentes usam o último dia do mês sem deslocar a âncora.
O rótulo comercial continua sendo `MM/AAAA`, pelo mês em que o período termina.

Ciclos históricos consolidados são preservados. Uma mudança de configuração recalcula somente limites futuros e projeções.

### Estado realizado

Conta passa a distinguir:

- saldo realizado: calculado a partir do valor observado/sincronizado e das operações consolidadas;
- saldo projetado: realizado acrescido ou reduzido pelas promessas ainda não liquidadas.

Cartão passa a distinguir:

- limite disponível realizado;
- limite disponível projetado.

Inicialização e sincronização do cartão atualizam o limite disponível observado. Elas não alteram limite máximo contratado,
fatura fechada ou histórico de operações.

### Promessa e operação consolidada

Promessa representa uma ocorrência estimada e não altera estado realizado.
Operação consolidada representa um evento real e altera exatamente os estados realizados aplicáveis.

Ao liquidar uma promessa:

- liquidação parcial mantém somente o valor restante na projeção;
- liquidação completa encerra a ocorrência mesmo se o efetivo diferir da estimativa;
- diferença estimado/efetivo é uma variação, não uma nova promessa.

### Fatura efetiva

Uma fatura pertence a um cartão e a um ciclo mensal. Ela não é uma operação de compra nem reduz limite novamente.
Seu valor efetivo inclui compras consolidadas do ciclo, recorrências consolidadas e parcelas devidas de compras parceladas
consolidadas. Promessas não realizadas não entram no valor efetivo.

### Compra parcelada

A compra consolidada reduz o limite pelo valor total uma única vez.
Cada parcela futura é um compromisso da fatura correspondente, não uma nova compra nem uma nova operação.

### Pagamento de fatura

O pagamento efetivo usa dois vínculos temporais:

- ciclo da fatura liquidada;
- data efetiva e ciclo da operação de pagamento.

A operação reduz a conta pagadora no ciclo efetivo e recompõe o limite disponível no cartão.
Ela não cria despesa nem compra adicional.

## Regras novas ou corrigidas

1. Uma operação recorrente nunca é antecipada; somente o evento efetivo consolida uma ocorrência.
2. Comprar no cartão reduz limite disponível, não saldo da conta.
3. Pagar fatura reduz conta pagadora e recompõe limite; não registra novamente a compra.
4. Transferências continuam sendo movimentos entre contas próprias e não são receita ou despesa.
5. Ajustes de sincronização são pontuais, não substituem operações anteriores e não geram promessas.
6. O ciclo da operação efetiva pode diferir do ciclo faturado explicitamente registrado.
7. Alteração de recorrência afeta apenas ocorrências futuras.
8. Faturas históricas encerradas não são recalculadas por mudança futura da configuração mensal.
9. Cancelamentos e correções seguem a especificação da [iteração 03](../03-financial-corrections/README.md).

## Invariantes exigidas pela migração

- Operações consolidadas existentes não são apagadas nem reclassificadas silenciosamente.
- Importações antigas são migradas ou rejeitadas com diagnóstico; não há conversão silenciosa de dados.
- `Money`, UUIDv7, unicidade global e precisão decimal continuam obrigatórios.
- Um cartão sem limite observado exige inicialização/sincronização antes de cálculos realizados confiáveis.
- Parcelas já consolidadas preservam o vínculo da compra original e o ciclo de cada fatura.
