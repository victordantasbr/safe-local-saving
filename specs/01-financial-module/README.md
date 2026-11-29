# Módulo financeiro

Especificação do módulo de finanças, acessível em `/finances`, com uso do cofre existente para armazenar e gerenciar os dados financeiros localmente no dispositivo.

## Documentos

- [Visão e requisitos](./01-visao-e-requisitos.md) — problema, objetivos, escopo e requisitos funcionais.
- [Domínio e regras](./02-dominio-e-regras.md) — conceitos principais, ciclo financeiro e regras de previsão.
- [Páginas e fluxos](./03-paginas-e-fluxos.md) — navegação e principais tarefas da pessoa usuária.
- [Contrato de importação CSV](./05-contrato-importacao-csv.md) — estrutura e validação de planilhas para importação.
- [Plano de execução original](./06-plano-execucao.md) — proposta inicial, preservada como histórico.
- [Plano de evolução v2](./06-plano-execucao-v2.md) — iteração baseada no código existente, com inventário do que já foi feito e as lacunas para o novo modelo.
- [Specs de correção financeira](../02-financial-corrections/README.md) — encerramento de promessas e cancelamento/correção auditável de operações.

## Referência inicial

A planilha compartilhada organiza proventos, saldos, dívidas por cartão e despesas fixas, identificando despesas pagas com cartão ou dinheiro. A especificação transforma essa organização em conceitos e fluxos; não reproduz os valores pessoais da planilha.

## Estado

Regras funcionais e políticas principais de importação validadas pela pessoa usuária.

## Identificadores persistidos

Todas as entidades persistidas usam UUIDv7. Os IDs são únicos entre todas as entidades, mantêm ordem temporal de criação e são validados e regenerados em caso de colisão. IDs fornecidos por CSV também devem ser UUIDv7.
