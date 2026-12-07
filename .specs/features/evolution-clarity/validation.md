# evolution-clarity Validation

## Validation: evolution-clarity - FAIL

**Data**: 2026-12-06
**Spec**: `.specs/features/evolution-clarity/spec.md` (ECL-01..15)
**Faixa do diff**: `05b0dd0..6a313e9` (sem `a1c898b`, que só altera `CLAUDE.md`)
**Verifier**: sub-agente independente (autor != verificador). Sensor em `git worktree` descartável (removido, `git worktree prune`). `git status --porcelain` real vazio antes e depois do sensor. Nenhum código ou teste alterado.

Veredito em uma linha: o gate está verde e os fluxos de editar e excluir funcionam no caminho previsto, mas há textos de tela que o servidor não sustenta, um critério não cumprido (ECL-05, "3 marcas"), falhas de borda sem aviso ao aluno e 3 mutantes sobreviventes.

**ACs**: 12 PASS, 2 GAP (ECL-02, ECL-05), 1 lacuna de precisão do spec (ECL-03).
**Sensor**: 22 mutantes, 19 mortos, 3 sobreviventes.
**Gate**: `npm run typecheck && npm run lint && npm test` verde; 141 suítes, 2399 testes (antes: 137 e 2266; +133), nenhum pulado.

---

## Tasks

T1 a T9 marcadas como `Done`, um commit por task, mais `9f2ea9d` e `64885e3` (correções).

---

## Critérios de aceite (evidência ou zero)

Caminhos: `copy` = `tests/evolution/copy-domain.test.ts`; `tv` = `tests/evolution/training-view.test.tsx`; `sb` = `tests/ui/stacked-bars.test.tsx`; `lc` = `tests/ui/line-chart.test.tsx`; `dom` = `tests/evolution/body-edit-domain.test.ts`; `form` = `tests/evolution/measurement-form.test.tsx`; `hook` = `tests/evolution/use-update-delete-measurement.test.tsx`; `rota` = `tests/routes/evolucao.test.tsx`.

