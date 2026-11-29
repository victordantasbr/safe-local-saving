# Contrato de importação CSV

Contrato inicial para planilhas preparadas para o módulo financeiro. O formato atual das planilhas manuais não é importado diretamente; os dados devem ser convertidos para este esquema.

## Formato do arquivo

- Codificação: UTF-8, com ou sem BOM.
- Delimitador: vírgula (`,`); campos com vírgula ou aspas devem seguir o escaping CSV padrão, com aspas duplas.
- Primeira linha: cabeçalho com os nomes exatos das colunas abaixo.
- Datas: `YYYY-MM-DD`.
- Valores: número decimal positivo com ponto como separador decimal, sem símbolo monetário nem separador de milhar (por exemplo, `1234.56`). A moeda padrão do módulo é BRL.
- Campos opcionais sem valor ficam vazios; não usar `-`, `N/A` ou texto equivalente.
- Uma linha representa uma previsão, compra ou operação. Não incluir linhas de subtotal, total ou fórmulas.

## Cabeçalho

```csv
id,tipo,descricao,valor,data_operacao,ciclo_inicio,ciclo_fatura_inicio,frequencia,meio_pagamento,conta,conta_destino,cartao,parcelas,parcelas_pagas,referencia
```

| Coluna | Regra |
|---|---|
| `id` | Opcional. Identificador estável e único da linha para detectar reimportação. Deve ser um UUIDv7 válido; se ausente, a aplicação gera um UUIDv7 na importação. |
| `tipo` | Obrigatório. Um dos tipos listados abaixo. |
| `descricao` | Obrigatória. Texto curto que identifica a receita, despesa ou operação. |
| `valor` | Obrigatório. Valor positivo. Em `sincronizacao_saldo`, representa o saldo desejado, não a diferença. |
| `data_operacao` | Data prevista para receitas/despesas; data efetiva para operações. Obrigatória para operações efetivas e compras. |
| `ciclo_inicio` | Data inicial do ciclo mensal compartilhado ao qual a linha pertence. Obrigatória para previsões e compras de cartão. Para operações efetivas, pode ficar vazia para atribuição automática pelo ciclo da data ou ser preenchida para escolher outro ciclo. |
| `ciclo_fatura_inicio` | Ciclo mensal da fatura liquidada; obrigatório para `pagamento_fatura`, vazio para os demais tipos. É distinto do ciclo da operação quando a fatura é paga em um ciclo posterior. |
| `frequencia` | Usada apenas por `receita_prevista` e `despesa_prevista`: `por_ciclo` ou `uma_vez`. |
| `meio_pagamento` | Usada por despesas previstas e pagamentos: `dinheiro` ou `cartao`. |
| `conta` | Nome de uma conta já cadastrada. Obrigatória quando a linha recebe ou movimenta dinheiro de/para uma conta. |
| `conta_destino` | Nome da conta de destino, apenas em `transferencia`. |
| `cartao` | Nome exato de um cartão já cadastrado quando a linha é compra, pagamento de fatura ou uma despesa/pagamento por cartão. |
| `parcelas` | Quantidade total de parcelas de `compra_cartao`; inteiro maior ou igual a 1. Vazio equivale a `1`. |
| `parcelas_pagas` | Quantidade de parcelas já pagas de uma compra parcelada. Inteiro entre zero e `parcelas`; vazio equivale a `0`. Se maior que zero, `ciclo_inicio` indica o ciclo da próxima parcela ainda não paga. |
| `referencia` | Opcional. `id` de uma previsão relacionada, por exemplo, uma operação que liquida uma despesa prevista. |

## Tipos de linha

