# Iteração 02 — Evolução do módulo financeiro

Esta especificação descreve **apenas o que ainda não foi realizado** sobre o
[módulo financeiro da iteração 01](../01-financial-module/README.md). O 01 já foi implementado e continua valendo
como baseline para objetivos, arquitetura, cofre, rotas, entidades, `Money`, UUIDv7 e importação CSV.

Os documentos deste diretório não repetem os requisitos, telas ou regras já existentes. Eles registram somente
diferenças, lacunas identificadas no código atual e mudanças necessárias para esta evolução.

## Entregas desta iteração

- ciclo mensal único compartilhado por finanças e faturas;
- separação entre saldo realizado e saldo projetado das contas;
- limite disponível realizado e projetado dos cartões;
- distinção entre promessa e operação consolidada;
- fatura efetiva separada da projeção;
- conciliação entre promessas e operações;
- vigência futura de recorrências;
- correção e cancelamento auditável;
- migração compatível do estado persistido e atualização pontual do CSV.

## Hierarquia das regras

1. Tudo definido no conjunto 01 permanece válido, exceto quando esta iteração estabelece uma correção.
2. [Domínio desta iteração](./02-dominio-e-regras.md) prevalece sobre conceitos contraditórios do conjunto 01.
3. Os [fluxos desta iteração](./03-paginas-e-fluxos.md) adaptam páginas já existentes.
4. O [delta do contrato CSV](./05-contrato-importacao-csv.md) complementa o contrato já implementado no 01.
5. Os [comportamentos de correção](../03-financial-corrections/README.md) complementam cancelamento e estorno.

## Documentos

- [Visão e requisitos](./01-visao-e-requisitos.md) — baseline da iteração, necessidades refinadas e requisitos vigentes.
- [Domínio e regras](./02-dominio-e-regras.md) — correções ao modelo já implementado e novas invariantes.
- [Páginas e fluxos](./03-paginas-e-fluxos.md) — alterações nas telas existentes.
- [Delta do contrato CSV](./05-contrato-importacao-csv.md) — somente campos e validações novos ou alterados.
- [Plano de evolução](./06-plano-execucao.md) — etapas incrementais sobre o código atual.
