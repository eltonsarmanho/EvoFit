import {
  weekDetail,
  weeklyStacks,
  weekRange,
} from "@/features/evolution/domain/charts";
import {
  effortText,
  LOAD_HELP,
  noRecentCopy,
  pointsText,
  ratioText,
  statusCopy,
  WEEK_HELP,
  ZONE_HELP,
  zoneName,
  zoneTitle,
} from "@/features/evolution/domain/copy";
import type { LoadStatus } from "@/services/endpoints/charts";

const STATUSES: LoadStatus[] = [
  "optimal",
  "low",
  "moderate",
  "high",
  "unknown",
];

describe("statusCopy (ECL-02)", () => {
  it.each([
    [
      "optimal",
      "Ritmo equilibrado",
      "Seu esforço recente está de acordo com o que você vem treinando.",
      "success",
    ],
    [
      "low",
      "Abaixo do seu ritmo",
      "Você treinou menos que o habitual. Pode retomar aos poucos.",
      "warning",
    ],
    [
      "moderate",
      "Esforço subindo",
      "Seu esforço recente passou um pouco do habitual. Evite aumentar mais por enquanto.",
      "warning",
    ],
    [
      "high",
      "Esforço muito acima do habitual",
      "Aumentos bruscos de esforço podem aumentar a chance de lesão e de cansaço excessivo. Considere aliviar e fale com seu treinador.",
      "danger",
    ],
    [
      "unknown",
      "Ainda sem referência",
      "São necessárias algumas semanas de treino para comparar.",
      "textMuted",
    ],
  ] as const)(
    "%s reads title, sentence and token",
    (status, title, message, color) => {
      expect(statusCopy(status)).toMatchObject({ title, message, color });
    },
  );

  it.each([
    ["optimal", "check"],
    ["low", "down"],
    ["moderate", "up"],
    ["high", "alert"],
    ["unknown", "help"],
  ] as const)("%s draws the %s icon", (status, icon) => {
    expect(statusCopy(status).icon).toBe(icon);
  });

  it("gives every status its own icon, so the status never depends on color alone", () => {
    const icons = STATUSES.map((status) => statusCopy(status).icon);
    expect(new Set(icons).size).toBe(5);
  });

  it('writes neither "Risco alto" nor "ACWR" in any status text', () => {
    for (const status of STATUSES) {
      const { title, message } = statusCopy(status);
      expect(`${title} ${message}`).not.toMatch(/Risco alto|ACWR/);
    }
  });
});

describe("ratioText (ECL-02)", () => {
  it("writes the ratio with a decimal comma and the habitual", () => {
    expect(ratioText(1.5)).toBe("1,50× o seu habitual");
    expect(ratioText(0.82)).toBe("0,82× o seu habitual");
  });

  it("keeps two decimals, so a ratio next to a limit never reads as the other side of it", () => {
    expect(ratioText(1.46)).toBe("1,46× o seu habitual");
    expect(ratioText(1.34)).toBe("1,34× o seu habitual");
    expect(ratioText(0.76)).toBe("0,76× o seu habitual");
  });

  it("is null when the ratio is null, so the line is left out", () => {
    expect(ratioText(null)).toBeNull();
  });
});

describe("zones (ECL-04)", () => {
  it.each([
    [0, "Repouso"],
    [1, "Muito leve"],
    [2, "Leve"],
    [3, "Moderada"],
    [4, "Forte"],
    [5, "Máxima"],
  ])("zone %i is %s", (index, name) => {
    expect(zoneName(index)).toBe(name);
    expect(zoneTitle(index)).toBe(`Zona ${index} · ${name}`);
  });
});

describe("points of effort (ECL-06, ECL-07)", () => {
  it("writes whole points, a decimal only below 10, singular for one", () => {
    expect(pointsText(528.4)).toBe("528 pontos");
    expect(pointsText(1)).toBe("1 ponto");
    expect(pointsText(2.5)).toBe("2,5 pontos");
    expect(pointsText(1234)).toBe("1.234 pontos");
  });

  it("writes the full unit for the screen reader", () => {
    expect(effortText(528)).toBe("528 pontos de esforço");
  });
});

