import { router } from "expo-router";
import fs from "fs";
import path from "path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react-native";
import { useState, type ReactNode } from "react";
import { StyleSheet } from "react-native";

import {
  ADVICE_TEXT,
  EMPTY_TEXT,
  TrainingView,
} from "@/features/evolution/components/training-view";
import { RhythmChart } from "@/features/evolution/components/rhythm-chart";
import { formatDate } from "@/features/evolution/domain/format";
import { useTrainingReads } from "@/features/evolution/queries";
import { AppApiError } from "@/services/api/errors";
import {
  getIntensity,
  getLoadSeries,
  getWeeklyLoad,
  type Intensity,
  type LoadSeries,
  type WeeklyLoad,
} from "@/services/endpoints/charts";
import { migrate } from "@/services/local-store/migrations";
import { putResponse } from "@/services/local-store/response-cache-repo";
import { palette } from "@/theme/tokens";

import { createSqliteDb, type TestDb } from "../support/sqlite-db";
import { unrefQueryTimers } from "../support/unref-query-timers";

unrefQueryTimers();

let mockDb: TestDb;

jest.mock("lucide-react-native", () => jest.requireActual("../support/named-icons").namedIcons());
jest.mock("@/features/training/outbox", () => ({ getLocalDb: () => mockDb }));
jest.mock("expo-router", () => ({ router: { push: jest.fn() } }));
jest.mock("@/features/auth/session", () => ({
  sessionManager: {
    getCurrent: () => ({ generation: 1, session: { user: { id: 7 } } }),
  },
}));
jest.mock("@/services/endpoints/charts", () => ({
  ...jest.requireActual("@/services/endpoints/charts"),
  getLoadSeries: jest.fn(),
  getIntensity: jest.fn(),
  getWeeklyLoad: jest.fn(),
}));

const loadMock = jest.mocked(getLoadSeries);
const intensityMock = jest.mocked(getIntensity);
const weeklyMock = jest.mocked(getWeeklyLoad);

const point = (
  date: string,
  aguda: number,
  cronica: number,
  acwr: number | null,
  status: LoadSeries["data"][number]["status"],
) => ({
  date,
  trimp_diario: 10,
  carga_aguda: aguda,
  carga_cronica: cronica,
  acwr,
  status,
});
const load30: LoadSeries = {
  data: [
    point("2026-12-01", 5, 4, 1.0, "optimal"),
    point("2026-12-02", 6, 4, 1.24, "optimal"),
  ],
};
const load90: LoadSeries = {
  data: [
    point("2026-11-30", 30, 20, 1.8, "high"),
    point("2026-12-01", 31, 21, 1.8, "high"),
  ],
};
const intensity30: Intensity = {
  distribution: [
    { zona: "Aeróbico Leve (Zona 2)", quantidade: 4 },
    { zona: "Recuperação Ativa (Zona 1)", quantidade: 2 },
  ],
};
const intensity90: Intensity = {
  distribution: [{ zona: "Limiar Anaeróbico (Zona 4)", quantidade: 9 }],
};
const weekly30: WeeklyLoad = {
  data: [
    {
      date: "2026-11-30",
      zones: [{ zona: "Aeróbico Leve (Zona 2)", trimp: 12 }],
    },
  ],
};
const weekly90: WeeklyLoad = {
  data: [
    {
      date: "2026-09-07",
      zones: [{ zona: "Limiar Anaeróbico (Zona 4)", trimp: 80 }],
    },
  ],
};

let client: QueryClient;
function wrapper({ children }: { children: ReactNode }) {
  return <QueryClientProvider client={client}>{children}</QueryClientProvider>;
}

function Harness() {
  const [days, setDays] = useState(30);
  const reads = useTrainingReads(days);
  return <TrainingView days={days} onChangeDays={setDays} reads={reads} />;
}

