# Plano de evolução do módulo financeiro — v2

> Esta versão parte do código existente, não de um módulo novo. O plano original foi preservado em [06-plano-execucao.md](./06-plano-execucao.md) como histórico da proposta inicial. Inventário feito em 29/11/2026.

## Objetivo

Evoluir o módulo financeiro existente para refletir o modelo de domínio atualizado: ciclo mensal compartilhado, saldo realizado e projetado de contas, limite disponível e fatura de cartões, e separação explícita entre promessas e operações consolidadas.

As entregas já existentes devem ser reutilizadas e adaptadas. Não recriar o módulo, as rotas, a store, o tipo `Money`, UUIDv7, o cofre cifrado ou a importação CSV do zero.

## Ponto de partida: código existente

| Capacidade | Situação observada | Referências |
|---|---|---|
| Valores exatos em centavos e validação de estado | Implementados com `Money`, serialização decimal em string e cálculos com `bigint`. | [money.ts](../../app/modules/financial/domain/money.ts), [model.ts](../../app/modules/financial/domain/model.ts) |
| IDs e entidades financeiras | UUIDv7, contas, cartões, previsões, operações e compras parceladas já existem na store. | [uuid.ts](../../app/modules/financial/domain/uuid.ts), [financial.ts](../../app/stores/financial.ts) |
| Calendário e recorrência | Cálculo de ciclos, âncora mensal e previsões por ciclo existem; o modelo ainda aceita periodicidades semanais a anuais. | [cycles.ts](../../app/modules/financial/domain/cycles.ts), [ledger.ts](../../app/modules/financial/domain/ledger.ts) |
| Ledger e conciliação | Há saldo projetado de conta, obrigação de cartão, transferências, sincronizações, pagamentos parciais e conciliação de previsões. | [ledger.ts](../../app/modules/financial/domain/ledger.ts), [financial.spec.ts](../../app/stores/financial.spec.ts) |
| Contas e cartões | Cadastro, edição, desativação e sincronização estão nas telas existentes. O cartão ainda não registra um limite disponível inicial. | [accounts.vue](../../app/pages/finances/accounts.vue), [cards.vue](../../app/pages/finances/cards.vue) |
| Receitas e despesas | Previsões avulsas/recorrentes, edição e registro de recebimentos/pagamentos estão implementados. | [income.vue](../../app/pages/finances/income.vue), [expenses.vue](../../app/pages/finances/expenses.vue) |
| Compras parceladas e pagamento de fatura | O fluxo básico existe, mas o modelo atual não separa claramente o ciclo faturado do ciclo/data efetiva do pagamento. | [cards.vue](../../app/pages/finances/cards.vue), [financial.ts](../../app/stores/financial.ts) |
| Resumo e rotas secundárias | Resumo, contas, cartões, receitas, despesas e as seções de ciclos, obrigações, operações, importação e configurações já têm telas/rotas. | [index.vue](../../app/pages/finances/index.vue), [rota dinâmica de seção](../../app/pages/finances/[section].vue) |
| Cofre e persistência | A store financeira já é persistida no payload cifrado; hidratação, bloqueio e limpeza em memória têm testes. | [financialPersistence.ts](../../app/stores/financialPersistence.ts), [financialPersistence.spec.ts](../../app/stores/financialPersistence.spec.ts) |
| Importação CSV | Parser, validação, prévia e aplicação transacional já existem; o contrato deve ser alinhado ao novo vínculo da fatura. | [csv.ts](../../app/modules/financial/import/csv.ts), [apply.ts](../../app/modules/financial/import/apply.ts), [05-contrato-importacao-csv.md](./05-contrato-importacao-csv.md) |

Este inventário é uma leitura do código e dos testes, não uma afirmação de que todos os fluxos já atendem às regras novas. Em particular, `cardObligationAt` representa obrigação projetada; não é, por si só, o limite disponível do cartão nem o valor fechado de uma fatura.

## Lacunas que orientam a evolução

