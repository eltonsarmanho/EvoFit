import fs from "fs";
import path from "path";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import {
  act,
  fireEvent,
  render,
  screen,
  waitFor,
} from "@testing-library/react-native";
import { useState, type ReactNode } from "react";

import {
  ADVICE_TEXT,
  EMPTY_TEXT,
  TrainingView,
} from "@/features/evolution/components/training-view";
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

jest.mock("@/features/training/outbox", () => ({ getLocalDb: () => mockDb }));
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
    point("2026-09-01", 30, 20, 1.8, "high"),
    point("2026-09-02", 31, 21, 1.8, "high"),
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

const happy = { load: load30, intensity: intensity30, weekly: weekly30 };

beforeEach(async () => {
  mockDb = await createSqliteDb();
  await migrate(mockDb);
  client = new QueryClient();
  for (const mock of [loadMock, intensityMock, weeklyMock]) mock.mockReset();
});
afterEach(() => {
  client.clear();
  mockDb.close();
});

describe("TrainingView with data (EVO-02..04, EVO-07)", () => {
  it("shows the status of the last day, the ACWR with one decimal and the advice line", async () => {
    answer(30, happy);
    await render(<Harness />, { wrapper });

    expect(await screen.findByText("Zona ótima")).toBeTruthy();
    expect(screen.getByText("ACWR 1,2")).toBeTruthy();
    expect(screen.getByText("em 02/12")).toBeTruthy();
    expect(screen.getByText(ADVICE_TEXT)).toBeTruthy();
    expect(ADVICE_TEXT).toBe("Orientação geral: fale com seu treinador.");
    expect(screen.getByText("Carga aguda")).toBeTruthy();
    expect(screen.getByText("Carga crônica")).toBeTruthy();
  });

  it("draws the intensity zones from 0 to 5 with their quantity and long name for the screen reader", async () => {
    answer(30, happy);
    await render(<Harness />, { wrapper });

    expect(
      await screen.findByLabelText("Recuperação Ativa (Zona 1): 2"),
    ).toBeTruthy();
    expect(screen.getByLabelText("Aeróbico Leve (Zona 2): 4")).toBeTruthy();
    const labels = screen
      .getAllByText(/^Zona \d$/)
      .map((node) => node.props.children);
    expect(labels.indexOf("Zona 1")).toBeLessThan(labels.indexOf("Zona 2"));
  });

  it("draws the weekly stacks with the total of each week in the label, not over the bar", async () => {
    answer(30, happy);
    await render(<Harness />, { wrapper });

    expect(
      await screen.findByLabelText(
        "Semana de 30/11: 12 pontos de esforço. Zona 2 · Leve: 12 pontos de esforço",
      ),
    ).toBeTruthy();
    expect(screen.queryByText("12,0")).toBeNull();
  });

  it("gives each chart a text alternative with period, extremes and last value", async () => {
    answer(30, happy);
    await render(<Harness />, { wrapper });

    await screen.findByText("Zona ótima");
    const image = screen.getByRole("image");
    expect(image.props.accessibilityLabel).toBe(
      "Esforço dos seus treinos nos últimos 30 dias, de 01/12 a 02/12. " +
        "Últimos 7 dias, em pontos de esforço: mínimo 5, máximo 6, último 6. Média de 4 semanas, em pontos de esforço: mínimo 4, máximo 4, último 4.",
    );
    expect(
      screen.getByRole("header", {
        name: /^Intensidade\. Sessões por zona nos últimos 30 dias\./,
      }),
    ).toBeTruthy();
    expect(
      screen.getByRole("header", {
        name: /^Carga por semana\. Esforço por semana nos últimos 30 dias/,
      }),
    ).toBeTruthy();
  });

  it('shows "Sem referência" and no number when the ACWR of the last day is null', async () => {
    answer(30, {
      ...happy,
      load: { data: [point("2026-12-01", 5, 4, null, "unknown")] },
    });
    await render(<Harness />, { wrapper });

    expect(await screen.findByText("Sem referência")).toBeTruthy();
    expect(screen.getByText("em 01/12")).toBeTruthy();
    expect(screen.queryByText(/ACWR/)).toBeNull();
  });

  it.each([
    ["optimal", "Zona ótima"],
    ["low", "Subcarga"],
    ["moderate", "Atenção"],
    ["high", "Risco alto"],
  ] as const)('shows the status %s as "%s"', async (status, text) => {
    answer(30, {
      ...happy,
      load: { data: [point("2026-12-01", 5, 4, 1.1, status)] },
    });
    await render(<Harness />, { wrapper });

    expect(await screen.findByText(text)).toBeTruthy();
  });
});

