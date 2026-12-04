import { beforeAll, afterEach, describe, expect, it, vi } from "vitest";
import { delayedCall } from "./delayedcall.js";
import { pauseAll, resumeAll } from "./engine.js";
import { setGlobalTimeScale } from "./global.js";

// Same fake-clock harness as engine.test.ts: the engine hooks the
// visibility listener once, so the document stub outlives every test.
let fakeTime = 0;
let nextRafId = 1;
const pending = new Map<number, (t: number) => void>();
let documentHidden = false;
let visListener: (() => void) | null = null;

function frames(n: number, step = 16.7) {
  for (let i = 0; i < n; i++) {
    fakeTime += step;
    const cbs = [...pending.values()];
    pending.clear();
    cbs.forEach((cb) => cb(fakeTime));
  }
}

beforeAll(() => {
  vi.stubGlobal(
    "requestAnimationFrame",
    (cb: (t: number) => void): number => {
      const id = nextRafId++;
      pending.set(id, cb);
      return id;
    },
  );
  vi.stubGlobal("cancelAnimationFrame", (id: number) => {
    pending.delete(id);
  });
  vi.stubGlobal("performance", { now: () => fakeTime });
  vi.stubGlobal("document", {
    get hidden() {
      return documentHidden;
    },
    addEventListener: (type: string, cb: () => void) => {
      if (type === "visibilitychange") visListener = cb;
    },
    removeEventListener: () => {},
  });
});

afterEach(() => {
  resumeAll();
  setGlobalTimeScale(1);
});

describe("delayedCall", () => {
  it("fires once after the delay", () => {
    const cb = vi.fn();
    const call = delayedCall(50, cb);
    expect(call.fired).toBe(false);
    frames(2); // ~33ms, not yet
    expect(cb).not.toHaveBeenCalled();
    frames(2); // ~67ms, past 50
    expect(cb).toHaveBeenCalledTimes(1);
    expect(call.fired).toBe(true);
    frames(3);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("fires immediately with delay 0", () => {
    const cb = vi.fn();
    const call = delayedCall(0, cb);
    frames(1);
    expect(cb).toHaveBeenCalledTimes(1);
    expect(call.fired).toBe(true);
  });

  it("cancel prevents the callback", () => {
    const cb = vi.fn();
    const call = delayedCall(50, cb);
    frames(1);
    call.cancel();
    call.cancel(); // idempotent
    frames(10);
    expect(cb).not.toHaveBeenCalled();
    expect(call.fired).toBe(false);
  });

  it("restart re-arms from now with a new delay", () => {
    const cb = vi.fn();
    const call = delayedCall(50, cb);
    frames(2); // ~33ms in
    call.restart(50); // now due 50ms from here
    frames(2); // ~33ms after restart, not yet
    expect(cb).not.toHaveBeenCalled();
    frames(2); // past the new deadline
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("restart without a delay reuses the original delay", () => {
    const cb = vi.fn();
    const call = delayedCall(50, cb);
    frames(5); // past 50, fired
    expect(cb).toHaveBeenCalledTimes(1);
    call.restart(); // re-arm for another 50ms
    expect(call.fired).toBe(false);
    frames(4);
    expect(cb).toHaveBeenCalledTimes(2);
  });

  it("does not fire while paused, fires after resume", () => {
    const cb = vi.fn();
    delayedCall(50, cb);
    frames(2); // ~33ms
    pauseAll();
    frames(10); // clock frozen, no progress
    expect(cb).not.toHaveBeenCalled();
    resumeAll();
    frames(2); // ~33ms more, past 50
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("global time scale stretches the delay", () => {
    const cb = vi.fn();
    setGlobalTimeScale(0.5);
    delayedCall(50, cb);
    frames(6); // ~100ms raw, ~50ms scaled: boundary
    frames(1);
    expect(cb).toHaveBeenCalledTimes(1);
  });

  it("throws on negative or non-finite delay", () => {
    expect(() => delayedCall(-1, () => {})).toThrow("finite number");
    expect(() => delayedCall(Number.NaN, () => {})).toThrow("finite number");
    expect(() => delayedCall(Infinity, () => {})).toThrow("finite number");
  });
});
