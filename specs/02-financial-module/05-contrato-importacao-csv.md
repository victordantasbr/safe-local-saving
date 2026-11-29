# Contrato de importação CSV — mudanças desta iteração

> Este documento contém somente alterações ao [contrato CSV da iteração 01](../01-financial-module/05-contrato-importacao-csv.md).
> Formato do arquivo, cabeçalho-base, tipos já implementados, validação, UUIDv7 e importação atômica permanecem válidos.

## Alterações obrigatórias

### Ciclo único

Remover valores de periodicidade, se existir alguma coluna ou campo persistido, e validar sempre o calendário mensal
configurado. `ciclo_inicio` continua representando a data inicial do ciclo associado.

### Campos novos ou reinterpretados

- `ciclo_fatura_inicio`: obrigatório em `pagamento_fatura` e separado de `ciclo_inicio`, que representa o ciclo efetivo
  da operação;
- `limite_disponivel`: opcional em cadastro/sincronização de cartão; representa o limite observado, não o limite contratado;
- `liquidacao`: opcional em operação consolidada; aceita `parcial` ou `completa`;
- `referencia`: deve apontar para a ocorrência de promessa liquidada quando houver conciliação.

Não alterar nomes já existentes no contrato 01 sem uma migração explícita.

## Tipos com comportamento alterado

| `tipo` | Delta desta iteração |
|---|---|
| `despesa_prevista` | Importa uma promessa; não cria operação consolidada nem altera saldo ou limite realizado. |
| `receita_prevista` | Importa uma promessa; a ocorrência efetiva continua sendo criada por `recebimento`. |
| `compra_cartao` | Representa operação consolidada. Reduz o limite uma vez pelo total e gera parcelas de fatura sem reduzir novamente. |
| `pagamento_fatura` | Exige ciclo da fatura e ciclo/data efetiva separados. |
| `sincronizacao_saldo` | Pode sincronizar saldo realizado da conta ou limite disponível realizado do cartão; não cria promessa. |

## Validações novas

- Rejeitar periodicidade antiga em arquivos ou migrações sem equivalência mensal definida.
- Validar separadamente `data_operacao`, `ciclo_inicio` e `ciclo_fatura_inicio`.
- Em `pagamento_fatura`, exigir conta pagadora, cartão e valor integral da fatura identificada.
- Em compra parcelada, validar que parcelas futuras entram em ciclos sem nova redução do limite.
- Em operação que referencia promessa, validar o vínculo e impedir liquidação acima do restante.
- Manter a rejeição integral do arquivo em qualquer erro impeditivo.

Não reproduzir aqui regras já cobertas pelo contrato 01: UTF-8, CSV, UUIDv7, contas/cartões existentes, C/D,
parcelamento básico, prévia, erros por linha/coluna e importação transacional.