| AC | Resultado esperado pelo spec | Evidência (arquivo:linha e asserção) | Situação |
| -- | ---------------------------- | ------------------------------------ | -------- |
| ECL-01 | Título, subtítulo, legendas, marcas inteiras, unidade | `tests/evolution/training-view.test.tsx:607` títulos e subtítulos; `:625` `expect(unit.props.content).toBe("pontos de esforço")`; `:171-172` legendas; `tests/ui/line-chart.test.tsx:108` `['0','10','20']` | PASS (o subtítulo em si não vale sempre: lacuna 1) |
| ECL-02 | Status com ícone, título, frase, data, razão, cor, "Orientação geral; fale com seu treinador."; sem "Risco alto" nem "ACWR" | `tests/evolution/copy-domain.test.ts:18` textos e tokens; `tests/evolution/training-view.test.tsx:239` razão omitida; `:628` termos proibidos; `:643` ícone e borda; `:170` `expect(ADVICE_TEXT).toBe("Orientação geral: fale com seu treinador.")` | GAP: o teste afirma ":" e o spec pede ";" (desvio sem marca `SPEC_DEVIATION`); a razão exibida pode contradizer o status (lacuna 2) |
| ECL-03 | "Como ler" por bloco, recolhido, `expanded`, três assuntos | `tests/ui/how-to-read.test.tsx:12` recolhido e `expanded`; `tests/evolution/training-view.test.tsx:664`; `tests/evolution/copy-domain.test.ts:85` | Lacuna de precisão: o spec não fixa os limites das faixas nem exige que a explicação confira com o servidor; o teste só procura "0,8×", "1,3×", "1,5×" |
| ECL-04 | "Zona N · {nome}", subtítulo, "sessões", definição e seis faixas | `tests/evolution/copy-domain.test.ts:57` e `:98`; `tests/evolution/training-view.test.tsx:175` | PASS |
| ECL-05 | Título, subtítulo, **3 marcas** inteiras, unidade, "semana de dd/mm", sem números nas barras | `tests/ui/stacked-bars.test.tsx:61` `['0','20','40']`; `:68`; `:76`; `:170` sem sobreposição; `tests/evolution/training-view.test.tsx:804` | GAP: `integerTicks(0, max, 3)` devolve 4 marcas em 1111 de 5000 máximos inteiros (ex.: 450 dá 0, 200, 400, 600) e 2 para máximo 1; os testes só usam máximos redondos (`src/components/charts/scale.ts:40`) |
| ECL-06 | Seleção com destaque e `selected`, cartão, linhas por zona, "em andamento", mais recente | `tests/evolution/training-view.test.tsx:713`, `:724`, `:740`, `:781`; `tests/ui/stacked-bars.test.tsx:146`; `tests/evolution/copy-domain.test.ts:149` | PASS |
| ECL-07 | Rótulos com termo completo e unidade; legenda em texto | `tests/evolution/training-view.test.tsx:769`; `tests/ui/stacked-bars.test.tsx:119` | PASS (lacuna de precisão: "termo completo" não é definido; ver desvios) |
| ECL-08 | Linha é botão "Editar medição de {data}"; formulário preenchido com as três ações | `tests/evolution/body-view.test.tsx:123`; `tests/evolution/measurement-form.test.tsx:300`; `tests/routes/evolucao.test.tsx:384` | PASS |
| ECL-09 | Regras de EVO-13; salvar desabilitado sem mudança | `tests/evolution/measurement-form.test.tsx:313`, `:324`; `tests/evolution/body-edit-domain.test.ts:78`, `:108` | PASS |
| ECL-10 | Um `PUT` só com o alterado, `null`, `bmi: null`; mensagem após 2xx sem esperar a recarga | `tests/evolution/measurement-form.test.tsx:346` `toHaveBeenCalledWith(9, { weight: 71.5, bmi: null, waist_circumference: null })`; `tests/evolution/use-update-delete-measurement.test.tsx:106`, `:137`; `tests/api/body-composition-endpoints.test.ts:171` | PASS |
| ECL-11 | Alerta com texto e botões exatos, `cancelable`; cancelar não chama | `tests/evolution/measurement-form.test.tsx:365`, `:367`, `:371` | PASS |
| ECL-12 | Um `DELETE`, `loading`, toque duplo ignorado; fecha, mensagem, recarrega | `tests/evolution/measurement-form.test.tsx:386`; `tests/evolution/use-update-delete-measurement.test.tsx:195`; `tests/routes/evolucao.test.tsx:403` | PASS (borda: recarga que falha, lacuna 4) |
| ECL-13 | Offline desabilita com o texto; falha mantém o formulário com a mensagem | `tests/evolution/measurement-form.test.tsx:406`, `:418-422`; `tests/evolution/use-update-delete-measurement.test.tsx:222` | PASS (borda: falha depois de sair do formulário, lacuna 3) |
| ECL-14 | 404 mensagem e recarga; 422 mensagem e formulário | `tests/evolution/use-update-delete-measurement.test.tsx:171`, `:189`; `tests/evolution/measurement-form.test.tsx:447`; `tests/routes/evolucao.test.tsx:430` | PASS |
| ECL-15 | Nada em fila, SQLite, logs, chaves ou rota; cópia apagada | `tests/evolution/use-update-delete-measurement.test.tsx:237-240`, `:152` `expect(...).toBeNull()` | PASS por inspeção (nenhum `console` no código); o teste só observa os hooks (mutante M19) |

## Casos de borda do spec

