# Plano de execução do módulo financeiro

## Objetivo

Implementar o modulo financeiro em entregas incrementais, reutilizando o cofre `safe-storage` existente e encerrando cada entrega com codigo integrado, testes unitarios e testes e2e relevantes.

## Representação monetária obrigatória

- Todos os valores financeiros devem usar um tipo específico `Money`, nunca `number` ou `float` da linguagem.
- A representação interna deve guardar exatamente a quantidade de centavos em uma unidade inteira segura, preferencialmente `bigint`, com precisão fixa de duas casas decimais.
- A moeda deve ser associada ao tipo ou ao módulo como BRL, evitando que operações combinem moedas diferentes.
- Operações aritméticas devem ser feitas por funções que recebem e retornam `Money`, com validação de overflow e precisão.
- Nunca converter o valor monetário para `number` para cálculo, comparação, soma, arredondamento, projeção ou distribuição de parcelas.
- A entrada de formulário e de CSV deve ser convertida para `Money` por um parser decimal explícito; o valor exibido deve ser formatado somente na camada de apresentação.
- O estado persistido no cofre deve salvar `Money` sem perder precisão, usando uma representação serializável compatível, como texto decimal exato ou centavos em `bigint` com serialização controlada.
- Se `bigint` não puder ser usado diretamente no formato persistido, representar os centavos como string decimal validada e reconstruir `Money` ao hidratar o estado.

## Ordem das entregas

1. Fundacao tecnica e modelo persistido.
2. Identificadores, dinheiro decimal, ciclos e recorrencias.
3. Operacoes financeiras e conciliacao.
4. Store e persistencia cifrada no cofre.
5. Cadastros de contas e cartões.
6. Receitas e despesas previstas.
7. Pagamentos, compras parceladas e faturas.
8. Tela de resumo e navegacao por ciclos.
9. Telas de consulta e operacoes.
10. Importacao CSV.
11. Integracao, estados vazios, regressao e documentacao.

## Paralelização e grafo de dependências

As entregas abaixo dependem das interfaces e tipos estabilizados pelas entregas anteriores. A execução em paralelo deve ser feita por áreas diferentes do código, com integrações frequentes na store financeira para evitar divergência de modelo.

```mermaid
flowchart TD
  E1[1. Fundação técnica] --> E2[2. Modelo, UUIDv7, Money, ciclos]

  E2 --> E3[3. Operações e conciliação]
  E2 --> E4[4. Persistência cifrada]
  E2 --> E10[10. Importação CSV]

  E3 --> E5[5. Contas e cartões]
  E4 --> E5

  E5 --> E6[6. Receitas e despesas]
  E3 --> E6
  E4 --> E6

  E5 --> E7[7. Obrigações, pagamentos e cartões]
  E6 --> E7
  E3 --> E7

  E6 --> E8[8. Resumo e ciclos]
  E7 --> E8

  E3 --> E9[9. Operações e estados vazios]
  E4 --> E9
  E7 --> E9

  E5 --> E10
  E7 --> E10
  E4 --> E10

  E8 --> E11[11. Integração final]
  E9 --> E11
  E10 --> E11
  E1 --> E11
  E2 --> E11
  E3 --> E11
  E4 --> E11
  E5 --> E11
  E6 --> E11
  E7 --> E11
```

### Onde pode haver paralelismo real

| Fase | Execução serial | Entregas paralelizáveis | Subagentes recomendados |
|---|---|---|---|
| Fundacional | Entrega 1 completa primeiro | Nenhuma | 1 |
| Núcleo | Entrega 2 completa antes do domínio financeiro paralelo | Nenhuma dentro da entrega 2 | 1 |
| Núcleo paralelo | Entrega 2 concluída | Entregas 3 e 4 | Até 2 |
| Fluxos principais | Entrega 2 concluída e interfaces do domínio estabilizadas | Entregas 5 e 10 podem começar juntas; manter contrato da store comum | Até 2 |
| Cadastros e previstas | Entregas 3, 4 e 5 concluídas | Entrega 6 | 1 |
| Operações avançadas | Entregas 5 e 6 concluídas | Entrega 7 | 1 |
| Consultas | Entrega 7 concluída | Entregas 8 e 9 podem avançar juntas | Até 2 |
| Importação | Entregas 2, 4, 5 e 7 concluídas | Entrega 10 pode ter sido iniciada antes, mas só será integrada após o contrato final | 1 |
| Fechamento | Todas as entregas concluídas | Entrega 11 deve ser integrada por um responsável único | 1 |

