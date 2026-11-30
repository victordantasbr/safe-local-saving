# Plano de execução — correção e cancelamento financeiro

> Inventário realizado em 30/11/2026. Este plano evolui o módulo financeiro já implementado; não recria a fundação técnica, o cofre seguro, as rotas existentes ou o modelo financeiro vigente.

## Objetivo

Completar a correção e o cancelamento auditável de promessas e operações consolidadas, preservando histórico, recorrências anteriores e vínculos entre registros.

Ao final, as ações existentes devem distinguir:

- encerrar uma promessa de cancelar uma ocorrência;
- cancelar uma operação consolidada de registrar um estorno real;
- corrigir um lançamento de cancelar e substituir um registro;
- cancelar uma compra parcelada de cancelar seu pagamento de fatura.

## Baseline já implementada

| Área | Situação observada | Referências |
|---|---|---|
| Modelo financeiro | Conta, cartão, promessa, operação, compra parcelada e estado `active/cancelled` já existem. | [model.ts](../../app/modules/financial/domain/model.ts) |
| Cálculos | Saldos, limites, faturas e projeções já ignoram operações e compras canceladas em seus filtros ativos. | [ledger.ts](../../app/modules/financial/domain/ledger.ts) |
| Store de correção | Existem ações para encerrar promessa, cancelar ocorrência, cancelar operação, corrigir com substituição e registrar crédito de cartão. | [financial.ts](../../app/stores/financial.ts) |
| Cancelamento básico | Operação cancelada preserva o histórico e registra `cancelledAt` e motivo; compra vinculada pode ser cancelada. | [financial.spec.ts](../../app/stores/financial.spec.ts) |
| Estorno básico | Crédito de cartão usa vínculo opcional com compra e impede estorno acima do total. | [financial.ts](../../app/stores/financial.ts) |
| Persistência cifrada | O estado financeiro completo já é restaurado dentro do payload cifrado e cancelamentos são serializados pelo estado versionado. | [financialPersistence.ts](../../app/stores/financialPersistence.ts), [vaultPayload.ts](../../app/modules/financial/domain/vaultPayload.ts) |
| Testes de baseline | Os testes unitários existentes passam antes das alterações desta especificação. | `68` testes em `19` arquivos |

### Lacunas confirmadas

1. A interface não expõe ações completas de cancelar/corrigir/estornar no histórico ou nos cartões.
2. Encerramento de promessa na UI ainda usa principalmente desativação, sem escolher claramente o ciclo inclusivo.
3. Não há filtro visual para operações canceladas nem indicação completa de motivo e data.
4. Não há confirmação com comparação antes/depois do impacto financeiro.
5. Não há cobertura suficiente para transferência, compra parcelada, pagamento de fatura, ajuste, substituição e falha de persistência.
6. A validação persistida precisa revisar referências recíprocas e garantir que registros cancelados tenham metadados consistentes.
7. As operações compostas precisam de transação real: a store não pode ficar parcialmente modificada quando uma persistência posterior falhar.

## Dependências e ordem

```mermaid
flowchart TD
  E0[Etapa 0 — Baseline e testes] --> E1[Etapa 1 — Modelo e migração]
  E1 --> E2[Etapa 2 — Domínio e ledger]
  E2 --> E3[Etapa 3 — Ações da store]
  E3 --> E4[Etapa 4 — Interfaces]
  E3 --> E5[Etapa 5 — Persistência atômica]
  E4 --> E6[Etapa 6 — Integração e regressão]
  E5 --> E6
```

## Etapa 0 — Baseline verificável

### Tarefas

- Executar a suíte atual antes das alterações.
- Registrar a execução de `pnpm test`, `pnpm test:e2e`, `pnpm typecheck` e `pnpm build`.
- Confirmar os fluxos e entidades afetados nas telas atuais.
- Selecionar somente os testes existentes que serão estendidos para os novos cenários.

### Testes

- Executar a suíte unitária como baseline.
- Identificar falhas preexistentes separadamente das regressões introduzidas pela feature.

### Critério de pronto

- Há uma linha de base reproduzível.
- As lacunas desta especificação estão confirmadas no código, não apenas nos documentos.

## Etapa 1 — Modelo persistido e migração

### Tarefas

- Preservar o formato versionado atual e adicionar migração somente para campos opcionais ausentes.
- Tratar registros antigos sem situação como ativos.
- Validar `status`, `cancelledAt`, `cancellationReason`, `replacementId` e vínculos de compra/estorno.
- Validar referências a operações canceladas sem proibi-las.
- Confirmar referências recíprocas entre operação original e substituta.
- Manter todos os identificadores cancelados reservados em `usedIds`.
- Revisar validação para rejeitar estado inválido antes da hidratação ou substituição da store.

