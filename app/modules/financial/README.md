# Módulo financeiro

O módulo expõe telas sob `/finances` e mantém contas, cartões, previsões, operações e compras parceladas em uma store Pinia versionada. A store é conectada ao cofre por `useFinancialPersistence()`; ao bloquear, os dados em claro são removidos da memória.

## Regras técnicas

- `Money` armazena centavos como string inteira validada, mantendo serialização JSON exata; operações usam `bigint` e limitam o valor a centavos inteiros seguros.
- IDs persistidos são UUIDv7, únicos entre entidades e também mantidos em `usedIds` para não reutilizar identificadores desativados/removidos.
- Ciclos e recorrências são calculados com datas ISO UTC e preservam o dia-âncora mensal.
- Formulários aceitam valores no padrão brasileiro (`2.056,00`) e exibem datas como `DD/MM/AAAA`; os dados continuam normalizados em centavos e datas ISO. O CSV mantém o formato técnico documentado em seu contrato.
- O CSV é validado integralmente antes de ser aplicado. A aplicação ocorre em uma cópia do estado e só substitui a store depois de validação bem-sucedida.

## Rotas

`/finances` contém o resumo financeiro e mostra os dados somente enquanto o cofre está desbloqueado. O cadastro, desbloqueio e bloqueio do cofre ficam em `/finances/settings`, junto das configurações de ciclo. As demais rotas incluem obrigações, receitas, despesas, contas, cartões, operações e importação CSV.

Para validar:

```sh
pnpm test
pnpm test:e2e
pnpm typecheck
pnpm build
```