| Caso | Evidência | Situação |
| ---- | --------- | -------- |
| Medição some do histórico recarregado | `tests/evolution/measurement-form.test.tsx:453`; `tests/routes/evolucao.test.tsx:435` | PASS; a guarda "só o servidor prova que sumiu" não tem teste (M17) |
| Semana selecionada deixa de existir ao trocar o período | `tests/evolution/training-view.test.tsx:781` | PASS |
| Uma só semana | `tests/evolution/training-view.test.tsx:759` | PASS |
| Zona sem pontos omitida | `tests/evolution/copy-domain.test.ts:143` | PASS |
| Registro novo limpo depois de uma edição | `tests/routes/evolucao.test.tsx:449` | PASS |
| Campos da web intactos (exceto `bmi`) | `tests/evolution/body-edit-domain.test.ts:68` | PASS no que o app envia; o efeito no servidor está na lacuna 5 |

---

## Conferência com o servidor (leitura do backend e execução das funções de gráfico com banco simulado)

| Afirmação do app | Verdade? |
| ---------------- | -------- |
| Zona = FC média sobre a máxima da própria sessão, seis faixas | Sim |
| Pontos combinam duração e esforço do coração (TRIMP) | Sim, mas só entram atividades de relógio com FC e duração; treinos registrados no app não contam, e a explicação diz "cada treino" |
| Limites do status 0,8 / 1,3 / 1,5 | Quase: 1,3 exato é "equilibrado", e a explicação o repete em "Esforço subindo: de 1,3×" |
| "Últimos 7 dias" e "Média de 4 semanas" | **Não** em dois casos: a série termina no **último treino**, não em hoje; e com histórico curto as janelas são menores que 7 e 28 dias |
| "Ainda sem referência: são necessárias algumas semanas" | **Não**: um primeiro treino já volta `optimal` com 1,0; um único treino de 20 dias atrás também |
| "semana de dd/mm" (início da semana) e "em andamento" | Sim (a semana começa na segunda); semanas sem treino não vêm na resposta |
| Orientação do status `high` | Formulação condicional ("podem aumentar a chance"), com ressalva de não ser diagnóstico: aceitável |

Execução com o código real do servidor: primeiro treino hoje = `optimal`; parou há 21 dias = `optimal` datado de 21 dias atrás; treinos há 0 e 21 dias = só duas barras semanais; caminhada leve (média 95, máxima 104 bpm) = Zona 5.

## Campos derivados depois de editar

O servidor aplica só o que é enviado e calcula derivados apenas quando o campo guardado está vazio.

- `bmi: null` ao mudar o peso: recalculado se houver altura; sem altura na medição nem no perfil, o IMC digitado na web se perde.
- Peso ou gordura alterados: `fat_mass`, `fat_free_mass` (e a gordura em % guardada, no caso do peso) ficam como estavam. Cintura alterada: a relação cintura-quadril guardada fica velha. A web permite guardar todos esses campos.
- Gordura **esvaziada** numa medição com massa de gordura guardada: o servidor recalcula o percentual e ele reaparece logo depois de "Medição atualizada.".

---

## Desvios do executor

| Desvio | Julgamento |
| ------ | ---------- |
| Linha de orientação com ":" em vez de ";" | Texto melhor, mas contraria ECL-02: ajustar o spec ou o código |
| Cor do status no ícone e na borda, título na cor de texto | Aceito: `warning` sobre branco mede 3,19:1 (WCAG 1.4.3 pede 4,5:1; ícone pede 3:1) |
| Botões "Semana anterior" e "Próxima semana" de 44 pt | Aceito e registrado no spec; ver lacuna 8 sobre semanas ausentes |
| Datas do eixo em duas linhas, rareadas pela largura | Aceito; com 5 ou mais semanas a mais recente (a selecionada por padrão) costuma ficar sem data |
| Voltar do Android, teclado, volta ao topo, ícone de lápis | Aceitos; a volta ao topo não tem teste (M22) |
| Edição mostra no máximo duas casas | Seguro: campo intocado é restaurado ao valor original e não é enviado (`tests/evolution/body-edit-domain.test.ts:100`, mutante M16 morto) |
| 404 fecha o formulário | Aceito: coerente com o caso de borda e com ECL-14 |
| Rótulos de intensidade sem os nomes longos do servidor | Aceito para o rótulo, mas os nomes não aparecem em lugar nenhum: contraria o objetivo "Nenhuma informação sai" |
| `stacked-bars.test.tsx` reescrito e asserções mudadas | Conferido no `git diff`: só mudou o que o spec reescreveu (totais sobre barras, rótulos, textos). Nada enfraquecido; saiu a exigência de data em toda coluna até 6 semanas, consequência do novo rótulo |

