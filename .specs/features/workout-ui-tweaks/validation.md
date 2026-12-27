# workout-ui-tweaks Validation

**Date**: 2026-12-26
**Spec**: `.specs/features/workout-ui-tweaks/spec.md`
**Diff range**: `44ff945..HEAD` (5114b3b)
**Iteração**: 2 de 3 (a 1ª, em 7a94166, deu FAIL por falta de testes)
**Verifier**: independent sub-agent (author ≠ verifier)
**Verdict**: PASS

As lacunas da 1ª iteração foram fechadas com testes em 5114b3b. Não encontrei defeito de comportamento, e o responsável testou e aprovou a feature no celular.

---

## Task Completion

Não há `tasks.md`. Os commits c6fbfd8 (músculo), 745ec5e (botões do descanso), da06f6b (período) e 5fb2155 (bip) cobrem as quatro entregas, e 7a94166 registra a documentação. 5114b3b (correção 1) acrescenta os testes e corrige a frase sobre o modo silencioso no `CLAUDE.md` e no comentário de `rest-sound.ts`.

---

## Spec-Anchored Acceptance Criteria

| Critério | Resultado esperado pela spec | `file:line` + asserção | Resultado |
| -------- | ---------------------------- | ---------------------- | --------- |
| WUI-01 | pílula com borda na cor de link, abaixo da prescrição, alinhada à esquerda | `tests/training/exercise-card.test.tsx:904` - `toMatchObject({ borderColor: palette.light.link, borderWidth: 2, alignSelf: 'flex-start' })`, e `:929` - prescrição antes da pílula na árvore | ✅ PASS |
| WUI-02 | "Alongamento" e "Aquecimento" em cor neutra | `tests/training/exercise-card.test.tsx:911` - `borderColor).toBe(palette.light.borderStrong)` | ✅ PASS |
| WUI-03 | sem categoria, sem pílula | `tests/training/exercise-card.test.tsx:917` - `queryByLabelText(/Músculo trabalhado|^Tipo:/)).toBeNull()` | ✅ PASS |
| WUI-04 | "Músculo trabalhado: X" ou "Tipo: X" | `tests/training/exercise-card.test.tsx:904` e `:911` - busca pelo rótulo exato `Músculo trabalhado: Peito` e `Tipo: ${category}` | ✅ PASS |
| WUI-05 | tempo, "+15 s" e "Pular" na mesma linha, botões com borda e 44 pt | `tests/training/rest-timer.test.tsx:146-147` - `borderWidth: 2`, `minHeight >= 44`, e `:156` - `flexDirection: 'row'` | ✅ PASS |
| WUI-06 | fonte grande quebra a linha sem cortar texto | `tests/training/rest-timer.test.tsx:156` - `flexWrap: 'wrap'`, e `tests/ui/large-font.test.tsx:75` - nenhum `numberOfLines` | ✅ PASS |
| WUI-07 | até 2 s depois, bip ligado, toca uma vez junto com a vibração | `tests/training/use-rest-timer.test.tsx:347-348` - `beep` e `notify` uma vez, `:370` - atrasado não toca, `tests/training/rest-sound.test.ts:53` - `plays()).toBe(2)`, e `:56` - volta ao início a cada toque | ✅ PASS |
| WUI-08 | "Pular" ou sair do exercício não toca | `tests/training/use-rest-timer.test.tsx` - Pular, `audible` falso e tela sem foco, e `tests/training/exercise-card.test.tsx:951` - `toHaveBeenCalledTimes(beeps)` com `active` falso dando 0 | ✅ PASS |
| WUI-09 | falha no som mantém vibração e "Descanso concluído", sem erro | `tests/training/rest-sound.test.ts:64` - `resolves.toBeUndefined()`, `tests/training/rest-timer.test.tsx:97` - `getByText('Descanso concluído')` | ✅ PASS |
| WUI-10 | interruptor "Bip ao fim do descanso" no Perfil, ligado por padrão | `tests/settings/settings-section.test.tsx:71` - `checked: true`, `saveSound` com `('7', false)` e `('7', true)`, escolha desligada lida, e `tests/training/rest-sound.test.ts:28` - padrão `true` | ✅ PASS |
| WUI-11 | período é o primeiro componente, 30 dias escolhido | `tests/evolution/training-view.test.tsx:196` - `selected: true`, `:199` - período antes do título do primeiro gráfico | ✅ PASS |
| WUI-12 | troca atualiza gráfico, intensidade e semanas | `tests/evolution/training-view.test.tsx:593-599` - cabeçalhos, subtítulos e rótulo do gráfico em 90 dias | ✅ PASS |
| WUI-13 | intensidade e semanas atrás do botão, com "Mostrar menos" | `tests/evolution/training-view.test.tsx:200-210` | ✅ PASS |
| WUI-14 | categoria longa quebra dentro da pílula | `tests/training/exercise-card.test.tsx:930` - `numberOfLines).toBeUndefined()` com categoria longa | ✅ PASS |
| WUI-15 | "+15 s" desabilitado aos 10 minutos | `tests/training/rest-timer.test.tsx:162` - `toMatchObject({ disabled: true })` | ✅ PASS |