### Composição de subagentes por ondas

1. **Onda 1:** 1 subagente executa a entrega 1 e passa os módulos, comandos e estrutura às demais ondas.
2. **Onda 2:** 1 subagente implementa a entrega 2; até que o tipo `Money`, UUIDv7, ciclos e contratos do domínio estejam estáveis, não iniciar entregas dependentes.
3. **Onda 3:** até 2 subagentes trabalham em paralelo:
   - Subagente A: entrega 3, operações e conciliação.
   - Subagente B: entrega 4, persistência cifrada e hidratação.
4. **Onda 4:** até 3 subagentes podem trabalhar em paralelo depois que os contratos 2, 3 e 4 forem aprovados:
   - Subagente A: entrega 5, contas e cartões.
   - Subagente B: entrega 6, receitas e despesas.
   - Subagente C: entrega 10, parser e validação CSV.

   A entrega 6 só começa depois da entrega 5 no diagrama completo, mas pode ter protótipos e testes puros preparados enquanto a entrega 5 avança. Integração real aguarda a entrega 5.
5. **Onda 5:** até 2 subagentes trabalham em paralelo:
   - Subagente A: entrega 7, obrigações, pagamentos e faturas.
   - Subagente B: entrega 9, histórico e estados vazios.

   A entrega 9 pode usar contratos estáveis mesmo antes da tela completa da entrega 7, mas depende das operações persistidas.
6. **Onda 6:** 1 subagente executa a entrega 8 após o resumo dos dados entregues pelas entregas 6 e 7. Outro subagente continua qualquer ajuste da entrega 10.
7. **Onda 7:** 1 responsável único executa a entrega 11, integra todas as mudanças, resolve conflitos e roda toda a validação.

### Limites recomendados

- Máximo prático inicial: **3 subagentes simultâneos**, evitando conflito em arquivos de store, tipos e rotas.
- Pode aumentar para **4 subagentes** somente depois da entrega 2, dividindo trabalho por módulo e fixtures isoladas.
- Nenhum subagente deve alterar sozinho os contratos compartilhados de domínio, store ou persistência sem o responsável da integração aprovar o merge.
- A entrega 11 não deve ser dividida em integração paralela: ela exige uma visão única dos conflitos, regressões e testes finais.

## Entrega 1 - Fundacao tecnica

### Tarefas

- Criar a estrutura do modulo financeiro em `app/modules/financial/`.
- Registrar rotas em `app/pages/finances/` para todas as paginas do spec.
- Criar uma store Pinia financeira com estado inicial versionado.
- Ajustar o Vitest para incluir `app/**/*.spec.ts` e manter a exclusao dos testes e2e.
- Ajustar o Playwright para localizar os testes e2e de `safe-storage` e `financial`.
- Criar fixtures compartilhadas de dados financeiros para testes unitarios.
- Definir o tipo `Money` em BRL, com centavos exatos e sem ponto flutuante binario.
- Definir os limites, validacoes e a serializacao persistida de `Money`.

### Testes

- Unitarios: metadata da configuracao do modulo, estado inicial da store, restauracao de estado e limites do payload.
- E2E: abrir `/finances` e confirmar a navegacao basica das rotas planejadas.

### Criterio de pronto

- Projeto compila e os novos comandos de teste sao descobertos.
- Todas as rotas existem sem quebrar o exemplo atual do cofre.

## Entrega 2 - Modelo, UUIDv7, ciclos e recorrencias

### Tarefas

- Implementar tipos para ciclo, conta, cartao, receita, despesa, obrigacao, pagamento, operacao, compra e ajuste.
- Garantir que todo campo de valor de receita, despesa, obrigação, pagamento, operação, saldo e parcela use o tipo `Money`.
- Implementar geracao de UUIDv7 e validacao estrita.
- Verificar colisao em todas as entidades persistidas antes de gerar ou aceitar um ID.
- Implementar calendario de ciclos: semanal, quinzenal, mensal, bimestral, trimestral, semestral e anual.
- Preservar a ancora original de dia 31 em ciclos mensais ou maiores.
- Implementar geracao de previsoes recorrentes por ciclo.
- Implementar manutencao das regras ao alterar ou remover recorrencias sem apagar operacoes ja registradas.
- Implementar funcoes puras de soma, diferença, comparação, divisão e distribuição de parcelas usando exclusivamente `Money`.
- Definir operações proibidas com `number` e testar tentativas de construção ou cálculo fora de duas casas decimais.

