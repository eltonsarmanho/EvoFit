# workout-ui-tweaks Validation

**Date**: 2026-12-26
**Spec**: `.specs/features/workout-ui-tweaks/spec.md`
**Diff range**: `44ff945..HEAD` (7a94166)
**Verifier**: independent sub-agent (author ≠ verifier)
**Verdict**: FAIL

O FAIL vem de lacunas de teste. Não encontrei defeito de comportamento na leitura do código, e o responsável testou e aprovou a feature no celular.

---

## Task Completion

Não há `tasks.md`. Os commits c6fbfd8 (músculo), 745ec5e (botões do descanso), da06f6b (período) e 5fb2155 (bip) cobrem as quatro entregas, e 7a94166 registra a documentação.

---

## Spec-Anchored Acceptance Criteria

| Critério | Resultado esperado pela spec | `file:line` + asserção | Resultado |
| -------- | ---------------------------- | ---------------------- | --------- |
| WUI-01 | pílula com borda na cor de link, abaixo da prescrição, alinhada à esquerda | `tests/training/exercise-card.test.tsx:902` - `toMatchObject({ borderColor: palette.light.link, borderWidth: 2, alignSelf: 'flex-start' })` | ⚠️ Parcial: a posição "abaixo da prescrição" não é asserida (só o código, `exercise-card.tsx:246-247`) |
| WUI-02 | "Alongamento" e "Aquecimento" em cor neutra | `tests/training/exercise-card.test.tsx:909` - `borderColor).toBe(palette.light.borderStrong)` | ✅ PASS |
| WUI-03 | sem categoria, sem pílula | `tests/training/exercise-card.test.tsx:915` - `queryByLabelText(/Músculo trabalhado|^Tipo:/)).toBeNull()` | ✅ PASS |
| WUI-04 | "Músculo trabalhado: X" ou "Tipo: X" | `tests/training/exercise-card.test.tsx:902` e `:909` - busca pelo rótulo exato `Músculo trabalhado: Peito` e `Tipo: ${category}` | ✅ PASS |
| WUI-05 | tempo, "+15 s" e "Pular" na mesma linha, botões com borda e 44 pt | `tests/training/rest-timer.test.tsx:146-147` - `borderWidth: 2`, `minHeight >= 44`, e `:156` - `flexDirection: 'row'` | ✅ PASS |
| WUI-06 | fonte grande quebra a linha sem cortar texto | `tests/training/rest-timer.test.tsx:156` - `flexWrap: 'wrap'`, e `tests/ui/large-font.test.tsx:75` - nenhum `numberOfLines` | ✅ PASS |
| WUI-07 | até 2 s depois, bip ligado, toca uma vez junto com a vibração | `tests/training/use-rest-timer.test.tsx:347-348` - `beep` e `notify` uma vez, `:370` - atrasado não toca, `tests/training/rest-sound.test.ts:53` - `plays()).toBe(2)` | ✅ PASS (ver M6 sobre o segundo descanso) |
| WUI-08 | "Pular" ou sair do exercício não toca | `tests/training/use-rest-timer.test.tsx:358` (Pular), `:379` e `:390` (hook com `audible` falso e tela sem foco) | ❌ GAP: nada prova que o cartão passa `active` ao hook (M3 sobreviveu) |
| WUI-09 | falha no som mantém vibração e "Descanso concluído", sem erro | `tests/training/rest-sound.test.ts:60` - `resolves.toBeUndefined()`, `tests/training/rest-timer.test.tsx:97` - `getByText('Descanso concluído')` | ✅ PASS |
| WUI-10 | interruptor "Bip ao fim do descanso" no Perfil, ligado por padrão | `tests/training/rest-sound.test.ts:28-33` cobre só a gravação. Nenhum teste procura o interruptor no Perfil | ❌ GAP |
| WUI-11 | período é o primeiro componente, 30 dias escolhido | `tests/evolution/training-view.test.tsx:196` - `selected: true`, `:199` - período antes do título do primeiro gráfico | ✅ PASS |
| WUI-12 | troca atualiza gráfico, intensidade e semanas | `tests/evolution/training-view.test.tsx:593-599` - cabeçalhos, subtítulos e rótulo do gráfico em 90 dias | ✅ PASS |
| WUI-13 | intensidade e semanas atrás do botão, com "Mostrar menos" | `tests/evolution/training-view.test.tsx:200-210` | ✅ PASS |
| WUI-14 | categoria longa quebra dentro da pílula | Sem teste próprio. Só a guarda `tests/ui/large-font.test.tsx:75` | ⚠️ Parcial |
| WUI-15 | "+15 s" desabilitado aos 10 minutos | `tests/training/rest-timer.test.tsx:162` - `toMatchObject({ disabled: true })` | ✅ PASS |

**Status**: ❌ 11/15 cobertos por inteiro, 2 lacunas (WUI-08, WUI-10) e 2 parciais (WUI-01, WUI-14). Nenhuma lacuna de precisão da spec.

---

## Discrimination Sensor

Feito em uma worktree temporária com `node_modules` por link simbólico, removida ao fim. `git status --porcelain` ficou igual ao de antes.

