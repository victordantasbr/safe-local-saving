# Requisitos — correção e cancelamento

## Objetivo

Permitir corrigir promessas recorrentes e operações consolidadas lançadas incorretamente, preservando uma trilha compreensível e recalculando saldos, limite disponível, projeções e faturas sem duplicidade.

## Vocabulário

- **Encerrar promessa:** impedir novas ocorrências a partir de um ciclo escolhido. Não apaga ocorrências passadas nem operações já consolidadas.
- **Cancelar operação:** marcar um registro consolidado como cancelado por erro de lançamento. O registro continua no histórico, mas deixa de contribuir para cálculos.
- **Estorno/crédito real:** nova operação que representa devolução, crédito ou reversão que realmente ocorreu. Não cancela a compra original.
- **Corrigir operação:** cancelar o registro incorreto e, quando necessário, criar um novo registro correto ligado ao anterior.

## Requisitos funcionais

1. Permitir encerrar uma promessa recorrente a partir de um ciclo selecionado, inclusive esse ciclo. Ocorrências anteriores e operações consolidadas permanecem intactas.
2. Permitir cancelar uma ocorrência prometida ainda não consolidada sem encerrar toda a recorrência.
3. Encerrar uma promessa nunca cancela automaticamente operações consolidadas vinculadas a ocorrências anteriores ou futuras.
4. Permitir cancelar logicamente qualquer operação consolidada: recebimento, pagamento em conta, compra no cartão, pagamento de fatura, transferência ou ajuste de sincronização.
5. Permitir cancelar uma compra parcelada consolidada como uma única compra. As parcelas ainda não cobradas deixam de compor projeções de fatura; o registro e a distribuição original de parcelas permanecem consultáveis.
6. Exigir confirmação antes de cancelar operação consolidada. Mostrar os efeitos previstos sobre saldo da conta, limite disponível, faturas, promessas liquidadas e operações relacionadas.
7. Preservar no histórico o registro cancelado, sua data, ciclo, valor e vínculos originais. Registrar data/hora do cancelamento e permitir informar um motivo.
8. Recalcular projeções e saldos considerando somente operações não canceladas. Uma operação cancelada que liquidava uma promessa deixa de liquidá-la; a ocorrência volta a ficar pendente, salvo se a própria promessa tiver sido encerrada.
9. Não cancelar automaticamente operações relacionadas. Por exemplo, cancelar uma compra não cancela o pagamento da fatura que a incluiu; cancelar uma transferência ou um pagamento de fatura é uma ação separada, com confirmação própria.
10. Oferecer a correção de dados incorretos pelo fluxo cancelar e registrar a operação correta, mantendo o vínculo entre o registro substituído e o substituto.
11. Tratar um estorno real como uma nova operação de crédito no cartão, ligada à compra original quando conhecida. O estorno não apaga nem cancela a compra.
12. Aplicar cancelamento e correção de forma atômica na store e na persistência cifrada. Falha deve preservar o estado anterior e apresentar erro explícito.
13. Incluir registros cancelados no histórico com indicação visual e filtro, excluindo-os dos totais ativos e das projeções.

## Escopo

- Regras recorrentes de promessas de receita e despesa, inclusive despesas prometidas em cartão.
- Ocorrências avulsas de promessas ainda não consolidadas.
- Operações consolidadas de contas, cartões, faturas, transferências e ajustes.
- Compras parceladas como uma entidade com parcelas futuras.
- Estornos/créditos reais de compras de cartão.

## Fora do escopo

- Apagar fisicamente registros consolidados ou reutilizar seus identificadores.
- Cancelar automaticamente uma compra real por ela ter sido devolvida; a devolução é registrada como estorno.
- Alterar a operação original in-place para corrigir valor, data, conta, cartão ou ciclo.
- Exclusão de contas/cartões e políticas de retenção do cofre.
- Estorno bancário/cartão automático, integração com instituições financeiras ou comprovação externa do evento.
