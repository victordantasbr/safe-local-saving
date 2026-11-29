# Domínio e regras

Este documento descreve um modelo conceitual inicial. Os nomes são descritivos e não determinam ainda a implementação técnica.

## Conceitos

### Ciclo financeiro

Intervalo ao qual receitas e obrigações são atribuídas para previsão e acompanhamento. A pessoa define uma data inicial e uma periodicidade: semanal, quinzenal, mensal, bimestral, trimestral, semestral ou anual. O padrão é mensal. Ciclos futuros são calculados como estimativas e podem ser navegados sem limite fixo.

O ciclo acompanha o período financeiro organizado em torno do dia em que a pessoa recebe e, até o quinto dia útil, paga cartões e separa dinheiro para obrigações diretas. A data de início é configurada; datas de fechamento/vencimento específicas de cartões não são modeladas. A data da operação e o ciclo ao qual ela pertence são campos distintos: a operação usa hoje como data padrão, mas pode ser retrodatada ou atribuída a outro ciclo.

Para periodicidades mensais ou maiores, preservar o dia original como âncora. Se esse dia não existir em um mês, usar o último dia daquele mês, sem alterar a âncora dos ciclos posteriores (por exemplo, dia 31 passa pelo último dia de fevereiro e volta ao dia 31 no mês seguinte que o comporte). Mudanças na data inicial ou periodicidade recalculam apenas ciclos futuros; ciclos passados consolidados permanecem inalterados.

### Conta

Origem/destino de dinheiro para movimentações. Podem existir várias contas, cada uma com saldo projetado calculado pelo histórico de operações. O saldo pode ser sincronizado com o valor observado por meio de uma operação de ajuste: diferença entre o saldo projetado e o valor informado, sem substituir ou apagar o histórico.

### Cartão

Meio de pagamento de crédito. Existem vários cartões, cada um com saldo/obrigação projetado por ciclo. Não se cadastram datas de fechamento ou vencimento. O ciclo é escolhido para cada compra, pois uma compra registrada hoje pode pertencer ao próximo ciclo. A fatura pode ser detalhada por compra ou representada por uma compra agregada chamada “Fatura”. A fatura é paga integralmente por uma conta.

### Receita

Entrada de dinheiro, classificada como:

- **Recorrente:** esperada em ciclos repetidos, com valor e calendário previstos.
- **Avulsa:** entrada esperada ou recebida uma única vez.

O valor previsto é estimado; o recebimento efetivo é uma operação com valor e data próprios. Receitas recorrentes geram uma previsão por ciclo.

### Despesa

Item que representa um gasto ou obrigação, com descrição, valor, data relevante e forma de pagamento. Pode ser:

- **Recorrente:** gera uma ocorrência em cada ciclo aplicável.
- **Avulsa:** ocorre uma única vez.

O meio de pagamento deve ser independente da recorrência. Para despesas em dinheiro, o pagamento gera uma saída da conta escolhida. Para despesas pagas com cartão, gera uma compra no cartão selecionado.

### Obrigação a pagar

Valor previsto devido em um ciclo, incluindo ocorrências de despesas recorrentes/avulsas e faturas. A obrigação mantém seu valor estimado, enquanto operações de pagamento registram o que ocorreu. O estado e o restante devido são calculados pelas operações associadas.

### Pagamento

Registro de liquidação total ou parcial de uma obrigação, com valor, data efetiva, meio de pagamento e conta/cartão correspondente. A data padrão é hoje, mas pode ser editada. São permitidos pagamentos parciais e múltiplas operações; o pagamento de fatura de cartão é sempre integral. Não são necessários comprovantes nem observações.

### Operação financeira

Movimentação que altera o saldo projetado de uma conta ou cartão. Inclui recebimento, pagamento a outra pessoa/obrigação, compra de cartão, pagamento de fatura, transferência entre contas e sincronização de saldo. Operações podem ser registradas em data passada.

### Compra parcelada

Compra de cartão com valor total e quantidade de parcelas. Cada parcela é atribuída ao ciclo selecionado e aos ciclos seguintes. Parcelas futuras são previsões; uma nova compra não parcelada acrescenta seu valor ao ciclo escolhido.