| `tipo` | Significado e campos obrigatórios |
|---|---|
| `receita_prevista` | Entrada estimada. Exige `descricao`, `valor`, `ciclo_inicio`, `frequencia` e `conta`. `data_operacao` é opcional e, se presente, indica a data esperada. |
| `despesa_prevista` | Obrigação estimada. Exige `descricao`, `valor`, `ciclo_inicio`, `frequencia`, `meio_pagamento` e o destino correspondente: `conta` para `dinheiro` ou `cartao` para `cartao`. |
| `recebimento` | Entrada efetiva. Exige `descricao`, `valor`, `data_operacao` e `conta`. |
| `pagamento` | Saída efetiva ou liquidação de uma obrigação. Exige `descricao`, `valor`, `data_operacao` e `meio_pagamento`; informe `conta` para `dinheiro` ou `cartao` para `cartao`. `referencia` pode apontar para a previsão liquidada. |
| `compra_cartao` | Compra consolidada efetivamente realizada. Exige `descricao`, `valor`, `data_operacao`, `ciclo_inicio` e `cartao`. `parcelas` define a quantidade total; `parcelas_pagas` permite importar uma compra em andamento. O valor informado é o total original da compra; as parcelas futuras compõem as faturas dos ciclos correspondentes. Promessas ainda não realizadas devem ser importadas como `despesa_prevista`. |
| `pagamento_fatura` | Liquidação integral de uma fatura mensal. Exige `descricao`, `valor`, `data_operacao`, `ciclo_inicio` da operação, `ciclo_fatura_inicio` da fatura liquidada, `conta` pagadora e `cartao`. O valor deve corresponder ao total da fatura identificada. |
| `transferencia` | Movimentação entre contas próprias. Exige `descricao`, `valor`, `data_operacao`, `conta` de origem e `conta_destino`. As contas devem ser diferentes. |
| `sincronizacao_saldo` | Ajuste para alinhar o saldo realizado da conta ou o limite disponível do cartão ao valor observado. Exige `descricao`, `valor` (saldo desejado), `data_operacao` e exatamente um destino: `conta` ou `cartao`. O sistema cria uma operação pela diferença, sem sobrescrever o histórico. |

## Ciclos, recorrência e parcelas

- `por_ciclo` cria uma previsão em cada ciclo futuro aplicável, a partir de `ciclo_inicio`; a previsão recorrente tem frequência de uma vez por ciclo.
- Todos os ciclos são mensais e usam a mesma data de início configurada para projeções financeiras e faturas de cartão. `ciclo_inicio` identifica o ciclo mensal pelo seu primeiro dia; a interface o rotula pelo mês/ano em que termina.
- `uma_vez` cria uma única previsão no ciclo indicado.
- Para uma compra nova (`parcelas_pagas=0`), a primeira parcela fica em `ciclo_inicio`. Para uma compra em andamento, `ciclo_inicio` é o ciclo da próxima parcela não paga.
- Cada parcela é estimada em um ciclo consecutivo. A aplicação deve distribuir centavos restantes entre as parcelas para que a soma corresponda exatamente ao valor total.
- Uma compra cuja fatura não pode ser detalhada deve ser importada como `compra_cartao`, com descrição `Fatura`, `parcelas=1`, valor total, cartão e ciclo definidos.
- Uma compra feita em uma data mas que deve contar no ciclo seguinte deve trazer `data_operacao` e `ciclo_inicio` distintos.

## Conversão das marcações C/D

- `C` significa `meio_pagamento=cartao`; também é obrigatório preencher o cartão específico. Não inferir o cartão a partir do nome da despesa.
- `D` significa `meio_pagamento=dinheiro`; também é obrigatório preencher a conta.
- Para valores já agrupados por cartão sem detalhe de compras, use uma linha `compra_cartao` com descrição `Fatura`.

## Validação e importação

- Contas e cartões referenciados devem existir antes da confirmação; `cartao` deve corresponder ao nome cadastrado.
- Cada previsão e compra de cartão deve trazer `ciclo_inicio`; não há ciclo padrão por arquivo.
- Tipos, valores, datas, ciclos, parcelas e campos obrigatórios devem ser validados antes de importar.
- Erros devem identificar a linha, coluna e motivo. Linhas inválidas não podem ser descartadas silenciosamente.
- A tela de importação deve mostrar uma prévia e todos os avisos antes da confirmação.
- Se um `id` já existir no app ou aparecer repetido no próprio arquivo, recusar o arquivo inteiro antes de alterar dados.
- Validar o formato UUIDv7 de todo `id` fornecido e da coluna `referencia`. Referências devem apontar para um `id` válido presente no arquivo ou já persistido.
- Sem `id`, não deduplicar por igualdade de conteúdo; duas linhas iguais podem representar operações legítimas distintas.

## Exemplo ilustrativo

```csv
id,tipo,descricao,valor,data_operacao,ciclo_inicio,ciclo_fatura_inicio,frequencia,meio_pagamento,conta,conta_destino,cartao,parcelas,parcelas_pagas,referencia
income-001,receita_prevista,Salário,11000.00,,2027-01-05,,por_ciclo,,Conta principal,,,,,
expense-001,despesa_prevista,Aluguel,2100.00,,2027-01-05,,por_ciclo,dinheiro,Conta principal,,,,,
expense-002,despesa_prevista,Combustível,500.00,,2027-01-05,,por_ciclo,cartao,,,"Cartão pessoal",,,
purchase-001,compra_cartao,Fatura,723.95,2026-12-20,2027-01-05,,,"","","","Cartão compartilhado",1,0,
```

Os nomes e valores deste exemplo são fictícios. O exemplo de despesa em cartão exige informar o cartão real existente no cofre antes da importação.
