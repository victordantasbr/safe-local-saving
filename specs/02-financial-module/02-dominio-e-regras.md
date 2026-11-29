# Domínio e regras

Este documento descreve um modelo conceitual inicial. Os nomes são descritivos e não determinam ainda a implementação técnica.

## Conceitos

### Ciclo financeiro

Intervalo mensal ao qual promessas e operações consolidadas são atribuídas para projeção e acompanhamento. A periodicidade é fixa em um mês e há um único calendário compartilhado pelas finanças e pelas faturas de todos os cartões. A pessoa define a data inicial, que determina o dia em que o ciclo vira; não configura periodicidades nem ciclos diferentes para cartões.

O ciclo começa na data configurada e termina no dia anterior ao próximo início. O rótulo legível é o mês/ano em que termina: o intervalo iniciado em 05/10/2026 e que vira em 05/11/2026 é identificado como **11/2026**. Por isso, o intervalo pode ser exibido como 05/10/2026–04/11/2026, com o próximo ciclo começando em 05/11/2026. Ciclos futuros são estimativas e podem ser navegados sem limite fixo. A data efetiva de uma operação e o ciclo financeiro/fatura ao qual ela pertence são conceitos distintos; por padrão, a operação pertence ao ciclo que contém sua data efetiva.

Preservar o dia original como âncora. Se esse dia não existir em um mês, usar o último dia daquele mês sem alterar a âncora dos ciclos posteriores (por exemplo, uma âncora no dia 31 usa o último dia de fevereiro e volta ao dia 31 no mês seguinte que o comporte). Alterar o dia de início recalcula os limites dos ciclos; não altera operações consolidadas nem reescreve valores de faturas já encerradas.

### Conta

Origem/destino de dinheiro para movimentações. Podem existir várias contas. O **saldo realizado** é o valor observado ou inicial, atualizado somente por operações consolidadas que efetivamente movimentam dinheiro. Uma promessa de saída não reduz esse saldo; ela reduz apenas o **saldo projetado**. Promessas de movimentação da conta podem ser recorrentes; cada movimentação real é registrada como uma operação consolidada pontual, nunca como uma recorrência automática de operações. Sincronizar a conta registra um ajuste entre o saldo realizado calculado e o valor observado, sem substituir ou apagar operações anteriores. Ajustes de saldo também são pontuais.

### Cartão

Meio de pagamento de crédito. O saldo acompanhado no cartão é o **limite disponível observado**, não o limite máximo contratado, o valor da fatura nem a dívida em aberto. Esse saldo parte de um valor inicial ou sincronizado. Uma operação consolidada de compra reduz o limite disponível realizado; o pagamento integral e efetivo da fatura por uma conta o recompõe pelo valor pago. Uma promessa de compra reduz somente o limite disponível projetado. Sincronizar o cartão ajusta o limite disponível realizado ao valor observado, sem apagar operações anteriores.

Uma cobrança recorrente no cartão pode ser descrita por uma regra recorrente. Cada ocorrência futura continua sendo uma promessa; ela só reduz o limite disponível realizado e entra na fatura efetiva quando a cobrança realmente acontecer e for registrada como operação consolidada. O período da fatura usa exatamente os mesmos limites mensais do ciclo financeiro, sem calendário ou datas individuais por cartão. O valor total da fatura de um cartão em um ciclo soma compras consolidadas avulsas e ocorrências recorrentes, além das parcelas de compras parceladas devidas naquele ciclo. Pagamentos/créditos reduzem o saldo pendente da fatura, não alteram o valor total originalmente fechado. Promessas de novas compras não compõem a fatura efetiva, mas podem compor sua projeção. O pagamento integral é uma operação efetiva da conta para o cartão e deve identificar a fatura/ciclo que liquida; sua data efetiva pertence ao ciclo em que o pagamento ocorreu.

### Receita

Entrada de dinheiro, classificada como:

- **Recorrente:** esperada em ciclos repetidos, com valor e calendário previstos.
- **Avulsa:** entrada esperada ou recebida uma única vez.

O valor prometido é estimado; o recebimento efetivo é uma operação consolidada com valor, data e ciclo próprios. Promessas de receita podem ser recorrentes ou avulsas.

### Despesa

Item que representa um gasto ou obrigação, com descrição, valor, data relevante e forma de pagamento. Pode ser:

- **Recorrente:** gera uma ocorrência em cada ciclo aplicável.
- **Avulsa:** ocorre uma única vez.

O meio de pagamento deve ser independente da recorrência. Uma promessa de despesa pode ser em dinheiro ou cartão. Quando a despesa realmente ocorre, a operação consolidada em dinheiro reduz a conta escolhida; a operação consolidada no cartão reduz o limite disponível do cartão escolhido. Uma regra recorrente de cartão pode originar ocorrências prometidas recorrentes, mas não consolida cobranças futuras automaticamente.

### Promessa de operação

