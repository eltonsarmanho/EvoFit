# garmin-connection Design

**Spec**: `.specs/features/garmin-connection/spec.md`
**Status**: Approved

## Architecture Overview

O app usa as rotas Garmin que o backend já tem. A conexão é um fluxo com segredo (função assíncrona com estado local, AD-002). A sincronização é uma função única, fora das telas, com o andamento num store Zustand que o cartão da Início e a tela "Relógio Garmin" leem.

```
tabs layout ─ useGarminAutoSync ─┐
tela relogio ─ "Sincronizar agora" ┼─> syncGarmin(userId) ─> POST /devices/sync
conexão confirmada ───────────────┘        │
                                           ├─> store de sincronização ─> cartão e tela
                                           └─> descarta cópias dos gráficos e recarrega
```

## Code Reuse Analysis

| Existente | Uso |
| --------- | --- |
| `apiClient`, `parse`, `AppApiError` | Endpoints novos, sem tratar erro do axios |
| `useIsOnline`, `isOnline`, `OfflineBanner` | Estados sem internet |
| `response_cache` (`putResponse`, `getResponse`, `deleteResponse`) | Hora da última tentativa e descarte das cópias dos gráficos |
| `readThrough(..., signal)` | As leituras dos gráficos passam o `signal`, para uma leitura cancelada não ser guardada |
| `StackHeader`, `Button`, `TextField`, `formatAge` | Tela e cartão |

## Components

| Componente | Local | Papel |
| ---------- | ----- | ----- |
| endpoints | `src/services/endpoints/garmin.ts` | `getGarminState`, `connectGarmin` (60 s), `disconnectGarmin`, `syncGarminActivities` (120 s), com Zod |
| regras e textos | `src/features/garmin/domain.ts` | Estado da conexão, quando sincronizar sozinho, mensagens, `canSendPassword` |
| sincronização | `src/features/garmin/sync.ts` | `syncGarmin(userId)`, store, `useGarminSync`, `useGarminState` |
| automática | `src/features/garmin/use-garmin-auto-sync.ts` | Montado no layout das abas: abrir o app e voltar a ele |
| conexão | `src/features/garmin/components/connect-form.tsx` | E-mail, senha e código, só em memória |
| tela | `src/features/garmin/components/garmin-screen.tsx`, `src/app/relogio.tsx` | Estados da conexão, sincronizar, desconectar |
| entradas | `src/features/garmin/components/garmin-card.tsx`, estado vazio de Treino | Abrir a tela |

## Data Models

```typescript
type GarminState = {
  has_credentials: boolean;
  is_token_valid?: boolean;
  needs_reauthentication?: boolean;
  /** Ausente: servidor antigo (sem sincronização automática). `null`: nunca sincronizou. */
  last_successful_sync?: string | null;
};
type Connection = 'disconnected' | 'connected' | 'expired';
type SyncPhase = 'idle' | 'syncing' | 'done' | 'failed' | 'no_profile';
```

## Error Handling Strategy

| Situação | Tratamento | O aluno vê |
| -------- | ---------- | ---------- |
| Conexão 400 / 429 / outros | Mensagem fixa por status (GARM-06) | Formulário mantido |
| Sincronização `success: false` | Reler o estado: só é falha com o relógio ainda conectado | "Não foi possível sincronizar o relógio.", ou o novo estado |
| Sincronização falha | Fase `failed` | "Não foi possível sincronizar o relógio." |
| Sincronização 404 | Reler o estado: conectado indica falta de perfil de aluno, senão o relógio foi removido em outro lugar | Mensagem do perfil, ou "Não conectado" |
| Sem internet | Nada é chamado | "Precisa de internet." |
| Outro aluno entrou | Resultado descartado | Nada |

## Risks & Concerns

| Concern | Location | Impact | Mitigation |
| ------- | -------- | ------ | ---------- |
| Com verificação em duas etapas, o reenvio faz um login novo no servidor, e a Garmin pode mandar outro código | backend, login Garmin | O código digitado pode ser recusado | Mesmo comportamento da web. Não há conta com verificação para testar no aparelho. A mensagem de erro permite repetir |
| A senha passa pelo servidor | `POST /devices/garmin/auth` | Exposição sem TLS | GARM-10 (só `https` fora do desenvolvimento), GARM-07 (nada guardado) |
| Leitura de gráfico em andamento guarda dados de antes da sincronização | `src/features/evolution/queries.ts` | Gráfico antigo guardado | Cancelar, apagar e invalidar, com `signal` nas leituras |
| Login não oficial da Garmin | externo | Pode parar | Registrado no spec |

## Tech Decisions

| Decision | Choice | Rationale |
| -------- | ------ | --------- |
| Andamento da sincronização | Store Zustand e função própria, sem `useMutation` | Duas telas leem, e uma só chamada por vez (GARM-12) |
| Hora da última tentativa | `response_cache`, chave `garmin:last-attempt` | Vale entre aberturas do app e é apagada com os dados do aluno (AD-004) |
| Estado da conexão | `useQuery` sem cópia no SQLite | Estado velho levaria a sincronizar sem relógio |
| Quando recarregar gráficos | Quando `saved + updated > 0` | Valores atualizados também mudam os gráficos |
| Autofill da senha da Garmin | Desligado | Evita oferecer ou salvar como a senha do EvoFit |
