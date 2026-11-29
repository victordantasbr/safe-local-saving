# Visão e requisitos

> Este documento contém apenas requisitos adicionais à [visão da iteração 01](../01-financial-module/01-visao-e-requisitos.md).
> O objetivo, o escopo-base, as páginas, os meios de pagamento e os fluxos gerais já estão definidos e executados.

## Requisitos desta evolução

### RE-01 — Configuração mensal única

Substituir periodicidades configuradas por um único ciclo mensal compartilhado por contas, projeções e faturas.
A pessoa pode navegar em ciclos passados e futuros; a interface usa `MM/AAAA` pelo mês em que o período termina.

### RE-02 — Realizado e projetado separados

Adaptar contas e cartões já existentes para apresentar:

- conta: saldo realizado e saldo projetado;
- cartão: limite disponível realizado e limite disponível projetado.

Promessas não alteram os valores realizados.

### RE-03 — Operações consolidadas

Só uma operação efetivamente realizada pode alterar saldo realizado ou limite disponível realizado.
A consolidação pode liquidar uma promessa parcial ou totalmente; o restante não pode continuar duplicado na projeção.

### RE-04 — Fatura efetiva

Aparecer por cartão e ciclo uma fatura composta somente de compras consolidadas e parcelas devidas.
Promessas de nova compra aparecem apenas na projeção da fatura.

### RE-05 — Pagamento de fatura

Adaptar o pagamento existente para guardar separadamente:

- ciclo da fatura liquidada;
- data efetiva e ciclo da operação de pagamento.

O valor integral pago reduz a conta no ciclo efetivo e recompõe o limite do cartão sem criar uma nova despesa.

### RE-06 — Vigência de recorrências

Alterações em recorrências podem afetar ocorrências futuras, mas não apagam nem reescrevem ocorrências passadas ou
operações consolidadas. Encerramento futuro é uma ação explícita.

### RE-07 — Correção auditável

Seguir os fluxos da [iteração 03 — correção financeira](../03-financial-corrections/README.md) para cancelar,
substituir ou estornar registros. A correção não apaga o histórico nem confunde cancelamento com estorno real.