### Testes unitarios

- UUIDv7 valido, invalido, duplicado e colisao.
- Todas as periodicidades e navegacao por ciclos passados/futuros.
- Dia 31 em fevereiro e retorno ao dia 31.
- Mudanca de periodo apenas em ciclos futuros.
- Distribuicao exata de centavos em parcelas.
- Datas da operacao separadas do ciclo atribuido.
- Conversão decimal em `Money`, soma e diferença sem perda de precisão.
- Rejeição de valores com mais de duas casas decimais ou representação não decimal valida.
- Overflow, underflow e serialização/hidratação do tipo `Money`.

### Testes e2e

- Configurar data inicial e periodicidade em `/finances/settings`.
- Navegar para ciclos futuros e confirmar que permanecem indicados como estimativas.

### Criterio de pronto

- Funcoes de calendario e modelo possuem cobertura de casos extremos.
- Nenhuma entidade persistida aceita ID que nao seja UUIDv7 ou UUID ja utilizado.

## Entrega 3 - Operacoes financeiras e conciliacao

### Tarefas

- Implementar calculo de saldo efetivo e projetado de contas.
- Implementar obrigacao projetada de cartões.
- Implementar recebimentos, pagamentos, compras, transferencias e sincronizacoes.
- Implementar conciliacao de previsao liquidada com operacao efetiva.
- Implementar pagamento parcial e liquidados em partes.
- Implementar pagamento integral de fatura sem duplicar compras.
- Criar operacao de ajuste pela diferenca entre saldo projetado e saldo observado.
- Garantir que transferencias nao entrem em receitas ou despesas.

### Testes unitarios

- Saldo atual a partir de operacoes efetivas e ajuste.
- Projetado com receitas e obrigacoes futuras.
- Previsto em cartao sem reducao imediata da conta.
- Liquidacao parcial, multipla e integral.
- Compra em cartao conciliada sem contabilizacao duplicada.
- Fatura integral reduz conta e obrigacao igualmente.
- Transferencia entre contas sem alterar total consolidado.
- Saldo negativo por conta e por ciclo.

### Testes e2e

- Registrar recebimento e confirmar entrada e saldo da conta.
- Registrar pagamento em dinheiro e em cartao.
- Executar transferencia e sincronizacao de saldo.
- Verificar que total consolidado nao muda apos transferencia.

### Criterio de pronto

- O saldo e a obrigacao passam pelos cenarios de conciliacao sem duplicidade.
- Operacoes podem usar data passada e ciclo separado.

## Entrega 4 - Integracao com o cofre

### Tarefas

- Conectar a store financeira ao `useSafeStorage()` de forma semelhante ao modulo de notas.
- Suspender commits durante hidratacao e bloqueio.
- Persistir toda a entidade financeira em um unico estado versionado no envelope cifrado.
- Limpar o estado financeiro em claro ao bloquear.
- Preservar pendencias de gravacao e exibir erros de quota ou cifragem.
- Garantir que operacoes nao sejam persistidas em claro fora do envelope.

### Testes unitarios

- Hidratacao, substituicao de estado e subscribe sem gravacao durante hidratacao.
- Bloqueio limpa dados da store.
- Estado versionado valida ou rejeita dados restaurados.

### Testes e2e

- Criar cofre, registrar dados financeiros, recarregar e desbloquear.
- Bloquear e confirmar que a informacao financeira saiu da tela e da store.
- Confirmar que dados sao gravados no envelope cifrado e nao em texto claro no localStorage.

### Criterio de pronto

- O fluxo financeiro bloqueia/desbloqueia sem vazamento em claro.
- Dados persistidos continuam inteiros apos recarga.

## Entrega 5 - Contas e cartões

### Tarefas

- Implementar cadastro, edicao e desativacao de contas.
- Implementar cadastro e edicao de cartões.
- Nao cadastrar fechamento ou vencimento de cartao.
- Impedir exclusao quando houver operacoes vinculadas; permitir desativacao.
- Implementar telas `/finances/accounts` e `/finances/cards`.
- Implementar sincronizacao de saldo de conta ou cartao.