1. **Ciclo:** configuração e entidades persistidas ainda carregam periodicidades diferentes. A interface exibe intervalo de datas, não o rótulo `MM/AAAA` do mês em que o ciclo termina.
2. **Saldo do cartão:** o cartão só guarda nome e estado ativo. A sincronização atual ajusta a obrigação projetada; falta representar o limite disponível observado/realizado, separadamente da dívida e das promessas.
3. **Fatura:** compras e parcelas entram no cálculo agregado de obrigação, mas não há separação de domínio suficientemente explícita entre valor da fatura por cartão/ciclo, limite disponível e pagamento da fatura.
4. **Pagamento de fatura:** a operação tem apenas `cycleStartDate`. Ao pagar em um ciclo posterior, é preciso guardar também o ciclo da fatura liquidada; a data efetiva deve afetar o saldo da conta no ciclo do pagamento.
5. **Histórico de promessas:** editar ou desativar uma previsão altera a própria regra, sem um limite explícito de vigência futura. O modelo deve permitir mudar/remover ocorrências futuras sem reescrever o passado.
6. **Desfazer operação:** não há fluxo explícito para remover/cancelar uma operação consolidada e recalcular saldos, faturas e conciliações relacionadas.
7. **Resumo:** os totais de obrigações são calculados a partir das previsões; devem ser definidos e exibidos separadamente das compras consolidadas e das faturas efetivas.
8. **Persistência/importação:** a mudança de modelo exige migração do estado versionado existente e alinhamento do CSV, sem perder dados do cofre nem confundir ciclo da operação com ciclo faturado.

## Sequência incremental

### Etapa 0 — Baseline verificável

- Executar testes, typecheck e build atuais antes de alterar o módulo; registrar falhas preexistentes separadamente.
- Usar os testes existentes de domínio, store, persistência, importação e rotas como regressão, estendendo-os em vez de duplicá-los.
- Confirmar quais partes das rotas dinâmicas já cobrem os fluxos de ciclos, obrigações, operações, configurações e CSV.

**Pronto quando:** há uma linha de base reproduzível e uma lista de lacunas confirmada contra o código, sem tarefas de recriação de estrutura.

### Etapa 1 — Ciclo mensal compartilhado e migração

- Remover a periodicidade das configurações e das regras futuras; usar um único início mensal compartilhado por projeções e cartões.
- Preservar a âncora do dia configurado e calcular o ciclo seguinte sem deslocar a âncora quando o mês não tiver aquele dia.
- Exibir e selecionar ciclos pelo mês/ano em que terminam (`MM/AAAA`), mantendo navegação anterior/próximo e datas inicial/final acessíveis.
- Separar a regra de ciclo das datas efetivas das operações e manter as atribuições históricas consolidadas.
- Definir e testar a migração do estado v1 para o novo formato. Não converter recorrências antigas de forma silenciosa: documentar como as periodicidades não mensais serão tratadas e obter decisão antes de aplicar uma conversão que altere previsões futuras.

**Testes focados:** rótulos e limites mensais; âncora no dia 29–31; mudança do dia de início; navegação; estado antigo com previsões/parcelas; preservação de operações e dados históricos.

### Etapa 2 — Ledger: conta, limite disponível e fatura

- Evoluir o modelo atual em vez de criar outro ledger: preservar operações e previsões, adicionando os dados necessários para o limite disponível inicial/sincronizado do cartão.
- Calcular separadamente, por ciclo e cartão: limite disponível realizado, limite projetado, compras consolidadas, parcelas devidas, valor efetivo da fatura e promessas de compra.
- Garantir que compra consolidada reduza o limite disponível uma vez pelo valor total; suas parcelas entram nas faturas dos ciclos correspondentes sem nova redução do limite.
- Fazer pagamento integral referenciar o ciclo da fatura e guardar separadamente o ciclo/data efetiva do pagamento. O pagamento reduz a conta pagadora no ciclo efetivo e recompõe o limite do cartão sem registrar uma segunda despesa.
- Definir como ciclos encerrados e faturas históricas permanecem estáveis quando a configuração futura do ciclo mudar.
- Rever os cálculos de resumo: obrigações previstas não devem incorporar silenciosamente uma fatura observada; fatura efetiva, promessas e limite devem aparecer como medidas distintas.

**Testes focados:** compra avulsa; compra parcelada em 10x; pagamento no mesmo ciclo e em ciclo posterior; sincronização do limite disponível; projeção com promessas; ausência de dupla contagem no saldo, limite e fatura.

### Etapa 3 — Vigência de promessas e operações consolidadas