function deferred<T>() {
  let resolve!: (value: T) => void;
  let reject!: (error: unknown) => void;
  const promise = new Promise<T>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

function answer(
  days: number,
  bodies: { load: LoadSeries; intensity: Intensity; weekly: WeeklyLoad },
) {
  void days;
  loadMock.mockResolvedValue(bodies.load);
  intensityMock.mockResolvedValue(bodies.intensity);
  weeklyMock.mockResolvedValue(bodies.weekly);
}

const MORE = 'Ver intensidade e semanas';
/** Renders with the whole view open (UXS-27). */
async function show() {
  const view = await render(<Harness />, { wrapper });
  await fireEvent.press(screen.getByRole('button', { name: MORE }));
  return view;
}

const happy = { load: load30, intensity: intensity30, weekly: weekly30 };

/** Only the clock is faked: the day decides whether the last record is recent. */
const NOT_FAKED = [
  "hrtime",
  "nextTick",
  "performance",
  "queueMicrotask",
  "requestAnimationFrame",
  "cancelAnimationFrame",
  "requestIdleCallback",
  "cancelIdleCallback",
  "setImmediate",
  "clearImmediate",
  "setInterval",
  "clearInterval",
  "setTimeout",
  "clearTimeout",
] as const;

beforeEach(async () => {
  jest.useFakeTimers({
    now: new Date(2026, 11, 2, 12, 0, 0),
    doNotFake: [...NOT_FAKED],
  });
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient();
  for (const mock of [loadMock, intensityMock, weeklyMock]) mock.mockReset();
});
afterEach(() => {
  client.clear();
  mockDb.close();
  jest.useRealTimers();
});

describe("WUI-11 to WUI-13: the period first, the situation, then the rest on request", () => {
  it("shows the period, the status and its chart, and the other blocks only after asking", async () => {
    answer(30, happy);
    await render(<Harness />, { wrapper });

    expect(await screen.findByText("Seu ritmo está equilibrado.")).toBeTruthy();
    expect(screen.getByRole("tab", { name: "30 dias" }).props.accessibilityState).toMatchObject({ selected: true });
    // The period comes before the title of the first chart.
    const tree = JSON.stringify(screen.toJSON());
    expect(tree.indexOf("30 dias")).toBeLessThan(tree.indexOf("Esforço dos seus treinos"));
    expect(screen.queryByRole("header", { name: /^Intensidade/ })).toBeNull();
    expect(screen.queryByRole("header", { name: /^Esforço por semana/ })).toBeNull();

    await fireEvent.press(screen.getByRole("button", { name: MORE }));
    expect(screen.getByRole("tab", { name: "30 dias" })).toBeTruthy();
    expect(screen.getByRole("header", { name: /^Intensidade/ })).toBeTruthy();
    expect(screen.getByRole("header", { name: /^Esforço por semana/ })).toBeTruthy();

    await fireEvent.press(screen.getByRole("button", { name: "Mostrar menos" }));
    expect(screen.getByRole("tab", { name: "30 dias" })).toBeTruthy();
    expect(screen.queryByRole("header", { name: /^Intensidade/ })).toBeNull();
  });
});

describe("TrainingView with data (EVO-02..04, EVO-07)", () => {
  it("shows the status sentence, the ratio with two decimals, the date of the last workout and the advice line (EVI-21)", async () => {
    answer(30, happy);
    await show();

    expect(await screen.findByText("Seu ritmo está equilibrado.")).toBeTruthy();
    expect(screen.getByText("1,24× o seu habitual")).toBeTruthy();
    expect(screen.getByText("até o seu último treino, em 02/12")).toBeTruthy();
    expect(screen.getByText(ADVICE_TEXT)).toBeTruthy();
    expect(ADVICE_TEXT).toBe("Orientação geral: fale com seu treinador.");
    expect(screen.getByText("Linha cheia: últimos 7 dias.")).toBeTruthy();
    expect(screen.getByText("Linha tracejada: seu habitual (4 semanas).")).toBeTruthy();
  });

  it("draws the intensity zones from 0 to 5 with their name and the quantity in sessions for the screen reader", async () => {
    answer(30, happy);
    await show();

    expect(
      await screen.findByLabelText("Zona 1 · Muito leve: 2 sessões · 33%"),
    ).toBeTruthy();
    expect(screen.getByLabelText("Zona 2 · Leve: 4 sessões · 67%")).toBeTruthy();
    expect(screen.getByText("2 sessões · 33%")).toBeTruthy();
    expect(screen.getByText("4 sessões · 67%")).toBeTruthy();
    expect(screen.getByText("Sua intensidade mais frequente foi leve: 4 sessões de 6.")).toBeTruthy();
    const labels = screen
      .getAllByText(/^Zona \d · /)
      .map((node) => node.props.children);
    expect(labels.indexOf("Zona 1 · Muito leve")).toBeLessThan(
      labels.indexOf("Zona 2 · Leve"),
    );
  });

  it("draws the weekly stacks with the total of each week in the label, not over the bar", async () => {
    answer(30, happy);
    await show();

    expect(
      await screen.findByLabelText(
        "Semana de 30/11: 12 pontos de esforço. Zona 2 · Leve: 12 pontos de esforço, semana em andamento",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("12,0")).toBeNull();
  });

  it("gives each chart a text alternative with period, extremes and last value", async () => {
    answer(30, happy);
    await show();

    await screen.findByText("Seu ritmo está equilibrado.");
    expect(
      screen.getByLabelText(
        "Esforço dos seus treinos nos últimos 30 dias, de 01/12 a 02/12. " +
          "Últimos 7 dias, em pontos de esforço: mínimo 5, máximo 6, último 6. Média de 4 semanas, em pontos de esforço: mínimo 4, máximo 4, último 4. " +
          "De 01/12 a 02/12, os últimos 7 dias ficaram acima da média de 4 semanas.",
      ),
    ).toBeTruthy();
    expect(
      screen.getByRole("header", {
        name: /^Intensidade\. Sessões por zona nos últimos 30 dias\./,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("header", {
        name: /^Esforço por semana\. Esforço por semana nos últimos 30 dias/,
      }),
    ).toBeTruthy();
  });

  it("says there is no reference and leaves the ratio out when it is null", async () => {
    answer(30, {
      ...happy,
      load: { data: [point("2026-12-01", 5, 4, null, "unknown")] },
    });
    await show();

    expect(await screen.findByText("Ainda não há referência para comparar o seu ritmo.")).toBeTruthy();
    expect(screen.getByText("até o seu último treino, em 01/12")).toBeTruthy();
    expect(screen.queryByText(/× o seu habitual/)).toBeNull();
  });

  it.each(["optimal", "low", "moderate", "high"] as const)(
    "shows the sentence of the status %s with its ratio (EVI-06, EVI-21)",
    async (status) => {
      answer(30, {
        ...happy,
        load: { data: [point("2026-12-01", 5, 4, 1.1, status)] },
      });
      await show();

      expect(await screen.findByText(statusTitle[status])).toBeTruthy();
      expect(screen.getByText("1,10× o seu habitual")).toBeTruthy();
      // The sentence of `high` already says to talk to the trainer, so the advice line is not repeated.
      expect(screen.queryAllByText(ADVICE_TEXT)).toHaveLength(
        status === "high" ? 0 : 1,
      );
    },
  );
});

describe("TrainingView status and the age of the last record (ECL-02)", () => {
  const OUTDATED = /^Sem treinos recentes/;

  it("more than 7 days without records: no server status, ratio, date line or advice", async () => {
    answer(30, {
      ...happy,
      load: { data: [point("2026-11-24", 5, 4, 1.0, "optimal")] },
    });
    await show();

    expect(await screen.findByText("Sem treinos recentes. Seu último registro foi em 24/11.")).toBeTruthy();
    expect(screen.getByText("O ritmo volta a ser mostrado quando você treinar de novo.")).toBeTruthy();
    expect(screen.queryByText("Seu ritmo está equilibrado.")).toBeNull();
    expect(screen.queryByText(/× o seu habitual/)).toBeNull();
    expect(screen.queryByText(/até o seu último treino, em/)).toBeNull();
    expect(screen.queryByText(ADVICE_TEXT)).toBeNull();
  });

  it("exactly 7 days old is still recent: the status, dated by the last workout", async () => {
    answer(30, {
      ...happy,
      load: { data: [point("2026-11-25", 5, 4, 1.0, "optimal")] },
    });
    await show();

    expect(await screen.findByText("Seu ritmo está equilibrado.")).toBeTruthy();
    expect(screen.getByText("até o seu último treino, em 25/11")).toBeTruthy();
    expect(screen.queryByText(OUTDATED)).toBeNull();
  });
});

describe("TrainingView zone colors and point cap (EVO-03, EVO-23)", () => {
  it("paints each intensity bar with the token of its own zone", async () => {
    answer(30, happy);
    await show();

    await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%");
    expect(screen.getByTestId("bar-1")).toHaveStyle({
      backgroundColor: palette.light.zone1,
    });
    expect(screen.getByTestId("bar-2")).toHaveStyle({
      backgroundColor: palette.light.zone2,
    });
  });

  it("draws only the days of the period and always dates the last one", async () => {
    const day = (i: number) =>
      new Date(Date.UTC(2026, 4, 17 + i)).toISOString().slice(0, 10);
    const long: LoadSeries = {
      data: Array.from({ length: 200 }, (_, i) =>
        point(day(i), i, i / 2, 1, "optimal"),
      ),
    };
    answer(30, { ...happy, load: long });
    await show();

    await screen.findByText("Seu ritmo está equilibrado.");
    // 30 days of the history: its last 30 points, the newest one dated.
    // The path is "Mx y x y ...": two numbers per point.
    const path = screen.getByTestId("recent-line").props.d as string;
    expect(path.slice(1).trim().split(/\s+/)).toHaveLength(60);
    const labels = screen.getAllByTestId("date-label", { includeHiddenElements: true });
    expect(JSON.stringify(labels.map((node) => node.children))).toContain(formatDate(day(199)).slice(0, 5));
  });
});

describe("TrainingView states (EVO-06)", () => {
  it("shows the empty message in the three blocks when there is no device data", async () => {
    answer(30, {
      load: { data: [] },
      intensity: { distribution: [] },
      weekly: { data: [] },
    });
    await show();

    await waitFor(() =>
      expect(screen.getAllByText(EMPTY_TEXT)).toHaveLength(3),
    );
    expect(EMPTY_TEXT).toBe(
      "Sem atividades de dispositivo neste período. Conecte ou sincronize seu relógio para ver seu esforço.",
    );
    expect(screen.queryByRole("image")).toBeNull();
    // GARM: one way into the watch screen, in the first block only.
    await fireEvent.press(
      screen.getByRole("button", { name: "Relógio Garmin" }),
    );
    expect(router.push).toHaveBeenCalledWith("/relogio");
  });

  it("treats all-zero quantities and all-zero TRIMP as empty", async () => {
    answer(30, {
      load: load30,
      intensity: {
        distribution: [{ zona: "Aeróbico Leve (Zona 2)", quantidade: 0 }],
      },
      weekly: {
        data: [
          {
            date: "2026-11-30",
            zones: [{ zona: "Aeróbico Leve (Zona 2)", trimp: 0 }],
          },
        ],
      },
    });
    await show();

    await waitFor(() =>
      expect(screen.getAllByText(EMPTY_TEXT)).toHaveLength(2),
    );
  });

  it("keeps each block independent: one loading, one failed and one drawn", async () => {
    const pending = deferred<LoadSeries>();
    loadMock.mockReturnValue(pending.promise);
    intensityMock.mockRejectedValue(new AppApiError("http", { status: 400 }));
    weeklyMock.mockResolvedValue(weekly30);
    await show();

    expect(
      await screen.findByText("Não foi possível carregar este gráfico."),
    ).toBeTruthy();
    expect(
      screen.getByLabelText("Carregando Esforço dos seus treinos"),
    ).toBeTruthy();
    expect(screen.getByLabelText(/^Semana de 30\/11/)).toBeTruthy();
    expect(screen.getAllByText("Tentar de novo")).toHaveLength(1);
  });

  it('retries only the failed block with "Tentar de novo"', async () => {
    loadMock.mockResolvedValue(load30);
    let failures = 1;
    // Only the read of the period fails: the 90 day history answers.
    intensityMock.mockImplementation((days) =>
      days === 30 && failures-- > 0
        ? Promise.reject(new AppApiError("http", { status: 400 }))
        : Promise.resolve(intensity30),
    );
    weeklyMock.mockResolvedValue(weekly30);
    await show();
    await screen.findByText("Não foi possível carregar este gráfico.");

    await fireEvent.press(screen.getByText("Tentar de novo"));

    expect(
      await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%"),
    ).toBeTruthy();
    expect(
      screen.queryByText("Não foi possível carregar este gráfico."),
    ).toBeNull();
    // The period and the history, once each.
    expect(loadMock).toHaveBeenCalledTimes(2);
    expect(weeklyMock).toHaveBeenCalledTimes(2);
  });

  it("an invalid response is a block error, never a partial chart (EVO-22)", async () => {
    loadMock.mockResolvedValue(load30);
    intensityMock.mockRejectedValue(new AppApiError("invalid_response"));
    weeklyMock.mockResolvedValue(weekly30);
    await show();

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByLabelText(/Zona 2 · Leve: \d+ sessões? · /)).toBeNull();
  });
});

describe("TrainingView period (EVO-01, EVO-05)", () => {
  it("starts on 30 days and offers 7, 30 and 90 as tabs", async () => {
    answer(30, happy);
    await show();

    expect(screen.getAllByRole("tab")).toHaveLength(3);
    expect(
      screen.getByRole("tab", { name: "30 dias" }).props.accessibilityState
        .selected,
    ).toBe(true);
    expect(
      screen.getByRole("tab", { name: "7 dias" }).props.accessibilityState
        .selected,
    ).toBe(false);
    await waitFor(() => expect(loadMock).toHaveBeenCalledWith(30));
  });

  it("keeps the current content until the new period answers, then shows only the new one", async () => {
    loadMock.mockImplementation((days) =>
      days === 90 ? gate.load.promise : Promise.resolve(load30),
    );
    intensityMock.mockImplementation((days) =>
      days === 90 ? gate.intensity.promise : Promise.resolve(intensity30),
    );
    weeklyMock.mockImplementation((days) =>
      days === 90 ? gate.weekly.promise : Promise.resolve(weekly30),
    );
    const gate = {
      load: deferred<LoadSeries>(),
      intensity: deferred<Intensity>(),
      weekly: deferred<WeeklyLoad>(),
    };
    await show();
    await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%");

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    expect(loadMock).toHaveBeenCalledWith(90);
    expect(intensityMock).toHaveBeenCalledWith(90);
    expect(weeklyMock).toHaveBeenCalledWith(90);
    expect(
      screen.getByRole("tab", { name: "90 dias" }).props.accessibilityState
        .selected,
    ).toBe(true);
    // the 30-day content stays, with its own period in the text, and a busy indicator shows
    expect(screen.getByLabelText("Zona 2 · Leve: 4 sessões · 67%")).toBeTruthy();
    expect(
      screen.getAllByRole("header", { name: /nos últimos 30 dias/ }),
    ).toHaveLength(2);
    // every block names the period of its own content, so a half-switched screen is never ambiguous
    expect(screen.getAllByText("Últimos 30 dias")).toHaveLength(3);
    expect(screen.queryByText("Últimos 90 dias")).toBeNull();
    expect(screen.getByLabelText("Atualizando Intensidade")).toBeTruthy();
    expect(screen.queryByLabelText(/Zona 4 · Forte/)).toBeNull();

    await act(async () => {
      gate.load.resolve(load90);
      gate.intensity.resolve(intensity90);
      gate.weekly.resolve(weekly90);
    });

    expect(
      await screen.findByLabelText("Zona 4 · Forte: 9 sessões · 100%"),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Zona 2 · Leve: 4 sessões · 67%")).toBeNull();
    expect(screen.queryByLabelText(/Atualizando/)).toBeNull();
    expect(screen.getByText(statusTitle.high)).toBeTruthy();
    expect(
      screen.getByLabelText(/^Semana de 07\/09: 80 pontos de esforço\. Zona 4 · Forte: 80 pontos de esforço/),
    ).toBeTruthy();
    // the 30 day value is gone: in 90 days that week is only the empty bar up to today (ECL-06)
    expect(screen.queryByLabelText(/^Semana de 30\/11: 12 /)).toBeNull();
    expect(
      screen.getByLabelText("Semana de 30/11: 0 pontos de esforço, semana em andamento"),
    ).toBeTruthy();
    expect(
      screen.getAllByRole("header", { name: /nos últimos 90 dias/ }),
    ).toHaveLength(2);
    expect(screen.getAllByText("Últimos 90 dias")).toHaveLength(3);
    expect(screen.queryByText("Últimos 30 dias")).toBeNull();
    expect(screen.getByLabelText(/^Esforço dos seus treinos nos últimos 90 dias/)).toBeTruthy();
  });

  it("while only one block has answered, each block names its own period", async () => {
    const gate = {
      intensity: deferred<Intensity>(),
      weekly: deferred<WeeklyLoad>(),
    };
    loadMock.mockImplementation((days) =>
      Promise.resolve(days === 90 ? load90 : load30),
    );
    intensityMock.mockImplementation((days) =>
      days === 90 ? gate.intensity.promise : Promise.resolve(intensity30),
    );
    weeklyMock.mockImplementation((days) =>
      days === 90 ? gate.weekly.promise : Promise.resolve(weekly30),
    );
    await show();
    await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%");

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    await screen.findByText(statusTitle.high);
    expect(screen.getAllByText("Últimos 90 dias")).toHaveLength(1);
    expect(screen.getAllByText("Últimos 30 dias")).toHaveLength(2);
  });

  it('keeps "Atualizado há" while content from the stored copy is still on screen, and drops it once the answer is fresh', async () => {
    const at = Date.now() - 5 * 60_000;
    await putResponse(mockDb, "7", "charts:calories-over-time:30", load30, at);
    await putResponse(
      mockDb,
      "7",
      "charts:intensity-distribution:30",
      intensity30,
      at,
    );
    await putResponse(mockDb, "7", "charts:training-load:30", weekly30, at);
    const gate = {
      load: deferred<LoadSeries>(),
      intensity: deferred<Intensity>(),
      weekly: deferred<WeeklyLoad>(),
    };
    loadMock.mockImplementation((days) =>
      days === 90
        ? gate.load.promise
        : Promise.reject(new AppApiError("network")),
    );
    intensityMock.mockImplementation((days) =>
      days === 90
        ? gate.intensity.promise
        : Promise.reject(new AppApiError("network")),
    );
    weeklyMock.mockImplementation((days) =>
      days === 90
        ? gate.weekly.promise
        : Promise.reject(new AppApiError("network")),
    );
    await show();
    expect(await screen.findByText("Atualizado há 5 min")).toBeTruthy();

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    expect(screen.getByLabelText("Atualizando Intensidade")).toBeTruthy();
    expect(screen.getByText("Atualizado há 5 min")).toBeTruthy();
    expect(screen.getAllByText("Tentar de novo")).toHaveLength(1);

    await act(async () => {
      gate.load.resolve(load90);
      gate.intensity.resolve(intensity90);
      gate.weekly.resolve(weekly90);
    });

    expect(
      await screen.findByLabelText("Zona 4 · Forte: 9 sessões · 100%"),
    ).toBeTruthy();
    expect(screen.queryByText("Atualizado há", { exact: false })).toBeNull();
  });

  it("a failure of the new period replaces the old content with the error", async () => {
    loadMock.mockImplementation((days) =>
      days === 90
        ? Promise.reject(new AppApiError("http", { status: 400 }))
        : Promise.resolve(load30),
    );
    intensityMock.mockResolvedValue(intensity30);
    weeklyMock.mockResolvedValue(weekly30);
    await show();
    await screen.findByText("Seu ritmo está equilibrado.");

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    expect(
      await screen.findByText("Não foi possível carregar este gráfico."),
    ).toBeTruthy();
    expect(screen.queryByText("Seu ritmo está equilibrado.")).toBeNull();
  });
});

describe("TrainingView theme (EVO-21)", () => {
  it("takes colors from the theme tokens: no literal color in the sources", () => {
    for (const file of [
      "src/features/evolution/components/training-view.tsx",
      "src/features/evolution/components/insight-card.tsx",
      "src/features/evolution/components/rhythm-chart.tsx",
      "src/features/evolution/components/intensity-chart.tsx",
      "src/features/evolution/components/weeks-chart.tsx",
      "src/components/ui/segmented-control.tsx",
    ]) {
      const source = fs.readFileSync(
        path.join(__dirname, "../..", file),
        "utf8",
      );
      expect(source).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
      expect(source).not.toMatch(/(rgb|hsl)a?\(/);
      expect(source).not.toMatch(
        /['"](white|black|red|green|blue|gray|grey|orange|yellow|purple|transparent)['"]/i,
      );
      expect(source).toContain("useTheme");
    }
  });
});

const weekly3: WeeklyLoad = {
  data: [
    {
      date: "2026-11-16",
      zones: [{ zona: "Recuperação Ativa (Zona 1)", trimp: 40 }],
    },
    {
      date: "2026-11-23",
      zones: [
        { zona: "Aeróbico Moderado (Zona 3)", trimp: 120.4 },
        { zona: "Recuperação Ativa (Zona 1)", trimp: 408 },
      ],
    },
    {
      date: "2026-11-30",
      zones: [{ zona: "Aeróbico Leve (Zona 2)", trimp: 12 }],
    },
  ],
};
const LATEST_HEADING = "Semana de 30/11 a 06/12: 12 pontos";
const MIDDLE_HEADING = "Semana de 23/11 a 29/11: 528 pontos";
const FORBIDDEN =
  /ACWR|Risco alto|Carga aguda|Carga crônica|Carga por semana|Carga de treino/;

describe("TrainingView plain language (ECL-01, ECL-02, ECL-04, ECL-05)", () => {
  it("names the three blocks and says what each one shows, with the unit", async () => {
    answer(30, { ...happy, weekly: weekly3 });
    await show();
    await screen.findByText("Seu ritmo está equilibrado.");

    for (const [title, subtitle] of [
      [
        "Esforço dos seus treinos",
        "Compara os últimos 7 dias com a sua média das últimas 4 semanas.",
      ],
      ["Intensidade", "Quantas sessões em cada nível de esforço do coração."],
      [
        "Esforço por semana",
        "Pontos de esforço de cada semana, divididos por nível de esforço do coração.",
      ],
    ]) {
      expect(
        screen.getByRole("header", { name: new RegExp(`^${title}`) }),
      ).toBeTruthy();
      expect(screen.getByText(subtitle)).toBeTruthy();
    }
    expect(screen.getByText("pontos de esforço")).toBeTruthy(); // weekly axis unit
    expect(
      JSON.stringify(screen.toJSON()).includes("pontos de esforço por dia"), // load axis unit
    ).toBe(true);
  });

  it.each(["optimal", "low", "moderate", "high", "unknown"] as const)(
    "writes none of the old terms on screen for the status %s, in text or in labels",
    async (status) => {
      answer(30, {
        ...happy,
        load: { data: [point("2026-12-01", 5, 4, 1.6, status)] },
        weekly: weekly3,
      });
      await show();
      await screen.findByText(statusTitle[status]);

      expect(JSON.stringify(screen.toJSON())).not.toMatch(FORBIDDEN);
    },
  );

  it("writes the category of the highlight besides its icon, never only a color (EVI-05, EVI-13)", async () => {
    answer(30, {
      ...happy,
      load: { data: [point("2026-12-01", 5, 4, 1.6, "high")] },
    });
    await render(<Harness />, { wrapper });

    expect(await screen.findByLabelText(`Ponto de atenção: ${statusTitle.high}`)).toBeTruthy();
    expect(screen.getByText("Ponto de atenção")).toBeTruthy();
  });
});

describe("TrainingView: the glyph of each status (ECL-02)", () => {
  it.each([
    ["optimal", "icon-Repeat"],
    ["low", "icon-Shuffle"],
    ["moderate", "icon-TriangleAlert"],
    ["high", "icon-TriangleAlert"],
    ["unknown", "icon-CircleHelp"],
  ] as const)("%s draws %s", async (status, glyph) => {
    answer(30, {
      ...happy,
      load: { data: [point("2026-12-01", 5, 4, 1.0, status)] },
    });
    // Closed: only the highlight of the load block draws an icon.
    await render(<Harness />, { wrapper });

    await screen.findByText(statusTitle[status]);
    expect(screen.getAllByTestId(glyph).length).toBeGreaterThan(0);
  });
});

const statusTitle = {
  optimal: "Seu ritmo está equilibrado.",
  low: "Você treinou menos do que costuma.",
  moderate: "Você treinou mais do que costuma.",
  high: "Seu ritmo está bem acima do habitual. Converse com seu treinador.",
  unknown: "Ainda não há referência para comparar o seu ritmo.",
} as const;

describe('TrainingView "Como ler" (ECL-03, ECL-04)', () => {
  it("each block has a closed help button; opening it shows the explanation with the technical term", async () => {
    answer(30, { ...happy, weekly: weekly3 });
    await show();
    await screen.findByText("Seu ritmo está equilibrado.");

    const buttons = screen.getAllByRole("button", { name: /^Como ler/ });
    expect(buttons).toHaveLength(3);
    for (const button of buttons)
      expect(button.props.accessibilityState.expanded).toBe(false);
    expect(screen.queryByText(/ACWR/)).toBeNull();

    await fireEvent.press(
      screen.getByRole("button", {
        name: "Como ler: esforço dos seus treinos",
      }),
    );
    expect(screen.getByText(/ACWR/)).toBeTruthy();
    expect(screen.getByText(/TRIMP/)).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", {
        name: "Como ler: zonas de esforço do coração",
      }),
    );
    expect(
      screen.getByText(
        /compara a frequência cardíaca média da sessão com a sua frequência máxima, estimada pela sua idade ou pelos picos dos seus treinos/,
      ),
    ).toBeTruthy();
    expect(screen.getByText(/90% ou mais/)).toBeTruthy();

    await fireEvent.press(
      screen.getByRole("button", { name: "Como ler: esforço por semana" }),
    );
    expect(screen.getByText(/Cada barra é uma semana/)).toBeTruthy();
  });
});

describe("TrainingView weekly detail (ECL-05, ECL-06, ECL-07)", () => {
  it("starts on the most recent week, in progress, and lists only the zones with points", async () => {
    answer(30, { ...happy, weekly: weekly3 });
    await show();

    expect(await screen.findByText(LATEST_HEADING)).toBeTruthy();
    expect(screen.getByText("semana em andamento")).toBeTruthy();
    expect(screen.getAllByText("Zona 2 · Leve: 12 pontos")).toHaveLength(1);
    expect(screen.queryByText(/Zona 3 · Moderada: /)).toBeNull();
    expect(
      screen.getByTestId("column-2026-11-30").props.accessibilityState.selected,
    ).toBe(true);
  });

  it("a tap on another week changes the card, the selection and drops the in-progress note", async () => {
    answer(30, { ...happy, weekly: weekly3 });
    await show();
    await screen.findByText(LATEST_HEADING);

    await fireEvent.press(screen.getByTestId("column-2026-11-23"));

    expect(screen.getByText(MIDDLE_HEADING)).toBeTruthy();
    expect(screen.queryByText(LATEST_HEADING)).toBeNull();
    expect(screen.getByText("Zona 1 · Muito leve: 408 pontos")).toBeTruthy();
    expect(screen.getByText("Zona 3 · Moderada: 120 pontos")).toBeTruthy();
    expect(screen.queryByText("semana em andamento")).toBeNull();
    expect(
      screen.getByTestId("column-2026-11-23").props.accessibilityState.selected,
    ).toBe(true);
    expect(
      screen.getByTestId("column-2026-11-30").props.accessibilityState.selected,
    ).toBe(false);
  });

  it("the previous and next buttons (44 pt) move the selection and stop at the ends", async () => {
    answer(30, { ...happy, weekly: weekly3 });
    await show();
    await screen.findByText(LATEST_HEADING);

    expect(
      screen.getByRole("button", { name: "Próxima semana" }).props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(
      StyleSheet.flatten(
        screen.getByRole("button", { name: "Semana anterior" }).props.style,
      ),
    ).toMatchObject({
      width: 44,
      height: 44,
    });
    await fireEvent.press(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    expect(screen.getByText(MIDDLE_HEADING)).toBeTruthy();
    await fireEvent.press(
      screen.getByRole("button", { name: "Semana anterior" }),
    );
    expect(screen.getByText("Semana de 16/11 a 22/11: 40 pontos")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Semana anterior" }).props
        .accessibilityState.disabled,
    ).toBe(true);
    await fireEvent.press(
      screen.getByRole("button", { name: "Próxima semana" }),
    );
    expect(screen.getByText(MIDDLE_HEADING)).toBeTruthy();
  });

  it("a single week shows its bar and its card, with both step buttons disabled", async () => {
    answer(30, happy);
    await show();

    expect(await screen.findByText(LATEST_HEADING)).toBeTruthy();
    expect(screen.getAllByTestId(/^column-/)).toHaveLength(1);
    expect(
      screen.getByRole("button", { name: "Próxima semana" }).props
        .accessibilityState.disabled,
    ).toBe(true);
    expect(
      screen.getByRole("button", { name: "Semana anterior" }).props
        .accessibilityState.disabled,
    ).toBe(true);
  });

  const NO_WORKOUT = "Nenhum treino com frequência cardíaca nesta semana.";
  const columns = () =>
    screen.getAllByTestId(/^column-/).map((column) => column.props.testID);

  it("shows the weeks without training as empty bars up to today, each saying so", async () => {
    answer(30, { ...happy, weekly: { data: [weekly3.data[0]] } });
    await show();

    expect(
      await screen.findByText("Semana de 30/11 a 06/12: 0 pontos"),
    ).toBeTruthy();
    expect(screen.getByText(NO_WORKOUT)).toBeTruthy();
    expect(columns()).toEqual([
      "column-2026-11-16",
      "column-2026-11-23",
      "column-2026-11-30",
    ]);
    expect(
      screen.getByLabelText("Semana de 23/11: 0 pontos de esforço"),
    ).toBeTruthy();

    await fireEvent.press(screen.getByTestId("column-2026-11-16"));
    expect(screen.getByText("Semana de 16/11 a 22/11: 40 pontos")).toBeTruthy();
    expect(screen.queryByText(NO_WORKOUT)).toBeNull();
  });

  it("a stored copy is filled only up to the week of the day it was read", async () => {
    const at = new Date(2026, 10, 25, 12, 0, 0).getTime();
    await putResponse(
      mockDb,
      "7",
      "charts:training-load:30",
      { data: [weekly3.data[0]] },
      at,
    );
    answer(30, happy);
    weeklyMock.mockRejectedValue(new AppApiError("network"));
    await show();

    expect(
      await screen.findByText("Semana de 23/11 a 29/11: 0 pontos"),
    ).toBeTruthy();
    expect(columns()).toEqual(["column-2026-11-16", "column-2026-11-23"]);
  });

  it("labels each column for the screen reader with the full term and the unit", async () => {
    answer(30, { ...happy, weekly: weekly3 });
    await show();
    await screen.findByText(LATEST_HEADING);

    expect(
      screen.getByLabelText(
        "Semana de 23/11: 528 pontos de esforço. Zona 1 · Muito leve: 408 pontos de esforço; Zona 3 · Moderada: 120 pontos de esforço",
      ),
    ).toBeTruthy();
  });

  it("changing the period returns to the most recent week of the new period", async () => {
    loadMock.mockResolvedValue(load30);
    intensityMock.mockResolvedValue(intensity30);
    weeklyMock.mockImplementation((days) =>
      Promise.resolve(
        days === 90
          ? {
              data: [
                ...weekly3.data,
                { date: "2026-11-09", zones: weekly3.data[0].zones },
              ],
            }
          : weekly3,
      ),
    );
    await show();
    await screen.findByText(LATEST_HEADING);
    await fireEvent.press(screen.getByTestId("column-2026-11-16"));
    expect(screen.getByText("Semana de 16/11 a 22/11: 40 pontos")).toBeTruthy();

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    await waitFor(() =>
      expect(screen.getByTestId("column-2026-11-09")).toBeTruthy(),
    );
    expect(screen.getByText(LATEST_HEADING)).toBeTruthy();
    expect(
      screen.getByTestId("column-2026-11-30").props.accessibilityState.selected,
    ).toBe(true);

    // going back to the first period does not bring the old pick back
    await fireEvent.press(screen.getByRole("tab", { name: "30 dias" }));
    await waitFor(() =>
      expect(screen.queryByTestId("column-2026-11-09")).toBeNull(),
    );
    expect(screen.getByText(LATEST_HEADING)).toBeTruthy();
  });

  it("writes no number over the bars at 7, 30 and 90 days (14 weeks)", async () => {
    const many: WeeklyLoad = {
      data: Array.from({ length: 14 }, (_, i) => ({
        date: new Date(Date.UTC(2026, 8, 7 + i * 7)).toISOString().slice(0, 10),
        zones: [{ zona: "Aeróbico Leve (Zona 2)", trimp: 100 + i * 7.5 }],
      })),
    };
    answer(30, { ...happy, weekly: many });
    await show();
    await screen.findAllByTestId(/^column-/);

    expect(screen.getAllByTestId(/^column-/)).toHaveLength(14);
    for (const column of screen.getAllByTestId(/^column-/))
      expect(
        within(column).queryAllByText(/./, { includeHiddenElements: true }),
      ).toEqual([]);
  });
});

describe("TrainingView history of 90 days (EVI-17, EVI-20, EVI-22)", () => {
  const year: LoadSeries = {
    data: [
      point("2026-10-20", 90, 90, 1, "optimal"),
      point("2026-11-28", 8, 6, 1.3, "optimal"),
      point("2026-12-02", 6, 4, 1.24, "optimal"),
    ],
  };
  const byDays = (history: () => Promise<LoadSeries>) =>
    loadMock.mockImplementation((days) => (days === 90 ? history() : Promise.resolve(load30)));
  const chart = () => screen.getByLabelText(/^Esforço dos seus treinos nos últimos 30 dias, de /).props.accessibilityLabel as string;

  it("draws the last days of the 90 day series, not the short one of the period", async () => {
    answer(30, happy);
    byDays(() => Promise.resolve(year));
    await show();

    await screen.findByText("Seu ritmo está equilibrado.");
    expect(chart()).toContain("de 28/11 a 02/12");
  });

  it.each([
    ["fails", () => Promise.reject(new AppApiError("http", { status: 400 }))],
    ["ends before the period", () => Promise.resolve({ data: [year.data[0]] })],
  ])("draws the read of the period when the history %s", async (_, history) => {
    answer(30, happy);
    byDays(history);
    await show();

    await screen.findByText("Seu ritmo está equilibrado.");
    expect(chart()).toContain("de 01/12 a 02/12");
  });

  it("shows the highlight of the weeks from the history, and none without it", async () => {
    answer(30, happy);
    await show();
    expect(await screen.findByText("Ainda não há 4 semanas completas para comparar.")).toBeTruthy();
  });

  it("says nothing about the weeks when the history of weeks fails", async () => {
    answer(30, happy);
    weeklyMock.mockImplementation((days) =>
      days === 90 ? Promise.reject(new AppApiError("http", { status: 400 })) : Promise.resolve(weekly30),
    );
    await show();

    await screen.findByText(/^Semana de 30\/11 a 06\/12/);
    expect(screen.queryByText(/semanas completas para comparar/)).toBeNull();
  });
});

describe("TrainingView with an old history (EVI-22)", () => {
  const DAY = 86_400_000;
  const failing = () => Promise.reject(new AppApiError("http", { status: 500 }));
  const onlyHistoryFails = () => {
    loadMock.mockImplementation((days) => (days === 90 ? failing() : Promise.resolve({ data: [point("2026-12-02", 19, 10, 1.9, "high")] })));
    intensityMock.mockImplementation((days) => (days === 90 ? failing() : Promise.resolve(intensity30)));
    weeklyMock.mockImplementation((days) => (days === 90 ? failing() : Promise.resolve(weekly30)));
  };
  const store = async (days: number) => {
    const at = Date.now() - days * DAY;
    await putResponse(mockDb, "7", "charts:calories-over-time:90", { data: [point("2026-12-02", 10, 10, 1, "optimal")] }, at);
    await putResponse(mockDb, "7", "charts:intensity-distribution:90", intensity90, at);
    await putResponse(mockDb, "7", "charts:training-load:90", weekly90, at);
  };

  it("never shows nor compares a copy read on an earlier day than the period", async () => {
    await store(12);
    onlyHistoryFails();
    await show();

    expect(await screen.findByText(statusTitle.high)).toBeTruthy();
    await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%");
    await screen.findByText(/^Semana de 30\/11 a 06\/12/);
    expect(screen.queryByText(statusTitle.optimal)).toBeNull();
    expect(screen.queryByText(/dias anteriores/)).toBeNull();
    expect(screen.queryByText(/semanas completas para comparar/)).toBeNull();
    expect(screen.queryByText("Atualizado há", { exact: false })).toBeNull();
  });

  it("never mixes a stored history into a period read from the server, even a copy of today", async () => {
    await store(0);
    onlyHistoryFails();
    await show();

    expect(await screen.findByText(statusTitle.high)).toBeTruthy();
    await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%");
    expect(screen.queryByText(statusTitle.optimal)).toBeNull();
    expect(screen.queryByText(/dias anteriores/)).toBeNull();
    expect(screen.queryByText("Atualizado há", { exact: false })).toBeNull();
  });

  it("never compares an old stored period with a newer history", async () => {
    const old = Date.now() - 21 * DAY;
    await putResponse(mockDb, "7", "charts:intensity-distribution:30", { distribution: [{ zona: "Recuperação Ativa (Zona 1)", quantidade: 10 }] }, old);
    const yesterday = Date.now() - DAY;
    await putResponse(mockDb, "7", "charts:intensity-distribution:90", intensity90, yesterday);
    loadMock.mockRejectedValue(new AppApiError("network"));
    intensityMock.mockRejectedValue(new AppApiError("network"));
    weeklyMock.mockRejectedValue(new AppApiError("network"));
    await show();

    await screen.findByLabelText("Zona 1 · Muito leve: 10 sessões · 100%");
    expect(screen.queryByText(/dias anteriores/)).toBeNull();
  });

  it("uses the stored history with a stored period of the same day, offline, and labels it", async () => {
    await putResponse(mockDb, "7", "charts:calories-over-time:30", load30, Date.now());
    await putResponse(mockDb, "7", "charts:intensity-distribution:30", intensity30, Date.now());
    await putResponse(mockDb, "7", "charts:training-load:30", weekly30, Date.now());
    await store(0);
    loadMock.mockRejectedValue(new AppApiError("network"));
    intensityMock.mockRejectedValue(new AppApiError("network"));
    weeklyMock.mockRejectedValue(new AppApiError("network"));
    await show();

    expect(await screen.findByText("Atualizado há", { exact: false })).toBeTruthy();
    // The stored weeks of the history feed the comparison.
    expect(screen.getByText(/^Na semana de 23\/11 a 29\/11 você fez menos esforço/)).toBeTruthy();
  });

  it("waits for the first history read, and never blanks a chart drawn without it", async () => {
    const gate = deferred<LoadSeries>();
    let history: () => Promise<LoadSeries> = () => gate.promise;
    answer(30, happy);
    loadMock.mockImplementation((days) => (days === 90 ? history() : Promise.resolve(load30)));
    await show();
    await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%");
    expect(screen.getByLabelText("Carregando Esforço dos seus treinos")).toBeTruthy();

    await act(async () => gate.reject(new AppApiError("http", { status: 400 })));
    await screen.findByText(statusTitle.optimal);

    const again = deferred<LoadSeries>();
    history = () => again.promise;
    await act(async () => void client.refetchQueries({ queryKey: ["charts"], type: "active" }));
    expect(screen.queryByLabelText("Carregando Esforço dos seus treinos")).toBeNull();
    expect(screen.getByText(statusTitle.optimal)).toBeTruthy();
    await act(async () => again.resolve(load30));
  });

  it("shows the trend at 7 days, read from the whole history", async () => {
    const day = (i: number) => new Date(Date.UTC(2026, 10, 3 + i)).toISOString().slice(0, 10);
    const history: LoadSeries = { data: Array.from({ length: 30 }, (_, i) => point(day(i), i + 1, 10, 1, "optimal")) };
    answer(30, happy);
    loadMock.mockImplementation(() => Promise.resolve(history));
    await show();
    await fireEvent.press(screen.getByRole("tab", { name: "7 dias" }));

    await waitFor(() => expect(screen.getAllByText("Últimos 7 dias").length).toBeGreaterThan(0));
    expect(await screen.findByText("Comparado com 7 dias antes, seu esforço recente subiu.")).toBeTruthy();
  });

  it("calls a week that ended after the copy was read incomplete, not in progress", async () => {
    await putResponse(mockDb, "7", "charts:training-load:30", { data: [weekly3.data[1]] }, new Date(2026, 10, 25, 12).getTime());
    answer(30, happy);
    weeklyMock.mockRejectedValue(new AppApiError("network"));
    await show();

    expect(await screen.findByText("semana incompleta")).toBeTruthy();
    expect(screen.queryByText("semana em andamento")).toBeNull();
  });
});

describe("TrainingView chart marks (EVI-09, EVI-10, EVI-18, EVI-19, ECL-05..07)", () => {
  const hidden = { includeHiddenElements: true };

  it("draws a dated vertical line for each date, both axes and the two shades in their colors", async () => {
    answer(30, happy);
    loadMock.mockResolvedValue({ data: [point("2026-12-01", 3, 6, 0.5, "low"), point("2026-12-02", 2, 6, 0.33, "low")] });
    await render(<Harness />, { wrapper });
    await screen.findByText(statusTitle.low);

    const labels = screen.getAllByTestId("date-label", hidden);
    expect(screen.getAllByTestId("date-line", hidden)).toHaveLength(labels.length);
    expect(screen.getByTestId("axis-x", hidden)).toBeTruthy();
    expect(screen.getByTestId("axis-y", hidden)).toBeTruthy();
    const fill = (id: string) => JSON.stringify(screen.getByTestId(id, hidden).props.fill);
    expect(fill("area-above")).not.toBe(fill("area-below"));
    expect(screen.getByLabelText(/os últimos 7 dias ficaram abaixo da média de 4 semanas\.$/)).toBeTruthy();
  });

  it("warns what the intensity does not measure and names a tie in the header", async () => {
    answer(30, happy);
    intensityMock.mockResolvedValue({
      distribution: [
        { zona: "Aeróbico Leve (Zona 2)", quantidade: 3 },
        { zona: "Recuperação Ativa (Zona 1)", quantidade: 3 },
      ],
    });
    await show();

    expect(await screen.findByText(/não mede o peso levantado na musculação/)).toBeTruthy();
    expect(screen.getByRole("header", { name: /Empate: Zona 1 · Muito leve e Zona 2 · Leve\./ })).toBeTruthy();
  });

  it("writes the weeks of the axis and the zone names, outlines the picked week and leaves incomplete weeks out of the largest", async () => {
    answer(30, {
      ...happy,
      weekly: { data: [weekly3.data[0], weekly3.data[1], { date: "2026-11-30", zones: [{ zona: "Aeróbico Leve (Zona 2)", trimp: 999 }] }] },
    });
    await show();
    await screen.findByText(/^Semana de 30\/11 a 06\/12/);

    expect(screen.getByText("semana de 16/11")).toBeTruthy();
    expect(screen.getByText("semana de 30/11")).toBeTruthy();
    expect(screen.getByText("Zona 3 · Moderada")).toBeTruthy();
    const width = (id: string) => StyleSheet.flatten(screen.getByTestId(id, hidden).props.style).borderWidth;
    expect(width("column-2026-11-30")).toBe(2);
    expect(width("column-2026-11-23")).toBe(0);
    expect(width("week-bar-2026-11-30")).toBe(2);
    expect(screen.getByRole("header", { name: /Maior: semana de 23\/11, 528 pontos de esforço\. Última: semana de 30\/11/ })).toBeTruthy();
  });

  it("keeps the dashed outline of a running week without points", async () => {
    answer(30, { ...happy, weekly: { data: [weekly3.data[0]] } });
    await show();
    await screen.findByText(/^Semana de 30\/11 a 06\/12: 0 pontos/);

    expect(StyleSheet.flatten(screen.getByTestId("week-bar-2026-11-30", hidden).props.style)).toMatchObject({
      borderWidth: 2,
      borderStyle: "dashed",
      minHeight: 8,
    });
  });

  it("draws at most 120 points of a series (EVO-23)", async () => {
    const day = (i: number) => new Date(Date.UTC(2026, 4, 17 + i)).toISOString().slice(0, 10);
    await render(<RhythmChart series={Array.from({ length: 200 }, (_, i) => point(day(i), i, 1, 1, "optimal"))} days={90} />);

    const path = screen.getByTestId("recent-line").props.d as string;
    expect(path.slice(1).trim().split(/\s+/)).toHaveLength(240);
  });
});

describe("TrainingView comparisons with the history", () => {
  const hidden = { includeHiddenElements: true };
  const week = (date: string, trimp: number) => ({ date, zones: [{ zona: "Aeróbico Leve (Zona 2)", trimp }] });
  // Five complete weeks before the running one, all with effort.
  const weeks: WeeklyLoad = {
    data: [week("2026-10-26", 100), week("2026-11-02", 100), week("2026-11-09", 100), week("2026-11-16", 100), week("2026-11-23", 300)],
  };

  it("draws the usual line, tags the highest and lowest week and writes the value axis", async () => {
    answer(30, { ...happy, weekly: weeks });
    await show();
    await screen.findByText(/^Semana de 30\/11 a 06\/12/);

    expect(screen.getByText(/^Linha tracejada: seu habitual, \d+ pontos por semana/)).toBeTruthy();
    expect(screen.getByLabelText(/^Semana de 23\/11: 300 pontos.*maior esforço$/)).toBeTruthy();
    expect(screen.getByLabelText(/^Semana de 16\/11.*menor esforço$|^Semana de 09\/11.*menor esforço$|^Semana de 02\/11.*menor esforço$/)).toBeTruthy();
    // Three whole marks above 300 points (ECL-05).
    for (const mark of ["0", "200", "400"]) expect(screen.getByText(mark, hidden)).toBeTruthy();
  });

  it("leaves the week cut by the day a history copy was read out of the comparison", async () => {
    const at = new Date(2026, 10, 25, 12).getTime();
    await putResponse(mockDb, "7", "charts:training-load:30", weeks, at);
    await putResponse(mockDb, "7", "charts:training-load:90", weeks, at);
    answer(30, happy);
    weeklyMock.mockRejectedValue(new AppApiError("network"));
    loadMock.mockRejectedValue(new AppApiError("network"));
    intensityMock.mockRejectedValue(new AppApiError("network"));
    await show();

    await screen.findByText(/^Semana de 23\/11/);
    expect(screen.queryByText(/^Na semana de 23\/11/)).toBeNull();
    expect(screen.getByText(/^Na semana de 16\/11 a 22\/11/)).toBeTruthy();
  });

  it("warns that a history shorter than 4 weeks can change a lot (EVI-08)", async () => {
    answer(30, happy);
    weeklyMock.mockResolvedValue({ data: [week("2026-11-23", 100)] });
    await show();

    expect(await screen.findByText("Seu histórico ainda é curto, então este ritmo pode mudar bastante.")).toBeTruthy();
  });

  it("opens an intensity row in a target of at least 44 pt (EVI-14)", async () => {
    answer(30, happy);
    await show();

    const row = await screen.findByRole("button", { name: "Zona 2 · Leve: 4 sessões · 67%" });
    expect(StyleSheet.flatten(row.props.style).minHeight).toBeGreaterThanOrEqual(44);
  });

  it('"Tentar de novo" of the stored copy rereads the 90 day history too', async () => {
    await putResponse(mockDb, "7", "charts:calories-over-time:30", load30, Date.now());
    await putResponse(mockDb, "7", "charts:calories-over-time:90", load30, Date.now());
    loadMock.mockRejectedValue(new AppApiError("network"));
    intensityMock.mockRejectedValue(new AppApiError("network"));
    weeklyMock.mockRejectedValue(new AppApiError("network"));
    await show();
    await screen.findByText("Atualizado há", { exact: false });
    loadMock.mockClear();

    await fireEvent.press(screen.getByText("Tentar de novo", { exact: true }));

    await waitFor(() => expect(loadMock.mock.calls.map(([days]) => days).sort()).toEqual([30, 90]));
  });
});

describe("TrainingView kept open across days (EVI-22)", () => {
  const strong = { distribution: [{ zona: "Anaeróbico (Zona 4)", quantidade: 10 }] };
  const light = { distribution: [{ zona: "Recuperação Ativa (Zona 1)", quantidade: 90 }] };
  const openThenSevenDaysLater = async (history: () => Promise<Intensity>) => {
    jest.setSystemTime(new Date(2026, 10, 28, 12));
    answer(30, happy);
    intensityMock.mockImplementation((days) => Promise.resolve(days === 90 ? light : intensity30));
    await show();
    await screen.findByLabelText("Zona 2 · Leve: 4 sessões · 67%");

    jest.setSystemTime(new Date(2026, 11, 2, 12));
    intensityMock.mockImplementation((days) => (days === 90 ? history() : Promise.resolve(strong)));
    await fireEvent.press(screen.getByRole("tab", { name: "7 dias" }));
    await screen.findByLabelText("Zona 4 · Forte: 10 sessões · 100%");
  };

  it("rereads the history kept in memory before comparing with it", async () => {
    await openThenSevenDaysLater(() => Promise.resolve({ distribution: [{ zona: "Anaeróbico (Zona 4)", quantidade: 20 }, ...light.distribution] }));

    // 10 of the 100 earlier sessions were strong, never 0% from the reading of 28/11.
    expect(await screen.findByText(/forte eram 10% nos 83 dias anteriores e agora são 100%/)).toBeTruthy();
  });

  it("compares nothing when the history cannot be reread", async () => {
    await openThenSevenDaysLater(() => Promise.reject(new AppApiError("http", { status: 400 })));

    expect(screen.queryByText(/dias anteriores/)).toBeNull();
  });
});