Registro de algo que se espera que aconteça: por exemplo, receber dinheiro, pagar uma despesa em dinheiro ou fazer uma compra no cartão. Tem valor estimado, ocorrência/ciclo esperado e destino (conta ou cartão), quando aplicável. Não movimenta saldo realizado nem limite disponível realizado. A projeção aplica apenas o valor ainda não liquidado da promessa. Promessas podem ser avulsas ou recorrentes, inclusive para cartão.

Quando uma operação consolidada liquidar uma promessa, deve referenciar a ocorrência correspondente e indicar se a liquidação é parcial ou completa. Uma liquidação parcial mantém somente o restante prometido na projeção. Uma liquidação completa encerra a promessa daquela ocorrência mesmo quando o valor efetivo difere da estimativa; a diferença é uma variação entre estimado e realizado, não uma nova promessa implícita. Isso evita somar a promessa e a operação consolidada como dois gastos.

### Obrigação a pagar

Uma promessa de saída em dinheiro ou cartão, com valor estimado e ocorrência em um ciclo. Não é uma dívida consolidada nem uma fatura emitida. Seu valor restante é calculado após as operações consolidadas vinculadas.

### Pagamento

Registro de um evento financeiro que realmente aconteceu, com valor, data efetiva, ciclo e conta/cartão afetado. É uma **operação consolidada**: altera o saldo realizado da conta ou o limite disponível realizado do cartão. Pode liquidar total ou parcialmente uma promessa, mas também pode existir sem promessa anterior. A data padrão é hoje, mas pode ser editada. Uma operação consolidada é um fato pontual; regras recorrentes podem gerar promessas, mas não criar operações consolidadas futuras sem confirmação de que cada evento ocorreu.

### Operação financeira

Movimentação efetiva que altera um saldo realizado. Inclui recebimento e pagamento em dinheiro, compra no cartão, pagamento de fatura, transferência entre contas e ajuste de sincronização. Operações podem ser registradas em data passada, mantendo distintos a data efetiva e o ciclo de atribuição. Registrar uma promessa ou definir uma recorrência, por si só, não cria uma operação consolidada.

### Fatura do cartão

Fechamento mensal, por cartão, dos valores cobrados no ciclo compartilhado. A fatura identifica o cartão e o ciclo; não é uma nova despesa nem reduz novamente o limite quando formada. Inclui compras consolidadas avulsas e ocorrências recorrentes, além das parcelas que vencem no ciclo de compras parceladas já consolidadas. Uma compra parcelada reduz o limite disponível pelo valor total uma única vez, na compra; suas parcelas futuras compõem faturas posteriores sem reduzir o limite novamente. Promessas de novas compras podem aparecer na projeção da fatura, mas não integram a fatura efetiva antes de serem consolidadas. O pagamento integral referencia a fatura, reduz o saldo da conta pagadora na data efetiva e recompõe o limite disponível do cartão pelo valor pago. A data efetiva do pagamento pertence ao ciclo em que o pagamento ocorreu, que pode ser posterior ao ciclo da fatura liquidada.

### Compra parcelada

Compra de cartão com valor total e quantidade de parcelas. A compra efetivamente realizada é uma operação consolidada e reduz o limite disponível realizado pelo valor total cobrado. As parcelas futuras são compromissos de fatura originados por essa compra já consolidada, não novas promessas de compra nem novas operações de compra; cada parcela entra na fatura do seu ciclo sem reduzir o limite disponível outra vez. Novas compras parceladas ou recorrentes ainda não realizadas continuam sendo promessas.

## Regras de previsão

1. Promessas recorrentes geram ocorrências prometidas por ciclo; promessas avulsas geram uma ocorrência.
2. Promessas não alteram saldos realizados. Somente operações consolidadas e ajustes sincronizados alteram o saldo realizado da conta ou o limite disponível realizado do cartão.
3. O saldo realizado de uma conta parte do valor inicial/sincronizado e é atualizado por operações consolidadas. O saldo projetado considera também o valor restante de promessas de entrada e saída atribuídas à conta.
4. O limite disponível realizado do cartão parte do valor inicial/sincronizado, diminui com compras consolidadas e aumenta com pagamentos de fatura consolidados. O limite projetado considera também promessas ainda não liquidadas no cartão.
5. Ao consolidar uma operação que liquida uma promessa, a parte liquidada deixa de ser contada como promessa projetada. A pessoa indica se a liquidação é parcial ou completa; uma diferença entre valor estimado e efetivo não mantém a promessa aberta automaticamente.
6. Uma compra no cartão reduz o limite disponível do cartão, não o saldo da conta. O pagamento integral e efetivo da fatura reduz a conta pagadora e recompõe o limite disponível do cartão pelo valor pago; não registra novamente a despesa da compra.
7. Uma operação recorrente consolidada não é antecipada: cada ocorrência só é consolidada quando o evento realmente acontece. Uma configuração recorrente pode orientar promessas futuras, inclusive no cartão.
8. Transferências entre contas reduzem uma conta e aumentam outra; não são receitas ou despesas.
9. A sincronização registra um ajuste entre o saldo/limite disponível realizado calculado e o valor observado; não substitui operações anteriores nem cria uma promessa recorrente.
10. A data de uma operação não determina automaticamente seu ciclo quando a pessoa atribui explicitamente outro ciclo.
11. O ciclo mensal compartilhado organiza as projeções financeiras e fecha uma fatura por cartão. A fatura inclui compras consolidadas avulsas e recorrentes e parcelas de compras parceladas devidas naquele ciclo. Promessas de novas compras aparecem apenas na projeção, não no total efetivamente faturado. O ciclo não define vencimento individual por cartão.
12. Se qualquer conta tiver saldo projetado insuficiente ou qualquer cartão tiver limite disponível projetado insuficiente, o sistema destaca esse risco.
13. Alterações em regras recorrentes afetam promessas futuras, sem apagar operações consolidadas já registradas.