---

## Sensor de discriminação

Cada mutante rodou `tests/evolution`, `tests/ui`, o teste de endpoints e o de rota (416 testes, linha de base verde).

| # | Arquivo:linha | Falha injetada | Resultado |
| - | ------------- | -------------- | --------- |
| M01 | `src/features/evolution/components/measurement-form.tsx:280` | Excluir sem confirmar | morto |
| M02 | `src/features/evolution/domain/body.ts:149` | `PUT` sempre envia a data | morto |
| M03 | `src/features/evolution/domain/body.ts:152` | Sem `bmi: null` | morto |
| M04 | `src/features/evolution/domain/copy.ts:25` | Frases `low` e `moderate` trocadas | morto |
| M05 | `src/features/evolution/domain/copy.ts:57` | Razão exibida com `acwr` nulo | morto |
| M06 | `src/features/evolution/components/training-view.tsx:367` | "Risco alto" de volta | morto |
| M07 | `src/features/evolution/domain/copy.ts:60` | Nomes das zonas deslocados | morto |
| M08 | `src/features/evolution/components/training-view.tsx:317` | Seleção não volta ao trocar o período | morto |
| M09 | `src/features/evolution/components/measurement-form.tsx:274` | Salvar habilitado sem mudança | morto |
| M10 | `src/features/evolution/components/measurement-form.tsx:282` | Excluir habilitado offline | morto |
| M11 | `src/features/evolution/use-measurement-action.ts:55` | 404 como falha genérica | morto |
| M12 | `src/features/evolution/use-measurement-action.ts:52` | Sucesso antes da resposta | morto |
| M13 | `src/features/evolution/use-measurement-action.ts:48` | Cópia do histórico mantida | morto |
| M14 | `src/components/charts/stacked-bars.tsx:126` | Número sobre as barras | morto |
| M15 | `src/features/evolution/components/evolution-screen.tsx:98` | Resultado atrasado fecha outro formulário | morto |
| M16 | `src/features/evolution/domain/body.ts:182` | Campo intocado enviado arredondado | morto |
| M17 | `src/features/evolution/components/evolution-screen.tsx:124` | Cópia guardada vale como prova de que a medição sumiu | **sobreviveu** |
| M18 | `src/features/evolution/domain/charts.ts:122` | "Em andamento" sem o domingo | morto |
| M19 | `src/features/evolution/components/measurement-form.tsx:233` | `console.log` do patch ao salvar | **sobreviveu** |
| M20 | `src/components/charts/stacked-bars.tsx:121` | Seleção só por cor | morto |
| M21 | `src/features/evolution/components/measurement-form.tsx:267` | Aviso offline removido | morto |
| M22 | `src/features/evolution/components/evolution-screen.tsx:87` | Sem volta ao topo ao abrir | **sobreviveu** |

---

## Lacunas em ordem de prioridade