Arquivos principais:

- [model.ts](../../app/modules/financial/domain/model.ts)
- [vaultPayload.ts](../../app/modules/financial/domain/vaultPayload.ts)

### Testes unitários

- Estado antigo sem campos de cancelamento é migrado como ativo.
- Estado cancelado restaura motivo, data e vínculos.
- Estado com referência inexistente, substituição inconsistente ou situação inválida é rejeitado.
- ID cancelado não é reutilizado.
- Compra antiga sem estado de cancelamento é tratada como ativa.

### Critério de pronto

- O estado do cofre existente é compatível.
- Dados antigos são migrados sem perda de histórico ou identificadores.

## Etapa 2 — Domínio e ledger

### Tarefas

- Tornar a vigência de promessa inclusiva e baseada em `endCycleStartDate`.
- Implementar cancelamento isolado de ocorrência com proteção contra ocorrência já consolidada.
- Garantir que encerrar uma promessa não cancele operações consolidadas.
- Separar cancelamento de operação e estorno real no ledger.
- Fazer cancelamento recalcular saldo realizado, limite disponível, faturas e liquidações de promessa.
- Fazer compra parcelada cancelada remover parcelas futuras não liquidadas sem apagar o registro original.
- Fazer estorno afetar o ciclo efetivo do crédito sem alterar retroativamente o pagamento da fatura.
- Tratar transferência como unidade lógica de entrada e saída.

Arquivos principais:

- [ledger.ts](../../app/modules/financial/domain/ledger.ts)
- [cycles.ts](../../app/modules/financial/domain/cycles.ts)
- [money.ts](../../app/modules/financial/domain/money.ts)

### Testes unitários focados

- Encerrar promessa no ciclo atual remove apenas ocorrências futuras.
- Cancelar ocorrência não consolidada não altera ocorrências anteriores ou posteriores.
- Ocorrência consolidada não pode ser cancelada pela promessa.
- Cancelar pagamento de promessa restaura o status pendente.
- Cancelar compra parcelada remove limite e parcelas futuras.
- Compra paga em fatura mantém o pagamento separado.
- Cancelar pagamento de fatura recalcula conta e cartão sem cancelar compras.
- Cancelar transferência altera juntas ambas as contas.
- Cancelar ajuste remove somente o ajuste.
- Estorno parcial e total respeitam o saldo ainda não estornado.

### Critério de pronto

- Todas as regras financeiras puras estão cobertas por testes.
- Nenhum cálculo considera registros cancelados.
- Nenhum cancelamento gera efeitos em cascata implícitos.

## Etapa 3 — Ações transacionais da store

### Tarefas

- Consolidar validações comuns antes de mutar estado.
- Tornar `cancelOperation` válido para todos os tipos de operação.
- Impedir cancelamento duplo e cancelamento de registros já substituídos.
- Tornar `correctOperation` uma operação composta: validar substituto, cancelar original e vincular ambos.
- Garantir que falha na criação do substituto não deixe o original cancelado.
- Manter o vínculo recíproco entre original e substituto quando o modelo final exigir ambos os lados.
- Validar estorno contra compra ativa e valor ainda não estornado.
- Garantir rollback em memória ao falhar persistência ou substituição.

Arquivo principal:

- [financial.ts](../../app/stores/financial.ts)

### Testes unitários focados

- Cancelamento duplica ou remove dados incorretamente.
- Correção cancela original e cria substituto de forma atômica.
- Falha ao criar substituto preserva o estado anterior.
- Correção mantém vínculo de substituição.
- Transferência cancelada não deixa apenas um lado aplicado.
- Compra parcelada cancelada preserva parcelas originais consultáveis.

### Critério de pronto

- Toda mutação composta passa pelo estado completo ou não passa.
- Erros de validação são explícitos e não deixam estado parcial.

## Etapa 4 — Interfaces existentes

### Tarefas

- Na tela de operações:
  - mostrar situação ativa/cancelada;
  - indicar motivo e data do cancelamento;
  - oferecer cancelar lançamento e corrigir lançamento;
  - adicionar filtro de registros cancelados.
- Nas receitas, despesas e obrigações:
  - escolher cancelar ocorrência ou encerrar a partir do ciclo;
  - mostrar o ciclo inclusivo padrão;
  - encaminhar ocorrências consolidadas para a operação.
- Nos cartões:
  - permitir cancelar compra consolidada;
  - permitir registrar estorno parcial ou total;
  - preservar pagamento de fatura e histórico da compra.
- Em todas as confirmações:
  - mostrar descrição, valor, data efetiva, ciclo e referências;
  - apresentar efeitos antes/depois em saldo, limite, fatura e promessa;
  - exigir confirmação explícita;
  - permitir motivo opcional.
