import assert from 'node:assert/strict';

export const budgets = {
  desktop: { fps: 60, simMs: 4, memoryMB: 500, saveMs: 3000, loadMs: 3000 },
  mobile: { fps: 30, simMs: 6, memoryMB: 350, saveMs: 6000, loadMs: 6000 },
};

export function summarize(samples) {
  const sorted = [...samples].sort((a, b) => a - b);
  const n = sorted.length;
  assert(n && sorted.every(v => Number.isFinite(v) && v >= 0), 'Missing or invalid timing samples');
  return {
    mean: sorted.reduce((sum, value) => sum + value, 0) / n,
    median: (sorted[Math.floor((n - 1) / 2)] + sorted[Math.floor(n / 2)]) / 2,
    p95: sorted[Math.ceil(n * 0.95) - 1],
    max: sorted[n - 1],
  };
}

export async function measureFrames(page) {
  // Keep the sampling loop inside the page. Playwright round trips, screenshots and
  // accelerated worker commands would distort the presented frame intervals.
  const { frames, ticks, workerBytes, elapsed } = await page.evaluate(async () => {
    const game = window.marsSweepers;
    const frame = () => new Promise(requestAnimationFrame);
    for (let i = 0; i < 30; i++) await frame();
    const frames = [];
    const ticks = [];
    const start = game.state.colony.time;
    let previous = await frame();
    for (let i = 0; i < 180; i++) {
      const now = await frame();
      frames.push(now - previous);
      ticks.push(game.metrics.simMs);
      previous = now;
    }
    return { frames, ticks, workerBytes: game.metrics.workerBytes, elapsed: game.state.colony.time - start };
  });
  assert(elapsed > 0, 'Simulation clock did not advance during frame measurement');
  assert(Number.isFinite(workerBytes) && workerBytes > 0, 'Missing worker array metrics');
  const frameMs = summarize(frames);
  return { samples: frames.length, fps: 1000 / frameMs.mean, frameMs, simMs: summarize(ticks), workerBytes };
}

// Playwright's newCDPSession accepts pages and frames, not dedicated workers.
// Attach through the browser target and read the worker's own V8 isolate.
async function workerHeap(browser, page) {
  const session = await browser.newBrowserCDPSession();
  let timer;
  try {
    const { targetInfos } = await session.send('Target.getTargets');
    const target = targetInfos.find(t => t.type === 'worker' && page.workers().some(w => w.url() === t.url));
    assert(target, 'Worker not listed by CDP');
    const { sessionId } = await session.send('Target.attachToTarget', {
      targetId: target.targetId,
      flatten: false,
    });
    return await new Promise((resolve, reject) => {
      timer = setTimeout(() => reject(new Error('Worker heap query timed out')), 3000);
      session.on('Target.receivedMessageFromTarget', event => {
        if (event.sessionId !== sessionId) return;
        const { id, result, error } = JSON.parse(event.message);
        if (id === 0) ask(1, 'Runtime.getHeapUsage');
        if (id !== 1) return;
        if (error) reject(new Error(error.message));
        else resolve(result);
      });
      const ask = (id, method) =>
        session
          .send('Target.sendMessageToTarget', { sessionId, message: JSON.stringify({ id, method }) })
          .catch(reject);
      ask(0, 'HeapProfiler.collectGarbage');
    });
  } finally {
    clearTimeout(timer);
    await session.detach();
  }
}

export async function measureMemory(page, workerBytes) {
  const main = await page.context().newCDPSession(page);
  try {
    // Count what is in use, not what the browser has yet to clear away. That swings by 300 MB.
    await main.send('HeapProfiler.collectGarbage');
    await main.send('HeapProfiler.collectGarbage');
    const pageHeap = await main.send('Runtime.getHeapUsage');
    const worker = await workerHeap(page.context().browser(), page).catch(e => ({ unavailable: e.message }));
    const used = heap => heap.usedSize + (heap.embedderHeapUsedSize ?? 0);
    // Backing storage already includes typed arrays. Never add workerBytes twice.
    const pageBytes = used(pageHeap) + pageHeap.backingStorageSize;
    const workerTotal =
      (worker.usedSize ? used(worker) : 0) + Math.max(worker.backingStorageSize ?? 0, workerBytes);
    assert(Number.isFinite(pageBytes), 'CDP did not return page heap and backing storage');
    return {
      estimateMB: (pageBytes + workerTotal) / 1e6,
      source: worker.unavailable
        ? 'CDP page heap + backing storage + worker typed arrays only'
        : 'CDP page + worker heaps and backing storage',
      excludes: 'GPU and native process memory',
      pageHeap,
      worker,
    };
  } finally {
    await main.detach();
  }
}

export function budgetMisses(result, limits) {
  const { fps, simMs, memory, saveMs, loadMs } = result;
  const misses = [];
  // rAF timestamps are quantized; compare nominal refresh rates to one decimal.
  if (Number(fps.toFixed(1)) < limits.fps) misses.push('fps');
  if (simMs.max > limits.simMs) misses.push('simMs');
  if (memory.estimateMB > limits.memoryMB) misses.push('memoryMB');
  const { fleet } = result;
  if (fleet && Number(fleet.fps.toFixed(1)) < limits.fps) misses.push('fleet fps');
  if (fleet && fleet.simMs.p95 > limits.simMs) misses.push('fleet simMs');
  if (fleet && fleet.estimateMB > limits.memoryMB) misses.push('fleet memoryMB');
  if (saveMs >= limits.saveMs) misses.push('saveMs');
  if (loadMs >= limits.loadMs) misses.push('loadMs');
  return misses;
}