describe("TrainingView zone colors and point cap (EVO-03, EVO-23)", () => {
  it("paints each intensity bar with the token of its own zone", async () => {
    answer(30, happy);
    await render(<Harness />, { wrapper });

    await screen.findByLabelText("Aeróbico Leve (Zona 2): 4");
    expect(screen.getByTestId("bar-1")).toHaveStyle({
      backgroundColor: palette.light.zone1,
    });
    expect(screen.getByTestId("bar-2")).toHaveStyle({
      backgroundColor: palette.light.zone2,
    });
  });

  it("draws at most 120 points of the load series and keeps the last day", async () => {
    const day = (i: number) =>
      new Date(Date.UTC(2026, 0, 1 + i)).toISOString().slice(0, 10);
    const long: LoadSeries = {
      data: Array.from({ length: 200 }, (_, i) =>
        point(day(i), i, i / 2, 1, "optimal"),
      ),
    };
    answer(30, { ...happy, load: long });
    await render(<Harness />, { wrapper });

    await screen.findByText("Zona ótima");
    expect(screen.getAllByTestId("point-Carga aguda")).toHaveLength(120);
    expect(screen.getAllByTestId("point-Carga crônica")).toHaveLength(120);
    const labels = screen
      .getAllByTestId("x-label")
      .map(
        (node) =>
          (node.children[0] as unknown as { props: { content: string } }).props
            .content,
      );
    expect(labels).toEqual([formatDate(day(0)), formatDate(day(199))]);
  });
});

describe("TrainingView states (EVO-06)", () => {
  it("shows the empty message in the three blocks when there is no device data", async () => {
    answer(30, {
      load: { data: [] },
      intensity: { distribution: [] },
      weekly: { data: [] },
    });
    await render(<Harness />, { wrapper });

    await waitFor(() =>
      expect(screen.getAllByText(EMPTY_TEXT)).toHaveLength(3),
    );
    expect(EMPTY_TEXT).toBe(
      "Sem atividades de dispositivo neste período. Conecte seu relógio pelo site para ver sua carga.",
    );
    expect(screen.queryByRole("image")).toBeNull();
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
    await render(<Harness />, { wrapper });

    await waitFor(() =>
      expect(screen.getAllByText(EMPTY_TEXT)).toHaveLength(2),
    );
  });

  it("keeps each block independent: one loading, one failed and one drawn", async () => {
    const pending = deferred<LoadSeries>();
    loadMock.mockReturnValue(pending.promise);
    intensityMock.mockRejectedValue(new AppApiError("http", { status: 400 }));
    weeklyMock.mockResolvedValue(weekly30);
    await render(<Harness />, { wrapper });

    expect(
      await screen.findByText("Não foi possível carregar este gráfico."),
    ).toBeTruthy();
    expect(screen.getByLabelText("Carregando Carga de treino")).toBeTruthy();
    expect(screen.getByLabelText(/^Semana de 30\/11/)).toBeTruthy();
    expect(screen.getAllByText("Tentar de novo")).toHaveLength(1);
  });

  it('retries only the failed block with "Tentar de novo"', async () => {
    loadMock.mockResolvedValue(load30);
    intensityMock
      .mockRejectedValueOnce(new AppApiError("http", { status: 400 }))
      .mockResolvedValue(intensity30);
    weeklyMock.mockResolvedValue(weekly30);
    await render(<Harness />, { wrapper });
    await screen.findByText("Não foi possível carregar este gráfico.");

    await fireEvent.press(screen.getByText("Tentar de novo"));

    expect(
      await screen.findByLabelText("Aeróbico Leve (Zona 2): 4"),
    ).toBeTruthy();
    expect(
      screen.queryByText("Não foi possível carregar este gráfico."),
    ).toBeNull();
    expect(loadMock).toHaveBeenCalledTimes(1);
    expect(weeklyMock).toHaveBeenCalledTimes(1);
  });

  it("an invalid response is a block error, never a partial chart (EVO-22)", async () => {
    loadMock.mockResolvedValue(load30);
    intensityMock.mockRejectedValue(new AppApiError("invalid_response"));
    weeklyMock.mockResolvedValue(weekly30);
    await render(<Harness />, { wrapper });

    expect(await screen.findByRole("alert")).toBeTruthy();
    expect(screen.queryByLabelText(/Zona 2\): /)).toBeNull();
  });
});