1. **Alta - o status e os textos de janela não valem para todo histórico** (ECL-01..03). Quem parou há três semanas lê "Ritmo equilibrado" sob "Compara os últimos 7 dias"; quem fez o primeiro treino lê o mesmo. Correção ideal no backend (série até hoje; `unknown` com menos de 28 dias de histórico). Enquanto isso, no app: dizer "até o seu último treino" no subtítulo, na legenda e no período; avisar quando a data do status não é hoje; retirar a promessa de "Ainda sem referência" da explicação e dizer que a comparação não é confiável nas primeiras semanas.
2. **Alta - razão e status podem se contradizer** (ECL-02, ECL-03). O status usa o valor sem arredondar e a tela mostra uma casa: 1,46 aparece como "1,5×" com "Esforço subindo"; 1,34 como "1,3×" também "subindo"; 0,76 como "0,8×" com "Abaixo do seu ritmo". Correção: duas casas em `ratioText` (`src/features/evolution/domain/copy.ts:57`) e "acima de 1,3× e abaixo de 1,5×" na explicação (`:95`).
3. **Média - falha silenciosa e envio duplo ao sair durante a chamada** (ECL-13, ECL-12). Reproduzido: salvar, tocar em "Corpo" (ou voltar do Android) e a chamada falhar não mostra nada; reabrir a mesma linha permite um segundo `PUT`. Correção: bloquear o seletor e o voltar enquanto há chamada, como "Cancelar" já faz, ou levar a falha para o aviso da tela.
4. **Média - excluída continua na lista se a recarga falha** (ECL-12). Reproduzido: "Medição excluída." com a linha ainda lá, sem rótulo de desatualizado nem erro (`src/features/evolution/use-measurement-action.ts:47`). Correção: após o 2xx, ajustar o dado da consulta em memória (remover ou atualizar a linha) antes de invalidar.
5. **Média - derivados velhos e gordura que reaparece** (seção acima). Decisão do responsável: o certo é o servidor recalcular ou limpar derivados no `PUT`; o app não deve apagar dados da web por conta própria.
6. **Média - semanas sem treino somem** (ECL-05, ECL-06). "Semana anterior" salta semanas e as barras parecem seguidas. Correção: preencher semanas vazias entre a primeira e a última em `weeklyStacks`, com cartão "0 pontos".
7. **Média - nome da zona exagera** (ECL-04). Um esforço leve e constante vira "Zona 5 · Máxima". Correção: uma frase em `ZONE_HELP` ("um treino leve e de ritmo constante pode aparecer numa zona alta") e decisão do responsável sobre os nomes. Incluir também que só contam atividades do relógio com frequência cardíaca.
8. **Baixa - "3 marcas" não garantidas** (ECL-05). Correção: escolher o passo `nice(max / 2)` arredondado para cima e devolver sempre `[0, passo, 2 × passo]`; testar máximos 1, 5, 45 e 450.
9. **Baixa - testes que faltam**: M17 (histórico vindo da cópia, sem a medição, não fecha o formulário); M19 (espiar `console` no fluxo de salvar do formulário e no endpoint); M22 (verificar `scrollTo` ao abrir e fechar).
10. **Baixa - texto**: alinhar ":" e ";" em ECL-02; levar os nomes técnicos das zonas para "Como ler"; "fale com seu treinador" aparece duas vezes no status `high`.

---

## Ideias de melhoria de UX (com evidência)

- Datas do eixo ancoradas na semana mais recente, que hoje fica sem data (Material 3, data visualization: rótulos nos pontos de interesse).
- Anunciar o resultado de salvar e excluir e a troca de semana com `AccessibilityInfo.announceForAccessibility`: `accessibilityLiveRegion` é só Android (React Native, Accessibility).
- Avisar antes de descartar uma edição alterada ao tocar no seletor ou no voltar (Apple HIG, Modality; Material 3, Dialogs).
- Mostrar o tracejado na legenda de "Média de 4 semanas": hoje a legenda liga linha e nome só pela cor (WCAG 1.4.1).
- Texto do SVG (unidade e marcas do gráfico de linhas) não acompanha a fonte do sistema (Apple HIG, Typography; WCAG 1.4.4).
- Contraste: `zone0` claro mede 2,56:1 sobre branco (WCAG 1.4.11 pede 3:1); `primary` escuro sobre `surfaceMuted` mede 4,25:1 (1.4.3 pede 4,5:1).
- Seletor de data nativo no lugar de "AAAA-MM-DD" (Apple HIG, Pickers; Material 3, Date pickers).
- Conferir em aparelho se a marca de cima do eixo das barras encosta na unidade com fonte 1,5× (não verificável em Jest).

## UAT interativo

Não realizado nesta verificação. Fica com o responsável o teste em iOS e Android descrito no handoff do `STATE.md`.
