# hardening Tasks

Premissas da spec aprovadas em 2026-12-07. O responsável já gerou o APK e o testou no Android (HARD-01). Os códigos T01 a T15 são os do `accessibility-plan.md`. O roteiro em aparelho (T00) é do responsável.

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Guardas de repositório e de build | unit | Um teste por critério | `tests/build-guards.test.ts` | `npx jest tests/build-guards.test.ts` |
| Componentes e tokens | component | Texto, estilo, papel e nome por critério | `tests/ui`, `tests/training` | `npm test` |
| Rotas | integration | Sem internet e erro inesperado | `tests/routes` | `npx jest tests/routes` |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| full | Fim de cada task | `npm run typecheck && npm run lint && npm test` |

## Execution Plan

### Fase 1: Instalar e não quebrar

```
T1
T2
```

### Fase 2: Acessibilidade

```
T3 → T5 → T6
T3 → T7
T4
```

### Fase 3: Sem internet e ponta a ponta

```
T8
T9
```

## Task Breakdown

### T1: O build recusa endereço sem https, e guardas contra segredo e log
**Requirement**: HARD-02, HARD-03, HARD-05
**Depends on**: None
**Done when**: o build de homologação ou produção falha com o nome da variável, e os testes de guarda passam
**Tests**: unit
**Gate**: full

### T2: Tela de erro inesperado
**Requirement**: HARD-04
**Depends on**: None
**Done when**: um erro de tela mostra "Algo deu errado." com "Tentar de novo", sem apagar rascunho nem fila
**Tests**: unit
**Gate**: full

### T3: Contraste dos tokens e controles visíveis (T01, T02)
**Requirement**: HARD-08
**Depends on**: None
**Done when**: o teste de contraste passa nos dois temas e a caixa de série mostra o número
**Tests**: unit
**Gate**: full

### T4: Descanso, foco no treino e confirmação de descartar (T04, T05, T06)
**Requirement**: HARD-07
**Depends on**: None
**Done when**: dois anúncios por descanso, foco no próximo exercício e nada some sem confirmar
**Tests**: unit
**Gate**: full

### T5: Alvos de toque, nomes, estados e formulários (T07, T08, T11)
**Requirement**: HARD-07, HARD-09
**Depends on**: T3
**Done when**: toda ação declara o tamanho mínimo da plataforma e tem nome único
**Tests**: unit
**Gate**: full

### T6: Fonte grande (T09, T10)
**Requirement**: HARD-06
**Depends on**: T5
**Done when**: nada corta texto e as telas de estado rolam
**Tests**: unit
**Gate**: full

### T7: Gráficos sem depender de cor e acabamentos (T12, T14, T15)
**Requirement**: HARD-08
**Depends on**: T3
**Done when**: legenda distingue traço, segmentos separados e movimento reduzido respeitado
**Tests**: unit
**Gate**: full

### T8: Abas sem internet e envio ao reconectar
**Requirement**: HARD-10, HARD-11
**Depends on**: None
**Done when**: cada aba tem teste sem internet sem indicador infinito
**Tests**: unit
**Gate**: full

### T9: Roteiro Maestro e README
**Requirement**: HARD-13, HARD-14
**Depends on**: None
**Done when**: o roteiro cobre os cinco passos e o README ensina instalar, rodar, testar e gerar o build
**Tests**: none (roteiro de aparelho e documentação)
**Gate**: full