- Implementar essas confirmações em modais sobre as telas existentes, sem criar novas rotas.
- Manter o modal aberto durante persistência e mostrar falhas nele sem apresentar sucesso prematuro.
- Garantir foco, navegação por teclado, bloqueio de ação dupla e retorno do foco ao acionador.
- Remover ações de cancelamento de operações já canceladas.
- Preservar navegação, bloqueio do cofre e estados vazios existentes.

Arquivos principais:

- [operations section](../../app/pages/finances/[section].vue)
- [cards.vue](../../app/pages/finances/cards.vue)
- [expenses.vue](../../app/pages/finances/expenses.vue)
- [income.vue](../../app/pages/finances/income.vue)

### Testes focados

- Confirmação cancelada não altera o estado.
- Confirmação aceita mostra sucesso e situação atualizada.
- Motivo vazio não é persistido como texto vazio.
- Operação cancelada continua consultável.
- Transferência mostra impacto nas duas contas.
- Compra parcelada mostra parcelas futuras removidas da projeção.

### Critério de pronto

- Todas as ações chamam regras da store; telas não implementam recálculos financeiros diretamente.
- Estados cancelados são visualmente distinguíveis.
- Erros não são apresentados como sucesso.

## Etapa 5 — Persistência, cofre e rollback

### Tarefas

- Manter a persistência cifrada junto com o restante do estado financeiro.
- Garantir que cancelamento, correção e estorno sejam persistidos antes do sucesso visual.
- Exibir falha explícita de gravação sem informar ação concluída.
- Impedir que a store mantenha alterações parciais após falha do commit cifrado.
- Suspender commits intermediários durante rollback e hidratação.
- Revalidar o estado restaurado contra referências e vínculos.
- Cobrir bloqueio, recarga e desbloqueio do cofre.

Arquivos principais:

- [financialPersistence.ts](../../app/stores/financialPersistence.ts)
- [financialPersistence.spec.ts](../../app/stores/financialPersistence.spec.ts)

### Testes unitários

- Cancelamento recarregado preserva motivo e data.
- Cancelamento parcial não persiste.
- Falha de persistência restaura o snapshot anterior.
- Hidratação não grava novamente durante substituição de estado.
- Bloqueio limpa dados em claro e não mantém ações pendentes.

### Critério de pronto

- Nenhuma mutação composta persiste apenas metade do estado.
- Falha de gravação preserva memória e cofre no estado anterior.

## Etapa 6 — Validação integrada

### Tarefas

- Executar os cenários de aceitação da [Spec 03](./04-cenarios-de-aceitacao.md).
- Cobrir os fluxos nas rotas existentes sem criar áreas novas.
- Executar regressão do cofre seguro e dos cálculos vigentes.
- Atualizar esta spec se algum cenário revelar uma regra ambígua ou uma nova limitação do modelo.

### Cenários mínimos e2e

- Encerrar aluguel recorrente a partir do próximo ciclo.
- Cancelar uma ocorrência prometida não consolidada.
- Tentar cancelar ocorrência consolidada pela lista de promessa.
- Cancelar compra parcelada incorreta.
- Registrar estorno parcial em compra ativa.
- Cancelar pagamento que liquidava uma promessa.
- Corrigir operação com substituto.
- Cancelar transferência.
- Cancelar pagamento de fatura separadamente.
- Cancelar ajuste de sincronização.
- Bloquear, recarregar e desbloquear um cancelamento persistido.

### Comandos finais

```sh
pnpm test
pnpm test:e2e
pnpm typecheck
pnpm build
```

## Cobertura mínima por etapa

Cada etapa deve conter:

- testes unitários para regras ou validações próprias;
- testes de entradas inválidas e casos extremos;
- persistência testada sempre que o estado mudar;
- um ou mais fluxos e2e para cada interface alterada;
- regressão do cofre seguro após integração.

## Critério geral de pronto

- Todas as ações da Spec 03 usam o domínio da store e não modificam registros in-place.
- Operações canceladas continuam consultáveis e reservam seus identificadores.
- Saldos, limites, faturas e promessas são recalculados sem duplicidade.
- Compras, pagamentos de fatura e estornos não são cancelados em cascata.
- Transferências são canceladas como unidades completas.
- Cancelamento e correção são atômicos na memória e no payload cifrado.
- Bloqueio, recarga e desbloqueio restauram o estado cancelado.
- Os testes unitários, e2e, typecheck e build passam.

## Fora do escopo

- Excluir fisicamente registros consolidados.
- Reutilizar identificadores de registros cancelados.
- Alterar operações originais in-place.
- Excluir contas ou cartões.
- Sincronização automática com instituições financeiras.
- Integração com comprovantes externos ou estorno bancário automático.