describe('"Como ler" texts (ECL-03, ECL-04)', () => {
  it("the load help defines effort, both lines, the five statuses and keeps the technical terms", () => {
    expect(LOAD_HELP).toContain("TRIMP");
    expect(LOAD_HELP).toContain("ACWR");
    expect(LOAD_HELP).toContain('"Últimos 7 dias"');
    expect(LOAD_HELP).toContain('"Média de 4 semanas"');
    for (const status of STATUSES)
      expect(LOAD_HELP).toContain(statusCopy(status).title);
    for (const range of [
      "de 0,8× a 1,3×",
      "menos de 0,8×",
      "acima de 1,3× e abaixo de 1,5×",
      "1,5× ou mais",
    ])
      expect(LOAD_HELP).toContain(range);
    expect(LOAD_HELP).toContain("podem aumentar a chance de lesão");
    expect(LOAD_HELP).toContain("não um diagnóstico");
  });

  it("the load help says what each status suggests and means", () => {
    for (const sentence of [
      "Ritmo equilibrado: de 0,8× a 1,3×, pode seguir como planejado.",
      "treinou menos que o habitual, pode retomar aos poucos.",
      "evite aumentar mais por enquanto.",
      "considere aliviar.",
      "Ainda sem referência: a comparação não pôde ser calculada.",
      "Bem no limite entre duas faixas, o número arredondado pode parecer da faixa ao lado.",
    ])
      expect(LOAD_HELP).toContain(sentence);
  });

  it("the load help says how far the comparison goes and promises nothing to a new student", () => {
    expect(LOAD_HELP).toContain("A comparação vai até o seu último treino");
    expect(LOAD_HELP).toContain(
      "Nas primeiras semanas de uso há pouco histórico, e o ritmo ainda não é confiável.",
    );
    expect(LOAD_HELP).toContain(
      "Sem treinos recentes: seu último registro tem mais de 7 dias",
    );
    expect(LOAD_HELP).not.toContain("São necessárias algumas semanas");
  });

  it("the zone help says what is compared and gives the six ranges of the server", () => {
    expect(ZONE_HELP).toContain(
      "frequência cardíaca média da sessão com a sua frequência máxima, estimada pela sua idade ou pelos picos dos seus treinos",
    );
    for (const range of [
      "menos de 50%",
      "de 50% a 60%",
      "de 60% a 70%",
      "de 70% a 80%",
      "de 80% a 90%",
      "90% ou mais",
    ])
      expect(ZONE_HELP).toContain(range);
    for (let zone = 0; zone <= 5; zone += 1)
      expect(ZONE_HELP).toContain(zoneTitle(zone));
  });

  it("the zone help gives the technical names and no longer says a high zone can come from a light workout", () => {
    for (const name of [
      "Repouso ou Aquecimento leve",
      "Recuperação Ativa",
      "Aeróbico Leve",
      "Aeróbico Moderado",
      "Limiar Anaeróbico",
      "Alta Intensidade / VO2 Máx.",
    ])
      expect(ZONE_HELP).toContain(`(${name})`);
    expect(ZONE_HELP).not.toContain("Um treino leve");
    expect(ZONE_HELP).not.toContain("pico do próprio treino");
  });

  it("both helps say that only watch activities with heart rate count", () => {
    for (const help of [LOAD_HELP, ZONE_HELP]) {
      expect(help).toContain(
        "Só contam atividades do relógio com frequência cardíaca",
      );
      expect(help).toContain(
        "Treinos de musculação registrados no app não entram",
      );
    }
  });

  it("the weekly help explains the bars and the partial weeks", () => {
    expect(WEEK_HELP).toContain("pontos de esforço");
    expect(WEEK_HELP).toContain("primeira e a última semana");
  });
});

describe("weekRange (ECL-06)", () => {
  it("writes the first and last day of the week", () => {
    expect(weekRange("2026-11-23")).toBe("23/11 a 29/11");
  });

  it("crosses a month and a year change", () => {
    expect(weekRange("2026-11-30")).toBe("30/11 a 06/12");
    expect(weekRange("2026-12-28")).toBe("28/12 a 03/01");
  });
});

describe("weekDetail (ECL-06, ECL-07)", () => {
  const [week] = weeklyStacks([
    {
      date: "2026-11-23",
      zones: [
        { zona: "Aeróbico Moderado (Zona 3)", trimp: 120.4 },
        { zona: "Recuperação Ativa (Zona 1)", trimp: 408 },
        { zona: "Aeróbico Leve (Zona 2)", trimp: 0 },
      ],
    },
  ]);

  it("gives the heading with the range and the total, and a line per zone with points", () => {
    const detail = weekDetail(week, "2026-12-20");
    expect(detail.heading).toBe("Semana de 23/11 a 29/11: 528 pontos");
    expect(detail.rows).toEqual([
      { zone: 1, text: "Zona 1 · Muito leve: 408 pontos" },
      { zone: 3, text: "Zona 3 · Moderada: 120 pontos" },
    ]);
  });

  it("omits a zone without points, even one handed over with a zero value", () => {
    expect(
      weekDetail(week, "2026-12-20").rows.map((row) => row.zone),
    ).not.toContain(2);
    const withZero = {
      ...week,
      segments: [...week.segments, { zone: 2, label: "Zona 2", value: 0 }],
    };
    expect(
      weekDetail(withZero, "2026-12-20").rows.map((row) => row.zone),
    ).toEqual([1, 3]);
  });

  it("marks the week in progress only when it contains today (both ends included)", () => {
    expect(weekDetail(week, "2026-11-23").inProgress).toBe(true);
    expect(weekDetail(week, "2026-11-29").inProgress).toBe(true);
    expect(weekDetail(week, "2026-11-22").inProgress).toBe(false);
    expect(weekDetail(week, "2026-11-30").inProgress).toBe(false);
  });

  it("labels for the screen reader with the full term and the unit", () => {
    expect(weekDetail(week, "2026-12-20").accessibilityLabel).toBe(
      "Semana de 23/11: 528 pontos de esforço. Zona 1 · Muito leve: 408 pontos de esforço; Zona 3 · Moderada: 120 pontos de esforço",
    );
  });
});

describe('ECL-02: the state without recent records', () => {
  it('has its own icon and the muted color', () => {
    expect(noRecentCopy('2026-11-24')).toMatchObject({ icon: 'pause', color: 'textMuted' });
  });
});
