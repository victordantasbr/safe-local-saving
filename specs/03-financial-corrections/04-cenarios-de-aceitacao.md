# Cenários de aceitação — correção e cancelamento

## Promessas recorrentes

### Encerrar daqui para frente sem apagar histórico

- Dado aluguel recorrente de R$ 2.000 na conta A a partir do ciclo 10/2026
- E uma ocorrência anterior já consolidada e uma ocorrência futura ainda pendente
- Quando a regra for encerrada a partir do ciclo 11/2026
- Então a ocorrência 10/2026 e sua operação continuam no histórico
- E a ocorrência 11/2026 e as posteriores deixam de ser projetadas
- E nenhuma operação consolidada é cancelada automaticamente.

### Cancelar somente uma ocorrência

- Dada uma promessa recorrente ativa em vários ciclos
- Quando uma ocorrência sem operação consolidada for cancelada
- Então ela deixa de compor a projeção daquele ciclo
- E as ocorrências anteriores e posteriores continuam ativas.

### Uma ocorrência já consolidada

- Dada uma ocorrência de despesa que já foi paga no cartão
- Quando a pessoa tentar cancelar a ocorrência pela lista de promessas
- Então a interface não cancela a operação implicitamente
- E oferece abrir a operação consolidada para uma ação explícita.

## Compra e fatura de cartão

### Cancelar compra parcelada incorreta

- Dada uma compra consolidada em 10 parcelas registrada por engano
- Quando a compra for cancelada
- Então o registro original permanece visível como cancelado
- E a compra deixa de reduzir o limite disponível
- E as parcelas ainda não liquidadas deixam de compor as faturas futuras
- E nenhum pagamento de fatura é cancelado em cascata.

### Compra incluída em fatura já paga

- Dada uma compra incorreta que já foi incluída numa fatura paga
- Quando a compra for cancelada
- Então o pagamento efetivo da fatura continua reduzindo a conta pagadora
- E o cálculo do cartão mostra o crédito/pagamento a maior resultante
- E a pessoa pode cancelar o pagamento separadamente se ele também tiver sido lançado por engano.

### Devolução real após compra

- Dada uma compra real de R$ 100 no cartão
- Quando houver uma devolução real de R$ 30
- Então a compra permanece ativa por R$ 100 no histórico
- E uma operação separada de crédito de R$ 30 é registrada no ciclo efetivo do estorno
- E o limite/fatura refletem o crédito sem reescrever a compra original.

## Outras operações

### Cancelar pagamento que liquidava uma promessa

- Dada uma promessa de despesa de R$ 200 e um pagamento consolidado de R$ 200 associado a ela
- Quando o pagamento for cancelado por erro
- Então o pagamento permanece no histórico como cancelado
- E deixa de reduzir o saldo realizado
- E a promessa volta a aparecer como pendente se ainda estiver vigente.

### Corrigir operação com substituição

- Dada uma operação de R$ 120 lançada na conta ou cartão incorreto
- Quando a pessoa registrar uma correção para R$ 120 no destino correto
- Então o original fica cancelado e ligado ao substituto
- E somente o substituto afeta os saldos e totais ativos
- E a atualização de ambos ocorre atomicamente.

### Cancelar transferência

- Dada uma transferência ativa entre as contas A e B
- Quando ela for cancelada
- Então os efeitos de saída e entrada são removidos juntos
- E nenhuma das contas fica com apenas um lado da transferência.

### Cancelar pagamento de fatura

- Dado um pagamento de fatura ativo
- Quando ele for cancelado separadamente de suas compras
- Então a saída da conta pagadora deixa de ser contabilizada
- E o limite disponível/dívida do cartão é recalculado
- E as compras e parcelas da fatura continuam ativas.

### Cancelar ajuste de sincronização

- Dado um ajuste de saldo resultante de sincronização
- Quando o ajuste for cancelado
- Então somente o ajuste deixa de contribuir para o saldo
- E as operações anteriores permanecem intactas.

## Histórico e persistência

### Cancelamento auditável após recarga

- Dada uma operação cancelada com motivo e data de cancelamento
- Quando o cofre for bloqueado, reaberto e desbloqueado
- Então o estado cancelado, o motivo e os vínculos são restaurados
- E os saldos continuam excluindo a operação cancelada.

### Falha ao persistir cancelamento

- Dada uma falha ao salvar o estado cifrado após solicitar cancelamento
- Quando a operação de persistência falhar
- Então a interface mostra erro
- E não informa sucesso
- E o estado em memória não fica parcialmente cancelado.
