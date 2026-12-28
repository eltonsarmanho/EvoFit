# evolution-insights Validation

**Verdict**: FAIL (terceira e última rodada, falta uma correção de uma linha)
**Data**: 2026-12-27
**Spec**: `.specs/features/evolution-insights/spec.md` (EVI-05..23, com EVI-14 e EVI-22 emendados, e as emendas em ECL-01, ECL-02 e ECL-06)
**Faixa do diff**: `7510c1f..461f956`
**Verifier**: sub-agente independente (autor != verificador). Sondas e sensor numa cópia descartável fora do repositório, já removida, sem `git stash`. `git status --porcelain` igual antes e depois.

Resumo: as duas lacunas da segunda rodada fecharam (mesma origem e mesmo dia) e os sete mutantes vivos morreram. Sobra um caso de EVI-22: uma leitura do servidor guardada na memória é datada como de hoje. É a terceira rodada, então a decisão de corrigir ou aceitar vai para o responsável.


**Depois do relatório (autor, não o Verifier)**: a lacuna abaixo foi corrigida em 36f4d01 (`readDay` usa o `fetchedAt`, e um período lido num dia posterior pede os 90 dias de novo), com dois testes em `tests/evolution/training-view.test.tsx` (`TrainingView kept open across days`). Gate: typecheck, lint e 3886 testes. Sem nova rodada de verificação, porque o limite de três foi atingido, então o veredito acima continua o do Verifier.

**Aprovação do responsável (2026-12-27)**: testado e aprovado, com a linha de EVI-14 confirmada. O veredito acima continua o do Verifier.
---

## Gate

| Comando | Resultado |
| ------- | --------- |
| `npm run typecheck` | exit 0 |
| `npm run lint` | exit 0 |
| `npx jest --maxWorkers=4` | 215 suítes, 3884 testes, todos passaram, nenhum pulado |

Antes da feature: 3886. Rodadas anteriores: 3867 e 3877.

---

## Lacuna

### Leitura antiga na memória conta como de hoje (EVI-22, "mesmo dia")

`training-view.tsx:50` (`readDay`) usa `Date.now()` para toda leitura de origem `network`, em vez do `fetchedAt` que ela já traz. A consulta de 90 dias continua montada ao trocar o período e o app não relê ao voltar ao primeiro plano. Assim `matching` (`:59`) aceita uma história de dias atrás contra um período lido agora.

Reproduzido: Esforço aberto em 28/11, o app fica na memória, sessões novas chegam por fora do app, e em 02/12 o aluno escolhe "7 dias". Só a de 7 dias é lida, e a tela diz "Sessões em intensidade forte eram 0% nos 83 dias anteriores e agora são 100%." (o certo seria 9%).

Alcance estreito: exige o app vivo entre dias e atividade nova que a sincronização do próprio app não recarregou.

Correção, conferida só na cópia descartável: `const readDay = (read) => localIsoDate(new Date(read.fetchedAt))`. A sonda deixa de mostrar a frase e os 447 testes de evolução e da rota passam. Falta um teste para esse caso.

---

## Critérios de aceite

`tv` = `tests/evolution/training-view.test.tsx`, `dom` = `tests/evolution/insights-domain.test.ts`.

| AC | Evidência | Situação |
| -- | --------- | -------- |
| EVI-05..07 | `dom:48`, `dom:53`, `dom:111` | ✅ |
| EVI-08 | `dom:59`, `tv:1298` | ✅ |
| EVI-09..13 | `tv:1189`, `tv:1207-1208`, `dom:106`, alternativas em texto e legendas em `tv` | ✅ |
| EVI-14 (emendado) | `tv:1306`, botões de 44 pt | ✅ |
| EVI-15..21, EVI-23 | como nas rodadas anteriores, mais `tv:1271` (habitual, maior, menor, eixo) | ✅ |
| EVI-22 | `tv:1108`, `tv:1120`, `tv:1134` | ❌ lacuna acima (leitura da memória) |
| ECL-01, ECL-02, ECL-05, ECL-06 | `tv:1271`, `tv:1283` e rodadas anteriores | ✅ |
| EVO-18, EVO-23 | `tv:1314`, `tv` 120 pontos | ✅ |

**EVI-14**: a emenda segue aceita. A linha nova da tabela de assunções está com "Confirmed? n" e espera o responsável.

---

## Sensor de discriminação

Testes por mutante: `tests/evolution`, `tests/routes/evolucao.test.tsx`, `tests/ui` (662).

| Mutante | Falha injetada | Resultado |
| ------- | -------------- | --------- |
| M05, M10, M11, M12, M18, M19, M23 | os sete vivos da segunda rodada | mortos |
| P01 | `matching` sem comparar a origem | morto |
| P02 | `matching` sem comparar o dia | morto |
| P03, P04, P05 | história de ritmo, intensidade e semanas sem `matching` | mortos |

**Resultado**: 12 injetados, 12 mortos.

---

## Observações

- Duas cópias guardadas do mesmo dia são comparadas mesmo que lidas em horas diferentes. Está de acordo com o spec.
- `.specs/STATE.md` e `CLAUDE.md` seguem pendentes de propósito.
- UAT em aparelho (TalkBack, VoiceOver, fonte 2,0, tema escuro) e o teste com aluno leigo não foram feitos.