### Testes unitarios

- Criacao e edicao sem alterar historico.
- Desativacao preserva operacoes.
- Saldos por conta e obracao por cartao.
- Ajuste de sincronizacao gera diferenca correta.

### Testes e2e

- Criar duas contas e dois cartões.
- Sincronizar o saldo observado de uma conta.
- Confirmar que desativar entidade nao apaga historico.

### Criterio de pronto

- Contas e cartões podem ser usados pelos fluxos posteriores sem perda de historico.

## Entrega 6 - Receitas e despesas

### Tarefas

- Implementar receitas recorrentes e avulsas em `/finances/income`.
- Implementar despesas recorrentes e avulsas em `/finances/expenses`.
- Permitir meio preferido independente da recorrencia.
- Registrar recebimento efetivo em conta.
- Registrar pagamento efetivo em conta ou compra efetiva em cartao.
- Conciliar pagamento com previsao sem duplicar.

### Testes unitarios

- Recorrencia por ciclo, ocorrencia avulsa e frequencia invalidada.
- Recebimento parcial ou diferente da previsao.
- Despesa em dinheiro gera saida.
- Despesa em cartao gera compra e obrigacao.
- Conciliacao evita soma duplicada.
- Alteracao futura nao apaga operacoes registradas.

### Testes e2e

- Criar receita recorrente e registrar recebimento parcial.
- Criar despesa recorrente em dinheiro e em cartao.
- Pagar uma despesa e confirmar a conciliacao no resumo.

### Criterio de pronto

- Todas as variacoes de receita e despesa ficam visiveis no ciclo correto.

## Entrega 7 - Obrigações, pagamentos e cartões

### Tarefas

- Implementar `/finances/payables` com filtros por ciclo, estado, conta e cartao.
- Permitir pagamento parcial e multiplos pagamentos de uma obrigacao.
- Implementar compra avulsa e parcelada em todos os cartões.
- Distribuir parcelas pelos ciclos selecionados.
- Permitir importar parcelas ja pagas.
- Implementar compra agregada `Fatura`.
- Implementar pagamento integral da fatura separado do pagamento de obrigacao comum.

### Testes unitarios

- Estados pendente, parcial e paga.
- Soma de pagamentos nao excede o valor estimado.
- Parcelas consecutivas e distribuicao dos centavos.
- Parcelas pagas alteram o ciclo da proxima parcela.
- Pagamento de fatura aceita somente valor integral.
- Compra agregada `Fatura` permanece associada ao cartao e ciclo.

### Testes e2e

- Pagar parcialmente uma obrigacao duas vezes.
- Criar compra parcelada e navegar pelas parcelas.
- Pagar uma fatura integral e conferir saldo da conta e do cartao.

### Criterio de pronto

- O fluxo mostra corretamente pendente, parcial e pago.
- Nenhum pagamento de cartao ou fatura duplica operacao.

## Entrega 8 - Resumo e ciclos

### Tarefas

- Implementar `/finances` com seletor e carrossel de ciclos.
- Mostrar entradas previstas, entradas recebidas, obrigacoes, pagamentos e pendencias.
- Mostrar saldo projetado por conta e obrigacao por cartao.
- Destacar saldo negativo e indicar conta, ciclo e contribuidores.
- Implementar `/finances/cycles` e navegacao ilimitada de ciclos futuros.
- Marcar claramente valores futuros como estimativas.
- Implementar `/finances/settings`.

### Testes unitarios

- Totais previstos x realizados.
- Transferencias excluidas dos totais consolidados.
- Ordenacao dos contribuidores de saldo negativo.
- Geracao de ciclos anteriores, atuais e futuros.

### Testes e2e

- Navegar entre ciclos e confirmar os totais.
- Produzir projeção negativa e validar o alerta.
- Confirmar que alterar configuracao recalcula ciclos futuros sem alterar passados consolidados.

### Criterio de pronto

- O resumo responde entradas, saidas, saldo disponivel e riscos em um ciclo.

## Entrega 9 - Operações e estados vazios

### Tarefas

- Implementar `/finances/operations` como historico cronologico.
- Permitir filtros por tipo, conta, cartao e ciclo.
- Implementar estados vazios de conta, receita, despesa, ciclos e saldo sincronizado.
- Oferecer acoes iniciais para sincronizar saldo e cadastrar entidades.
- Exibir pendencias, erros e estados de salvamento do cofre sem perder contexto.

