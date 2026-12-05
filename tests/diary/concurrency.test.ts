import { runLimited } from '@/features/diary/domain/concurrency';

const tick = () => new Promise<void>((resolve) => setTimeout(resolve, 1));

describe('DIARY-31: runLimited', () => {
  it('never has more than 3 in flight with 8 items, and runs them all', async () => {
    let inFlight = 0;
    let peak = 0;
    const results = await runLimited([1, 2, 3, 4, 5, 6, 7, 8], 3, async (n) => {
      inFlight += 1;
      peak = Math.max(peak, inFlight);
      await tick();
      inFlight -= 1;
      return n * 2;
    });
    expect(peak).toBe(3);
    expect(results).toEqual([2, 4, 6, 8, 10, 12, 14, 16].map((value) => ({ ok: true, value })));
  });

  it('a failing task does not stop the others and the result keeps the input order', async () => {
    const boom = new Error('boom');
    const results = await runLimited(['a', 'b', 'c', 'd'], 2, async (item) => {
      await tick();
      if (item === 'b') throw boom;
      return item.toUpperCase();
    });
    expect(results).toEqual([
      { ok: true, value: 'A' },
      { ok: false, error: boom },
      { ok: true, value: 'C' },
      { ok: true, value: 'D' },
    ]);
  });

  it('calls onProgress once per finished item, counting up to the total', async () => {
    const progress: [number, number][] = [];
    await runLimited([1, 2, 3, 4], 3, async (n) => {
      if (n === 2) throw new Error('x');
      return n;
    }, (done, total) => progress.push([done, total]));
    expect(progress).toEqual([[1, 4], [2, 4], [3, 4], [4, 4]]);
  });

  it('an empty list resolves [] without calling the worker', async () => {
    const worker = jest.fn();
    const onProgress = jest.fn();
    await expect(runLimited([], 3, worker, onProgress)).resolves.toEqual([]);
    expect(worker).not.toHaveBeenCalled();
    expect(onProgress).not.toHaveBeenCalled();
  });
});
