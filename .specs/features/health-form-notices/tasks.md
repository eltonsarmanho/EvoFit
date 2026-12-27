# health-form-notices Tasks

## Execution Protocol (MANDATORY -- do not skip)

Implement these tasks with the `tlc-spec-driven` skill: **activate it by name and follow its Execute flow and Critical Rules.**

---

**Design**: `design.md`
**Spec**: `spec.md`
**Status**: Approved

## Test Coverage Matrix

| Code Layer | Required Test Type | Coverage Expectation | Location Pattern | Run Command |
| ---------- | ------------------ | -------------------- | ---------------- | ----------- |
| Backend | integration | Posse, estados do convite e respostas | `tests/tenancy/*.py` (backend) | `DATABASE_URL=sqlite:// venv/bin/pytest -q` |
| App | unit, integration | Um teste por resultado de requisito | `tests/**` | `npx jest` |

## Gate Check Commands

| Gate Level | When to Use | Command |
| ---------- | ----------- | ------- |
| Backend | T1 a T3 | `DATABASE_URL=sqlite:// venv/bin/pytest -q -p no:warnings` |
| Full | T4 a T7 | `npm run typecheck && npm run lint && npm test` |

Commits locais. Nada é enviado ao GitHub nem publicado no servidor.

---

## Execution Plan

### Fase 1: servidor

```
T1 → T2 → T3
```

### Fase 2: app

```
T3 → T4 → T5 → T6 → T7
```

---

## Task Breakdown

### T1: Avisos no servidor

**What**: Tabela, migração, serviço, rotas de listar e marcar como lido, exclusão de conta.
**Where**: backend: db, api, Script
**Depends on**: None
**Requirement**: HFN-19, HFN-20, HFN-25

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate verde e commit atômico, sem push

**Tests**: integration
**Gate**: backend

### T2: Avisos criados

**What**: Aviso no envio do questionário e na troca de exercícios de um treino vigente.
**Where**: backend: api
**Depends on**: T1
**Requirement**: HFN-17, HFN-18

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate verde e commit atômico, sem push

**Tests**: integration
**Gate**: backend

### T3: Questionário do aluno no servidor

**What**: `GET` e `POST /api/student/anamnesis`.
**Where**: backend: api
**Depends on**: T2
**Requirement**: HFN-05, HFN-09, HFN-10, HFN-14, HFN-15, HFN-26, HFN-27

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate verde e commit atômico, sem push

**Tests**: integration
**Gate**: backend

### T4: Endpoints e domínio no app

**What**: Chamadas com Zod e regras puras do formulário.
**Where**: src/services, src/features/anamnesis
**Depends on**: T3
**Requirement**: HFN-05, HFN-06

**Done when**:

- [x] Os requisitos da tarefa têm teste que confere o resultado da spec
- [x] Gate verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T5: Sino e Avisos

**What**: Sino no Início, tela de avisos, estados e releitura.
**Where**: src/features/notices, src/app
**Depends on**: T4
**Requirement**: HFN-16, HFN-19, HFN-20, HFN-21, HFN-22, HFN-23, HFN-24, HFN-25

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T6: Seção no Perfil e leitura

**What**: Seção "Questionário", sem pedido com última resposta, rota.
**Where**: src/features/anamnesis, src/features/profile
**Depends on**: T5
**Requirement**: HFN-01, HFN-02, HFN-04, HFN-23

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full

### T7: Formulário em 4 passos

**What**: Passos, validação, consentimento, envio, falhas e saída.
**Where**: src/features/anamnesis
**Depends on**: T6
**Requirement**: HFN-03, HFN-06, HFN-07, HFN-08, HFN-09, HFN-10, HFN-11, HFN-12, HFN-13

**Done when**:

- [ ] Os requisitos da tarefa têm teste que confere o resultado da spec
- [ ] Gate verde e commit atômico, sem push

**Tests**: unit, integration
**Gate**: full
