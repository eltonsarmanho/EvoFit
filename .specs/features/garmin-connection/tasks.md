# garmin-connection Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: activate it by name and follow its Execute flow and Critical Rules. If the skill cannot be activated, STOP and tell the user.

---

**Design**: `.specs/features/garmin-connection/design.md`
**Status**: In Progress

## Test Coverage Matrix

> Guidelines: `CLAUDE.md` (testes derivam dos critérios de aceite), `jest.config.js`, amostras em `tests/`.

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Endpoints | unit | Método, caminho, corpo, tempo limite e resposta inválida | `tests/garmin/*.test.ts` | `npm test` |
| Domínio e sincronização | unit | Todos os ramos, 1:1 com os critérios | `tests/garmin/*.test.ts(x)` | `npm test` |
| Telas e rotas | integration | Estados, mensagens literais, falhas | `tests/garmin/*.test.tsx` | `npm test` |
| Documentação | none | - | - | - |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Build | Em toda tarefa | `npm run typecheck && npm run lint && npm test` |

## Execution Plan

### Phase 1: Conexão e sincronização

```
T1 → T2 → T3 → T4 → T5 → T6 → T7 → T8
```

## Task Breakdown

### T1: Endpoints Garmin

**What**: Chamadas tipadas de estado, conexão, desconexão e sincronização.
**Where**: `src/services/endpoints/garmin.ts`
**Depends on**: None
**Requirement**: GARM-01, GARM-03, GARM-04
**Done when**:

- [x] Caminhos, corpos e tempos limite conferidos em teste
- [x] Gate passa

**Tests**: unit
**Gate**: build
**Commit**: `feat(garmin): add the watch endpoints`

### T2: Regras e textos

**What**: Estado da conexão, regra da sincronização automática, mensagens e `canSendPassword`.
**Where**: `src/features/garmin/domain.ts`
**Depends on**: T1
**Requirement**: GARM-01, GARM-06, GARM-10, GARM-11, GARM-13
**Done when**:

- [x] Cada ramo e o limite de 1 hora testados
- [x] Gate passa

**Tests**: unit
**Gate**: build
**Commit**: `feat(garmin): add the connection and sync rules`

### T3: Sincronização

**What**: `syncGarmin` com uma chamada por vez, descarte por troca de aluno e recarga dos gráficos.
**Where**: `src/features/garmin/sync.ts`
**Depends on**: T2
**Requirement**: GARM-12, GARM-13, GARM-14, GARM-15, GARM-16
**Done when**:

- [x] Sucesso, falha, 404 e troca de aluno testados
- [x] Gate passa

**Tests**: unit
**Gate**: build
**Commit**: `feat(garmin): sync the watch activities`

### T4: Sincronização automática

**What**: Hook montado no layout das abas, ao abrir o app e ao voltar a ele.
**Where**: `src/features/garmin/use-garmin-auto-sync.ts`
**Depends on**: T3
**Requirement**: GARM-11, GARM-17
**Done when**:

- [ ] Intervalo, servidor antigo, sem internet e retorno ao app testados
- [ ] Gate passa

**Tests**: unit
**Gate**: build
**Commit**: `feat(garmin): sync on open at most once an hour`

### T5: Formulário de conexão

**What**: E-mail, senha e código, com as mensagens e sem guardar segredo.
**Where**: `src/features/garmin/components/connect-form.tsx`
**Depends on**: T4
**Requirement**: GARM-02, GARM-03, GARM-04, GARM-06, GARM-07, GARM-09
**Done when**:

- [ ] Uma só chamada por toque, código de verificação e erros testados
- [ ] Gate passa

**Tests**: integration
**Gate**: build
**Commit**: `feat(garmin): add the watch connection form`

### T6: Tela "Relógio Garmin"

**What**: Estados da conexão, sincronizar agora, desconectar com confirmação e a rota.
**Where**: `src/features/garmin/components/garmin-screen.tsx`
**Depends on**: T5
**Requirement**: GARM-01, GARM-05, GARM-08, GARM-09, GARM-10, GARM-12, GARM-13, GARM-14
**Done when**:

- [ ] Estados, mensagens e casos de borda testados
- [ ] Rota `relogio` protegida pela sessão
- [ ] Gate passa

**Tests**: integration
**Gate**: build
**Commit**: `feat(garmin): add the watch screen`

### T7: Entradas para a tela

**What**: Cartão na Início e botão no estado vazio de Treino na Evolução.
**Where**: `src/features/garmin/components/garmin-card.tsx`
**Depends on**: T6
**Requirement**: GARM-12, GARM-14
**Done when**:

- [ ] Textos do cartão por estado e navegação testados
- [ ] Gate passa

**Tests**: integration
**Gate**: build
**Commit**: `feat(garmin): open the watch screen from home and evolution`

### T8: Documentação

**What**: Atualizar a regra "conectar pela web" e registrar a decisão e o handoff.
**Where**: `CLAUDE.md`
**Depends on**: T7
**Requirement**: GARM-01
**Done when**:

- [ ] `CLAUDE.md` e `.specs/STATE.md` descrevem o que foi construído
- [ ] Gate passa

**Tests**: none
**Gate**: build
**Commit**: `docs(garmin): record how the watch connection works`

## Diagram-Definition Cross-Check

| Task | Depends On | Diagram | Status |
| ---- | ---------- | ------- | ------ |
| T2 | T1 | T1 → T2 | ✅ |
| T3 | T2 | T2 → T3 | ✅ |
| T4 | T3 | T3 → T4 | ✅ |
| T5 | T4 | T4 → T5 | ✅ |
| T6 | T5 | T5 → T6 | ✅ |
| T7 | T6 | T6 → T7 | ✅ |
| T8 | T7 | T7 → T8 | ✅ |
