# Páginas e fluxos — correção e cancelamento

Os fluxos usam as telas existentes de promessas, cartões e operações; não exigem uma nova área de navegação.

## Encerrar uma promessa recorrente

1. Na lista de receitas, despesas ou obrigações, abrir as ações da regra recorrente.
2. Escolher entre cancelar somente uma ocorrência ou encerrar a regra a partir de um ciclo.
3. Ao encerrar a regra, selecionar o ciclo efetivo; o padrão é o ciclo atual, e ele está incluído no encerramento.
4. Mostrar quantas ocorrências futuras serão removidas e quais operações consolidadas vinculadas serão preservadas.
5. Confirmar. A regra passa a exibir seu ciclo final; ocorrências passadas e operações permanecem no histórico.

Se uma ocorrência selecionada já tiver sido consolidada, oferecer acesso ao histórico da operação; não oferecer cancelamento silencioso da operação pelo formulário da promessa.

## Cancelar uma operação consolidada

1. No histórico, abrir uma operação ativa e selecionar **Cancelar lançamento**.
2. Mostrar descrição, tipo, valor, data efetiva, ciclo e referências à promessa, compra, parcela, fatura ou transferência.
3. Apresentar um resumo antes/depois do efeito nos saldos, limites, faturas e ocorrências prometidas. Destacar pagamentos que permanecerão ativos e possíveis créditos no cartão.
4. Permitir informar um motivo; solicitar confirmação explícita.
5. Marcar o lançamento como cancelado sem removê-lo. Mostrar a situação cancelada no histórico e excluir seu efeito dos valores calculados.

Para transferências, a confirmação descreve os efeitos nas contas de origem e destino como uma ação única.

## Corrigir um lançamento

1. Iniciar **Corrigir lançamento** a partir da operação ativa.
2. Exibir os dados originais e permitir cadastrar os dados corretos.
3. Na confirmação, cancelar o original e criar o substituto atomicamente.
4. Manter os dois registros relacionados no histórico: original cancelado e correção ativa.

Se a pessoa não informar a nova operação, pode cancelar somente o lançamento incorreto. Não criar automaticamente um substituto.

## Estornar uma compra real

1. Na compra ativa, selecionar **Registrar estorno/crédito** em vez de **Cancelar lançamento**.
2. Informar valor devolvido, data efetiva e ciclo do crédito; o valor pode ser parcial e não pode exceder o saldo ainda não estornado da compra.
3. Associar o crédito à compra original.
4. Atualizar o limite disponível e a fatura/projeção no ciclo do crédito, mantendo a compra original ativa e visível.

## Estados e mensagens

- Uma operação cancelada permanece consultável com rótulo **Cancelada**, motivo e data do cancelamento.
- Ações de cancelamento não aparecem para operações já canceladas; indicar como consultar ou criar uma nova correção.
- Erros de validação, persistência ou confirmação devem ser exibidos sem apresentar a ação como concluída.
- Se o cofre estiver bloqueado, os detalhes financeiros e as ações ficam indisponíveis.
