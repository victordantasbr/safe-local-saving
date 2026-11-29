# Modelo e regras de domínio — correção e cancelamento

## Princípios

1. Promessa é expectativa; operação consolidada é fato registrado. Encerrar uma expectativa não apaga fatos.
2. Cancelamento corrige um lançamento feito por engano; estorno representa um evento real posterior. São ações diferentes.
3. Registros consolidados não são removidos fisicamente. O histórico mantém o original e sua situação de cancelamento.
4. O cancelamento de um registro não deve alterar implicitamente outro registro financeiro independente.

## Promessas recorrentes

- Uma regra recorrente deve ter uma vigência final ou ciclo de encerramento, inclusivo, ou equivalente que permita determinar exatamente a última ocorrência prevista.
- Encerrar a partir do ciclo `C` remove da projeção as ocorrências não consolidadas em `C` e nos ciclos seguintes; ocorrências anteriores permanecem como foram registradas.
- Uma operação consolidada associada a uma ocorrência encerrada permanece válida e visível. Encerrar a regra não desfaz a consolidação.
- Cancelar somente uma ocorrência cria uma exceção para aquele ciclo. A regra continua gerando as demais ocorrências.
- Se a ocorrência já tiver uma operação consolidada, ela não pode ser cancelada pela ação de promessa. A interface deve encaminhar a pessoa para cancelar a operação, se o lançamento foi um erro.
- Alterar o valor de uma regra daqui para frente deve preservar sua versão anterior e iniciar a nova versão no ciclo escolhido; não reescrever ocorrências passadas.

## Operações consolidadas

- Uma operação tem situação ativa ou cancelada. O cancelamento conserva o identificador, conteúdo original, data efetiva, ciclo e referências.
- O cancelamento registra `cancelledAt` e um motivo opcional. Se outra operação corrigir/substituir o registro, ambas mantêm referência recíproca ou equivalente.
- Somente operações ativas afetam saldo realizado, limite disponível, faturas, totais e conciliação.
- Cancelar uma operação que liquidava uma ocorrência desfaz essa liquidação nos cálculos. A promessa volta a aparecer como pendente se ainda estiver vigente.
- Para corrigir atributos, cancelar a operação original e registrar uma nova operação com valor, data, conta/cartão e ciclo corretos. O novo registro referencia o que substitui; não se altera o original.
- Transferências são tratadas como unidade lógica: cancelar a transferência remove seus efeitos nas duas contas. Não pode permanecer apenas a saída ou apenas a entrada.
- Cancelar ajuste de sincronização remove somente aquele ajuste; não apaga operações que contribuíram para o saldo observado.

## Compras de cartão e parcelas

- Cancelar uma compra consolidada remove sua contribuição para o limite disponível e para as faturas, sem excluir o registro histórico da compra.
- Se a compra for parcelada, nenhuma parcela futura ainda não liquidada permanece na projeção de faturas após o cancelamento.
- Operações de pagamento de fatura são independentes da compra. Se a compra cancelada já foi incluída em fatura paga, o pagamento permanece no histórico e no saldo da conta. O recálculo deve mostrar o crédito/valor pago a maior no cartão, sem inventar uma saída ou cancelar o pagamento automaticamente.
- Se o pagamento da fatura também tiver sido lançado por engano, ele deve ser cancelado separadamente; a conta pagadora e o limite do cartão são recalculados a partir das operações ativas.
- Se a compra aconteceu e depois foi devolvida total ou parcialmente, registrar uma operação de estorno/crédito de cartão no valor efetivamente devolvido e no ciclo em que o crédito ocorreu. Associar à compra original quando possível. A compra original continua ativa no histórico e na fatura de origem.
- Um estorno após o pagamento da fatura gera crédito no cartão para o ciclo em que o estorno ocorreu; não altera retroativamente o saldo da conta que pagou a fatura.

## Dependências e impacto

- Cancelar uma operação não cancela suas referências ou operações dependentes em cascata. A confirmação apresenta dependências e o impacto resultante.
- Cancelar a compra não cancela pagamento de fatura, pagamento de outra obrigação ou operação de conta.
- Cancelar o pagamento de fatura não cancela compras nem parcelas que compõem a fatura.
- Cancelar uma liquidação de promessa torna novamente projetado o saldo restante da ocorrência, exceto quando a promessa também estiver encerrada ou a ocorrência tiver sido cancelada.
- Cada cancelamento deve ser atômico: se a operação falhar ao atualizar um dos lados de uma transferência, o estado inteiro permanece inalterado.
- Totais históricos podem ser recalculados após corrigir um lançamento incorreto, mas o histórico deve identificar que houve cancelamento; a data de cancelamento nunca substitui a data efetiva original.

## Integridade e persistência

- IDs cancelados continuam reservados e não podem ser reutilizados.
- A validação do estado deve verificar referências a operações canceladas, substituições e créditos relacionados.
- Migrações devem tratar registros antigos sem estado de cancelamento como ativos.
- A persistência cifrada deve salvar o estado de cancelamento e os vínculos junto com o restante do estado financeiro.
- Importações futuras devem validar duplicidade e referências mesmo quando o ID referenciado pertencer a um registro cancelado.