| Mutação | Arquivo | Descrição | Morta? |
| ------- | ------- | --------- | ------ |
| M1 | `use-rest-timer.ts` | ignora `heard.current` | ✅ |
| M2 | `use-rest-timer.ts` | toca o bip antes da checagem dos 2 s | ✅ |
| M3 | `exercise-card.tsx` | `useRestTimer(restSeconds)` sem `active` | ❌ Sobreviveu (189 testes passam) |
| M4 | `settings-section.tsx` | o interruptor do bip não grava a escolha | ❌ Sobreviveu (190 testes passam) |
| M5 | `rest-sound.ts` | ignora a escolha desligada | ✅ |
| M6 | `rest-sound.ts` | remove `seekTo(0)` | ❌ Sobreviveu |
| M7 | `rest-sound.ts` | `playsInSilentMode: true` | ✅ |
| M8 | `exercise-card.tsx` | troca "Tipo" e "Músculo trabalhado" | ✅ |
| M9 | `text-action.tsx` | botão emoldurado sem borda | ✅ |
| M10 | `training-view.tsx` | troca de período sem efeito | ✅ |
| M11 | `settings-section.tsx` | interruptor do bip começa desligado | ❌ Sobreviveu |

**Sensor depth**: lightweight ampliado (11 mutações)
**Result**: 7/11 mortas - FAIL

---

## Interactive UAT Results

Não executada pelo Verifier. A spec registra a aprovação do responsável no celular em 2026-12-26.

---

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Código mínimo, mudanças cirúrgicas, sem escopo extra | ✅ |
| Segue os padrões do repositório (tokens, `response_cache`, escopo por aluno) | ✅ |
| Asserções batem com o resultado da spec | ✅ onde há teste |
| Cobertura por critério | ❌ ver lacunas |
| Todo teste novo aponta para um requisito | ✅ |
| Diretrizes seguidas: `CLAUDE.md` | ⚠️ uma frase imprecisa (ver observações) |

---

## Edge Cases

- [x] Categoria longa: o `Text` da pílula não tem limite de linhas (sem teste próprio, sem verificação visual pelo Verifier)
- [x] "+15 s" aos 10 minutos desabilitado

---

## Gate Check

- **Gate command**: `npm test`, `npm run typecheck`, `npm run lint`, um de cada vez
- **Result**: 3820 passed, 0 failed, 0 skipped (`npx jest -w 4`, 212 suítes). Typecheck e lint saíram com código 0
- **Test count before feature**: 3803 (calculado pelos testes adicionados no diff, não executado em `44ff945`)
- **Test count after feature**: 3820
- **Delta**: +17, nenhum teste removido
- **Instabilidade**: `npm test` falhou duas vezes antes (9 falhas, depois 1 falha com tempo de 5 s estourado em TRAIN-49), com carga da máquina em 28 por processos externos. As suítes afetadas passaram isoladas (97/97) e a suíte inteira passou com 4 workers

---

## Fix Plans

### Fix 1: interruptor do bip sem teste (WUI-10)

- **Root cause**: `tests/settings/settings-section.test.tsx` não mudou
- **Fix task**: testar o interruptor "Bip ao fim do descanso" ligado por padrão, a gravação ao tocar na linha e no `Switch`, e a leitura da escolha desligada
- **Priority**: Major

### Fix 2: sair do exercício (WUI-08)

- **Root cause**: o hook é testado, a ligação `active` no `ExerciseCard` não
- **Fix task**: no `exercise-card.test.tsx`, contar um descanso com `active={false}` e asserir que o bip não toca
- **Priority**: Major

### Fix 3: bip do segundo descanso (WUI-07)

- **Root cause**: o teste conta `play`, mas não o retorno ao início
- **Fix task**: asserir `seekTo(0)` antes de cada `play`
- **Priority**: Minor

### Fix 4: posição e quebra da pílula (WUI-01, WUI-14)

- **Fix task**: asserir a ordem prescrição antes da pílula e, com categoria longa, o texto sem limite de linhas
- **Priority**: Cosmetic

---

## Observações (sem efeito no veredito)

- `CLAUDE.md` diz que o Android segue o volume de mídia. O `expo-audio` instalado, com `playsInSilentMode: false`, também não toca no Android com o toque em silencioso ou vibrar (`AudioModule.kt:212-214`). O comportamento atende à spec, a frase é que está incompleta
- A escolha do bip fica em `response_cache`, então sair da conta pelo botão "Sair" a apaga e o bip volta ligado. A spec pede "só no aparelho, por aluno" e não diz se deve sobreviver à saída
- Ideia de melhoria: tocar uma amostra do bip ao ligar o interruptor

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| WUI-01 a WUI-07, WUI-09, WUI-11 a WUI-15 | Implemented | Verified (WUI-01 e WUI-14 com ressalva) |
| WUI-08, WUI-10 | Implemented | Needs Fix (teste) |

---

## Summary

**Overall**: ⚠️ Issues

**Spec-anchored check**: 11/15 por inteiro, 0 lacunas de precisão
**Sensor**: 7/11 mutações mortas
**Gate**: 3820 passed

**What works**: a pílula e seus rótulos, os botões emoldurados, o período no topo, as regras de quando o bip toca dentro do hook.

**Next steps**: aplicar os fixes 1 a 3 (só testes) e verificar de novo.