### Exemplo de conciliação

Uma conta tem saldo realizado de R$ 1.000 e uma promessa de despesa em dinheiro de R$ 100. O saldo projetado é R$ 900, mas o saldo realizado continua em R$ 1.000. Quando a despesa ocorre por R$ 96 e a operação é marcada como liquidação completa, o saldo realizado passa a R$ 904 e a promessa daquela ocorrência é encerrada; R$ 4 é a diferença entre estimado e realizado, não outra saída prevista.

O mesmo princípio vale para o cartão: com limite disponível realizado de R$ 1.000, uma promessa de compra de R$ 100 projeta limite de R$ 900 sem alterar o limite realizado nem o total efetivamente faturado. Quando a cobrança real de R$ 96 é consolidada e encerra a promessa, o limite realizado passa a R$ 904 e a fatura efetiva do ciclo inclui R$ 96; não há mais R$ 4 de promessa para essa ocorrência. Ao pagar R$ 96 dessa fatura, o saldo da conta pagadora diminui R$ 96 e o limite disponível realizado do cartão aumenta R$ 96; o pagamento não registra uma segunda despesa.

## Totais do resumo

O resumo do ciclo deve distinguir:

- Promessas de entrada/saída e operações consolidadas que as liquidam.
- Saldo realizado e saldo projetado por conta.
- Limite disponível realizado e projetado por cartão.
- Promessas ainda não liquidadas, inclusive recorrentes.
- Compras detalhadas e compras agregadas de fatura, sem confundir o limite disponível com o valor em dívida.
- Transferências separadas de receitas/despesas.

Transferências não alteram o total consolidado entre contas. “Cofrinho” não é um tipo especial nem será importado automaticamente da anotação da planilha. Se representar um saldo separado que a pessoa queira acompanhar, deve ser cadastrado como uma conta normal; transferências para ele são movimentações entre contas.

## Pontos de integridade

- Todas as entidades persistidas usam UUIDv7 como identificador único: ciclos, contas, cartões, receitas, despesas, obrigações, pagamentos, operações financeiras e compras.
- O UUIDv7 inclui o instante de criação na parte inicial, preservando ordem temporal cronológica quando os identificadores são classificados como texto ou comparados em formato binário. Não o use como data de negócio: operações podem ser retrodatadas ou atribuídas a outro ciclo.
- IDs gerados pelo sistema devem ser únicos no cofre local. Antes de persistir um novo UUID, o sistema verifica a inexistência dele no conjunto completo de entidades; em caso de colisão, gera outro ID. Não reutilizar um ID excluído.
- IDs fornecidos por uma importação devem seguir o mesmo formato UUIDv7. Essa origem do ID não altera a regra de unicidade; o mesmo UUID não pode representar entidades diferentes.
- O armazenamento pode manter índices separados por tipo de entidade, mas não pode particionar o espaço de IDs. Um UUID gerado para uma conta não pode ser atribuído ou reutilizado para outra entidade.
- Cada ocorrência de promessa recorrente deve poder ser acompanhada sem perder a regra que a originou.
- Cada operação consolidada deve representar um evento ocorrido; uma regra recorrente nunca deve consolidar ocorrências futuras automaticamente.
- Cada compra de cartão deve estar associada a um cartão e ao ciclo mensal compartilhado em que ocorreu; parcelas futuras de uma compra consolidada ficam associadas aos respectivos ciclos de fatura.
- O pagamento de fatura deve identificar a fatura/ciclo liquidado e manter a data efetiva do pagamento para atualizar o saldo da conta no período correto.
- Compra consolidada diminui o limite disponível; pagamento consolidado de fatura aumenta o limite disponível e reduz a conta pagadora, sem registrar uma segunda despesa.
- A parte de uma promessa liquidada por uma operação consolidada não pode permanecer na projeção.
- Valores monetários devem ser tratados com precisão decimal adequada; não usar ponto flutuante binário como representação contábil.
- Alterar ou remover uma conta/cartão não deve apagar o histórico de operações já vinculadas.