### Testes unitarios

- Ordenacao cronologica independente do ciclo.
- Filtros compostos do historico.
- Estados vazios e mensagens por contexto.

### Testes e2e

- Consultar historico apos movimentos mistos.
- Executar um cofre vazio e confirmar os atalhos de configuracao.
- Confirmar que operacao retrodatada aparece pela data efetiva e no ciclo escolhido.

### Criterio de pronto

- Historico e estados vazios orientam a pessoa sem dados ficticios ou opcoes nao implementadas.

## Entrega 10 - Importacao CSV

### Tarefas

- Implementar parser UTF-8 com BOM opcional e delimitador `,`.
- Validar o cabeçalho exato e cada tipo de linha.
- Validar UUIDv7 fornecido e duplicidade no arquivo ou no cofre.
- Validar referencias, contas, cartões, ciclos, datas, valores, parcelas e campos obrigatorios.
- Converter todos os campos de valor do CSV para `Money` antes de validação financeira e persistência.
- Mostrar previa e todos os erros com linha e coluna antes da confirmacao.
- Implementar importacao atomica: recusar o arquivo inteiro diante de erro impeditivo.
- Distribuir parcelas e converter C/D conforme o contrato.
- Bloquear reimportacao pelo ID persistido.

### Testes unitarios

- BOM, virgulas e aspas escapadas.
- Valores, datas e frequencias invalidos.
- Campos obrigatorios por tipo.
- UUIDv7, referencias e duplicidade.
- Contas/cartões/ciclos inexistentes.
- Parcelas, parcelas pagas e sobra de centavos.
- Conversao C/D e compra agregada `Fatura`.
- Reimportacao e linhas sem ID.

### Testes e2e

- Importar um arquivo valido e confirmar previa e dados persistidos.
- Rejeitar arquivo com uma linha invalida sem alterar o cofre.
- Tentar reimportar ID existente e mostrar recusa.
- Corrigir erro apontado por linha/coluna e importar novamente.

### Criterio de pronto

- Importacao atomica, previa completa e erros localizados.
- Nenhum dado parcial permanece apos validacao ou importacao falhar.

## Entrega 11 - Integracao final

### Tarefas

- Revisar navegacao, responsividade e acessibilidade basica.
- Revisar persistencia, bloqueio e performance de ciclos futuros.
- Corrigir inconsistencias encontradas nos testes e nos fluxos manuais.
- Atualizar README da aplicacao e indice de modulos com o modulo financeiro.
- Confirmar que o cofre atual continua funcionando sem alteracoes regressivas.
- Executar todos os testes unitarios, e2e, typecheck e build.

### Testes unitarios

- Regressao dos modulos e stores existentes.
- Contratos publicos do modulo financeiro.
- Casos integrados de calculo de ciclo e operacoes.

### Testes e2e

- Fluxo completo: configurar ciclo, cadastrar contas/cartões, criar previsoes, pagar, sincronizar e revisar resumo.
- Fluxo completo: importar CSV valido e consultar receitas, despesas e cartões.
- Fluxo completo com cofre bloqueado/desbloqueado.
- Regressao do cofre de notas existente.

### Criterio de pronto

- Todos os comandos passam:
  - `pnpm test`
  - `pnpm test:e2e`
  - `pnpm typecheck`
  - `pnpm build`
- Nenhum requisito do escopo inicial foi perdido ou implementado fora do escopo.

## Cobertura minima por entrega

Cada entrega deve conter pelo menos:

- Testes unitarios para calculo ou validacao propria da entrega.
- Testes unitarios para entradas invalidas e casos extremos.
- Um ou mais fluxos e2e que atravessem a interface da entrega.
- Persistencia ou conciliacao testada sempre que houver alteracao de estado.
- Regressao do cofre seguro ao integrar dados persistidos.

## Estrategia de implementacao

- Comecar pelas funcoes puras de dominio e ciclos.
- Conectar o dominio a uma store Pinia antes das telas complexas.
- Construir telas CRUD simples antes do resumo e da importacao.
- Adiar polimento visual ate o modelo de dados e a conciliacao estarem validados.
- Nao implementar alerta de vencimento, categorias, metas, investimentos ou sincronizacao entre dispositivos.
