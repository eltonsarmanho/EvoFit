# STATE

## Decisions

### AD-001
- **Decision**: O app se identifica somente com tokens emitidos pela API (`/api/auth/mobile/*`): access token JWT de 15 minutos e refresh token opaco rotativo. Os tokens ficam apenas no `expo-secure-store`. O app nunca envia `google_id`.
- **Reason**: A API deriva a identidade do token por middleware; o app não guarda e-mail nem senha como credencial e não duplica regra de negócio do backend.
- **Trade-off**: A renovação é reativa (acontece após um 401) e a sessão depende da rotação de refresh do backend. Perder a resposta de uma renovação obriga a entrar de novo.
- **Scope**: `src/services/api`, `src/features/auth`, toda feature que chame a API.
- **Date**: 2026-12-04
- **Status**: active

## Handoff

- **Feature**: `.specs/features/mobile-auth`
- **Phase / Task**: Specify em revisão; nada implementado
- **Completed**: scaffold Expo SDK 58 (tela de conectividade)
- **In-progress** (file:line): none
- **Next step**: Confirmar `spec.md`; depois Design e Tasks.
- **Blockers**: deploy do `backend-mobile-auth` em produção depende de autorização (o app testa contra o backend local)
- **Uncommitted files**: `.specs/`
- **Branch**: main (local, sem push)
