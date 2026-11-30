# Correção e cancelamento de registros financeiros

Especificação da feature para encerrar promessas recorrentes e corrigir registros financeiros lançados por engano sem apagar o histórico nem confundir cancelamento com estorno real.

## Documentos

- [Requisitos e escopo](./01-requisitos.md) — comportamentos esperados e limites da feature.
- [Modelo e regras de domínio](./02-modelo-e-regras.md) — ciclo de vida, efeitos no ledger e vínculos entre registros.
- [Páginas e fluxos](./03-fluxos.md) — interação para encerrar promessas, cancelar operações e registrar estornos.
- [Cenários de aceitação](./04-cenarios-de-aceitacao.md) — exemplos verificáveis para implementação e testes.
- [Plano de execução](./05-plano-execucao.md) — baseline do código, etapas, dependências e critérios de pronto.

## Ordem recomendada

### Leitura das specs

1. **Requisitos e escopo** — delimitar quais registros podem ser encerrados, cancelados ou estornados.
2. **Modelo e regras de domínio** — definir estados, vínculos e efeitos nos cálculos antes de alterar a store.
3. **Páginas e fluxos** — projetar as ações e confirmações com base nas regras já definidas.
4. **Cenários de aceitação** — usar os casos como checklist de validação; eles complementam, não substituem, as regras de domínio.

### Ordem de implementação

1. **Baseline e modelo persistido:** mapear os tipos atuais afetados e definir a migração compatível com dados existentes no cofre.
2. **Domínio e ledger:** implementar encerramento por ciclo, cancelamento auditável, substituição de operação, estornos reais e recálculo atômico. Testar primeiro as regras puras e as referências.
3. **Interfaces existentes:** adicionar as ações às telas de promessas, operações e cartões, com prévia de impacto e confirmação. Não criar rotas novas sem necessidade.
4. **Persistência e regressão:** testar bloqueio/desbloqueio, recarga, vínculos entre registros e falhas de gravação; depois validar os fluxos e2e dos cenários de aceitação.

O passo 2 precede o passo 3: a interface deve chamar regras de domínio já definidas, em vez de implementar efeitos financeiros diretamente. A etapa de baseline/migração deve preceder qualquer alteração no formato persistido.

Esta especificação complementa o [domínio vigente](../02-financial-module/02-dominio-e-regras.md), os [fluxos vigentes](../02-financial-module/03-paginas-e-fluxos.md) e o [plano de evolução 02](../02-financial-module/06-plano-execucao.md). Os documentos da iteração 01 são o baseline histórico desta evolução.