describe("TrainingView period (EVO-01, EVO-05)", () => {
  it("starts on 30 days and offers 7, 30 and 90 as tabs", async () => {
    answer(30, happy);
    await render(<Harness />, { wrapper });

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
    await render(<Harness />, { wrapper });
    await screen.findByLabelText("Aeróbico Leve (Zona 2): 4");

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    expect(loadMock).toHaveBeenCalledWith(90);
    expect(intensityMock).toHaveBeenCalledWith(90);
    expect(weeklyMock).toHaveBeenCalledWith(90);
    expect(
      screen.getByRole("tab", { name: "90 dias" }).props.accessibilityState
        .selected,
    ).toBe(true);
    // the 30-day content stays, with its own period in the text, and a busy indicator shows
    expect(screen.getByLabelText("Aeróbico Leve (Zona 2): 4")).toBeTruthy();
    expect(
      screen.getAllByRole("header", { name: /nos últimos 30 dias/ }),
    ).toHaveLength(2);
    // every block names the period of its own content, so a half-switched screen is never ambiguous
    expect(screen.getAllByText("Últimos 30 dias")).toHaveLength(3);
    expect(screen.queryByText("Últimos 90 dias")).toBeNull();
    expect(screen.getByLabelText("Atualizando Intensidade")).toBeTruthy();
    expect(screen.queryByLabelText(/Zona 4\)/)).toBeNull();

    await act(async () => {
      gate.load.resolve(load90);
      gate.intensity.resolve(intensity90);
      gate.weekly.resolve(weekly90);
    });

    expect(
      await screen.findByLabelText("Limiar Anaeróbico (Zona 4): 9"),
    ).toBeTruthy();
    expect(screen.queryByLabelText("Aeróbico Leve (Zona 2): 4")).toBeNull();
    expect(screen.queryByLabelText(/Atualizando/)).toBeNull();
    expect(screen.getByText("Risco alto")).toBeTruthy();
    expect(
      screen.getByLabelText(
        "Semana de 07/09: 80 pontos de esforço. Zona 4 · Forte: 80 pontos de esforço",
      ),
    ).toBeTruthy();
    expect(screen.queryByLabelText(/^Semana de 30\/11/)).toBeNull();
    expect(
      screen.getAllByRole("header", { name: /nos últimos 90 dias/ }),
    ).toHaveLength(2);
    expect(screen.getAllByText("Últimos 90 dias")).toHaveLength(3);
    expect(screen.queryByText("Últimos 30 dias")).toBeNull();
    expect(screen.getByRole("image").props.accessibilityLabel).toMatch(
      /^Esforço dos seus treinos nos últimos 90 dias/,
    );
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
    await render(<Harness />, { wrapper });
    await screen.findByLabelText("Aeróbico Leve (Zona 2): 4");

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    await screen.findByText("Risco alto");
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
    await render(<Harness />, { wrapper });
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
      await screen.findByLabelText("Limiar Anaeróbico (Zona 4): 9"),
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
    await render(<Harness />, { wrapper });
    await screen.findByText("Zona ótima");

    await fireEvent.press(screen.getByRole("tab", { name: "90 dias" }));

    expect(
      await screen.findByText("Não foi possível carregar este gráfico."),
    ).toBeTruthy();
    expect(screen.queryByText("Zona ótima")).toBeNull();
  });
});

describe("TrainingView theme (EVO-21)", () => {
  it("takes colors from the theme tokens: no literal color in the sources", () => {
    for (const file of [
      "src/features/evolution/components/training-view.tsx",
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