**Status**: ✅ 15/15 cobertos. Nenhuma lacuna de precisão da spec.

---

## Discrimination Sensor

Feito em uma worktree temporária com `node_modules` por link simbólico, removida ao fim. `git status --porcelain` ficou igual ao de antes.

### Iteração 1 (em 7a94166)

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

### Iteração 2 (em 5114b3b)

| Mutação | Descrição | Morta? |
| ------- | --------- | ------ |
| M3 | `useRestTimer(restSeconds)` sem `active` | ✅ |
| M4 | o interruptor do bip não grava | ✅ |
| M6 | remove `seekTo(0)` | ✅ |
| M11 | estado inicial do interruptor desligado | Sobreviveu, equivalente |
| M12 | pílula acima da prescrição | ✅ |
| M13 | pílula com `numberOfLines={1}` | ✅ |

M11 só muda o quadro anterior à leitura da escolha. `readRestSound` devolve `true` por padrão e também em falha, então o estado que o aluno vê é o mesmo. Não é lacuna.

**Result**: 12/12 mutações não equivalentes mortas (M1, M2, M5 e M7 a M10 na 1ª iteração) - PASS

---

## Interactive UAT Results

Não executada pelo Verifier. A spec registra a aprovação do responsável no celular em 2026-12-26.

---

## Code Quality

| Princípio | Status |
| --------- | ------ |
| Código mínimo, mudanças cirúrgicas, sem escopo extra | ✅ |
| Segue os padrões do repositório (tokens, `response_cache`, escopo por aluno) | ✅ |
| Asserções batem com o resultado da spec | ✅ |
| Cobertura por critério | ✅ |
| Todo teste novo aponta para um requisito | ✅ |
| Diretrizes seguidas: `CLAUDE.md` | ✅ |

---

## Edge Cases

- [x] Categoria longa: o `Text` da pílula não tem limite de linhas (com teste, sem verificação visual pelo Verifier)
- [x] "+15 s" aos 10 minutos desabilitado

---

## Gate Check

- **Gate command**: `npm test`, `npm run typecheck`, `npm run lint`, um de cada vez
- **Result**: 3825 passed, 0 failed, 0 skipped (`npx jest -w 4`, 212 suítes). Typecheck e lint saíram com código 0
- **Test count before feature**: 3803 (calculado pelos testes adicionados no diff, não executado em `44ff945`)
- **Test count after feature**: 3825
- **Delta**: +22, nenhum teste removido
- **Instabilidade**: na 1ª iteração, `npm test` falhou duas vezes com carga da máquina em 28 por processos externos, e passou com 4 workers. Na 2ª não houve falha

---

## Fix Plans

Os quatro da 1ª iteração (WUI-10, WUI-08, volta ao início do bip, posição e quebra da pílula) foram aplicados em 5114b3b e verificados acima. Nenhum em aberto.

---

## Observações (sem efeito no veredito)

- A escolha do bip fica em `response_cache`, então sair da conta pelo botão "Sair" a apaga e o bip volta ligado. A spec pede "só no aparelho, por aluno" e não diz se deve sobreviver à saída
- Ideia de melhoria: tocar uma amostra do bip ao ligar o interruptor

---

## Requirement Traceability Update

| Requirement | Previous Status | New Status |
| ----------- | --------------- | ---------- |
| WUI-01 a WUI-07, WUI-09, WUI-11 a WUI-15 | Verified | Verified (sem ressalvas) |
| WUI-08, WUI-10 | Needs Fix | Verified |

---

## Summary

**Overall**: ✅ Ready

**Spec-anchored check**: 15/15, 0 lacunas de precisão
**Sensor**: 12/12 mutações não equivalentes mortas, 1 equivalente
**Gate**: 3825 passed

**What works**: os 15 critérios da spec.

**Next steps**: nenhum para o código. Push e merge dependem do pedido do responsável.