## Regras de previsão

1. Receitas e despesas recorrentes geram uma previsão por ciclo, com valor estimado fixo.
2. Pagamentos/recebimentos efetivos podem diferir do valor estimado e são registrados como operações com seu valor efetivo.
3. O saldo atual de cada conta é calculado a partir do saldo sincronizado e das operações efetivas; saldos futuros projetados também incluem receitas e obrigações previstas. O saldo do cartão reflete compras, previsões pagas com cartão e pagamentos de fatura.
4. Uma despesa prevista com meio de pagamento em cartão contribui para a obrigação projetada desse cartão antes do pagamento efetivo.
5. Ao liquidar essa despesa com cartão, a previsão é substituída/conciliada pela compra efetiva, sem somar o mesmo gasto duas vezes.
6. Uma compra de cartão aumenta a obrigação do cartão, não reduz imediatamente o saldo da conta.
7. O pagamento integral da fatura reduz o saldo da conta pagadora e a obrigação do cartão pelo mesmo valor, sem contabilizar a compra duas vezes.
8. Transferências entre contas reduzem uma conta e aumentam outra; não são receitas ou despesas.
9. Uma sincronização cria uma operação de ajuste pela diferença entre saldo atual projetado e saldo desejado; não substitui operações anteriores.
10. A data de uma operação não determina automaticamente seu ciclo quando o usuário atribui explicitamente outro ciclo.
11. A projeção futura gera estimativas por ciclo a partir das receitas, despesas e parcelas cadastradas.
12. Se qualquer conta tiver saldo projetado negativo em um ciclo, o sistema destaca esse risco. Não são calculados alertas de vencimento.
13. Alterações em recorrências afetam projeções futuras, sem apagar operações já registradas.

## Totais do resumo

O resumo do ciclo deve distinguir:

- Entradas previstas e recebidas.
- Obrigações previstas, pagas e pendentes.
- Entradas e saídas previstas e realizadas.
- Saldo projetado por conta e obrigação projetada por cartão.
- Compras detalhadas e compras agregadas de fatura.
- Transferências separadas de receitas/despesas.

Transferências não alteram o total consolidado entre contas. “Cofrinho” não é um tipo especial nem será importado automaticamente da anotação da planilha. Se representar um saldo separado que a pessoa queira acompanhar, deve ser cadastrado como uma conta normal; transferências para ele são movimentações entre contas.

## Pontos de integridade

- Todas as entidades persistidas usam UUIDv7 como identificador único: ciclos, contas, cartões, receitas, despesas, obrigações, pagamentos, operações financeiras e compras.
- O UUIDv7 inclui o instante de criação na parte inicial, preservando ordem temporal cronológica quando os identificadores são classificados como texto ou comparados em formato binário. Não o use como data de negócio: operações podem ser retrodatadas ou atribuídas a outro ciclo.
- IDs gerados pelo sistema devem ser únicos no cofre local. Antes de persistir um novo UUID, o sistema verifica a inexistência dele no conjunto completo de entidades; em caso de colisão, gera outro ID. Não reutilizar um ID excluído.
- IDs fornecidos por uma importação devem seguir o mesmo formato UUIDv7. Essa origem do ID não altera a regra de unicidade; o mesmo UUID não pode representar entidades diferentes.
- O armazenamento pode manter índices separados por tipo de entidade, mas não pode particionar o espaço de IDs. Um UUID gerado para uma conta não pode ser atribuído ou reutilizado para outra entidade.
- Cada ocorrência recorrente deve poder ser acompanhada sem perder a regra que a originou.
- Cada compra de cartão (individual ou agregada como “Fatura”) deve estar associada a um cartão e a um ciclo.
- O pagamento da fatura liquida a obrigação do cartão e reduz a conta; não duplica o gasto já registrado como compra.
- A liquidação de uma obrigação não deve gerar uma operação financeira duplicada quando o usuário também registrar a compra/cartão correspondente.
- Valores monetários devem ser tratados com precisão decimal adequada; não usar ponto flutuante binário como representação contábil.
- Alterar ou remover uma conta/cartão não deve apagar o histórico de operações já vinculadas.
