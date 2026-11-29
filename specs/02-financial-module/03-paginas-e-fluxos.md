# Páginas e fluxos — mudanças desta iteração

> Este documento contém apenas mudanças nas páginas já especificadas em
> [páginas e fluxos da iteração 01](../01-financial-module/03-paginas-e-fluxos.md).
> Navegação, telas existentes e estados básicos não são recriados aqui.

## `/finances/settings`

Remover a seleção de periodicidade e manter somente a data inicial do ciclo mensal único.
Exibir a relação entre período e rótulo `MM/AAAA`. Alteração futura não altera operações históricas.

## `/finances`

Adaptar o resumo para separar:

- saldo realizado e projetado por conta;
- limite disponível realizado e projetado por cartão;
- promessas pendentes;
- operações consolidadas;
- fatura efetiva e projeção da fatura.

O seletor e o carrossel existentes continuam; o rótulo passa a ser `MM/AAAA`.

## `/finances/cards`

Adicionar o limite disponível observado na apresentação do cartão e separar compras consolidadas, parcelas devidas,
promessas de compra, fatura efetiva e projeção da fatura.

Adaptar o pagamento de fatura para escolher separadamente a fatura/ciclo liquidado e a data efetiva.
Não oferecer fechamento ou vencimento individual do cartão.

## `/finances/accounts`

Adicionar saldo realizado ao lado do saldo projetado já existente.
A sincronização continua sendo um ajuste pontual baseado no valor observado.

## `/finances/payables`, `income` e `expenses`

Adaptar os formulários existentes para distinguir cadastro de promessa e registro de operação consolidada.

- criar/alterar promessa não altera estado realizado;
- consolidar ocorrência altera saldo ou limite e vincula-se à promessa quando aplicável;
- liquidação parcial permanece aberta;
- liquidação completa encerra a ocorrência;
- recorrência alterada vale apenas a partir do ciclo escolhido.

## `/finances/operations`

Manter somente operações consolidadas no histórico.
Adaptar os registros exibidos para mostrar vínculos com promessa e fatura quando existirem.
Adicionar a ação de correção conforme a [iteração 03](../03-financial-corrections/README.md), sem expor exclusão
silenciosa como equivalente a estorno.

## `/finances/cycles`

Adaptar a navegação ao ciclo mensal único.
Ciclos futuros continuam estimativos e podem ser acumulados sem limite fixo.