- Seguir a especificação da feature [02-financial-corrections](../02-financial-corrections/README.md) para os comportamentos, fluxos e critérios de aceitação de cancelamento.
- Acrescentar vigência/ocorrência às alterações de previsões recorrentes para que editar ou encerrar uma promessa daqui para frente preserve ocorrências passadas e operações já consolidadas.
- Manter a consolidação como evento pontual. Cada ocorrência recorrente só altera saldo/limite quando a operação realmente acontece.
- Permitir remover/desfazer uma operação consolidada com tratamento explícito de referências: previsão liquidada, parcela e pagamento de fatura. Recalcular projeções e saldos sem apagar ou duplicar dados relacionados.
- Validar limites de liquidação parcial/completa e a diferença entre valor estimado e efetivo, sem deixar saldo fantasma de promessa.

**Testes focados:** aluguel recorrente alterado de 2000 para 2100 apenas a partir de um ciclo; consolidar pagamento; remover promessa futura; desfazer consolidação e verificar saldo/limite/fatura e estado da promessa.

### Etapa 4 — Adaptar as telas existentes

- Atualizar `/finances/settings`, resumo e navegação para ciclo mensal único e rótulo `MM/AAAA`; remover o seletor de periodicidade sem criar novas rotas.
- Adaptar cartões para exibir limite disponível, compras/faturas por ciclo e pagamento da fatura com seleção separada do ciclo faturado e da data efetiva.
- Adaptar receitas/despesas/obrigações para representar promessas e liquidações, incluindo alterações futuras e conciliação.
- Adaptar operações para mostrar o vínculo com promessa/fatura e permitir desfazer conforme as regras da etapa 3.
- Separar no resumo saldo realizado/projetado por conta, limite realizado/projetado por cartão, faturas efetivas e promessas pendentes.
- Preservar o fluxo do cofre bloqueado/desbloqueado e os estados de erro/salvamento existentes.

**Testes focados:** fluxos e2e nos componentes já existentes; regressão de bloqueio; valores exibidos no ciclo correto; rótulo final `MM/AAAA`; acessibilidade dos controles de ciclo.

### Etapa 5 — Persistência, CSV e integração

- Versionar a estrutura persistida e implementar a migração validada na etapa 1, preservando IDs, dados cifrados e referências já existentes.
- Atualizar o contrato e parser CSV para ciclos mensais e para distinguir ciclo efetivo da operação e ciclo faturado no pagamento de fatura.
- Manter a validação e aplicação atômica do CSV; falha de migração ou importação deve ser explícita e não substituir parcialmente o estado.
- Executar o conjunto de testes do módulo e a regressão do cofre.

**Pronto quando:** estado existente migra sem perda, o CSV representa o novo domínio e os fluxos de ponta a ponta preservam as regras de saldo e fatura.

## Cenários de aceitação integrados

1. Registrar uma compra consolidada parcelada em 10x: limite reduzido uma vez pelo total; cada fatura mensal contém apenas a parcela devida.
2. Criar promessa de aluguel de R$ 2.000/mês na conta A; projeção reduzida, saldo realizado intacto.
3. Alterar a promessa para R$ 2.100 daqui para frente; ciclos passados e operações consolidadas permanecem intactos.
4. Consolidar o aluguel; saldo realizado muda e a ocorrência deixa de ser contada como promessa.
5. Pagar a fatura atual; conta reduzida e limite disponível recomposto, sem duplicar a despesa.
6. Criar promessa de plano de saúde de R$ 300/mês no cartão A e consolidar uma ocorrência; somente a ocorrência consolidada afeta limite/fatura efetiva.
7. Encerrar uma promessa daqui para frente sem remover operações anteriores.
8. Desfazer uma consolidação e confirmar recálculo correto de saldo, limite, fatura e promessa relacionada.
9. Navegar ciclos mensais com início configurado no dia 5; o período 05/10/2026–04/11/2026 deve ser rotulado `11/2026`.

## Validação de cada entrega

- Testes unitários direcionados para as regras alteradas, executados junto aos testes existentes.
- E2E apenas para fluxos de interface afetados; não reconstruir testes para funcionalidades já cobertas.
- Ao concluir a integração: `pnpm test`, `pnpm test:e2e`, `pnpm typecheck` e `pnpm build`.

## Fora do escopo desta iteração

- Recriar fundação técnica, UUIDv7, `Money`, store financeira, integração básica com cofre ou rotas já existentes.
- Reescrever a importação CSV do zero, substituir Pinia ou trocar a tecnologia de persistência.
- Categorias, metas, investimentos, vencimentos individuais de cartão ou sincronização entre dispositivos.
