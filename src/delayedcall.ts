import { now, schedule } from "./engine.js";

/**
 * A pending delayed call. Fires once after `delayMs` on the shared engine
 * clock, then removes itself.
 */
export interface DelayedCall {
  /** Cancel the call. The callback never runs. Idempotent. */
  cancel: () => void;
  /** Re-arm the call from now, optionally with a new delay. */
  restart: (delayMs?: number) => void;
  /** True once the callback has run. */
  readonly fired: boolean;
}

/**
 * Call `callback` once after `delayMs`, on the shared animation clock.
 *
 * Unlike `setTimeout`, the delay respects `pauseAll()` (the clock freezes
 * while paused), hidden tabs (no background burn), and
 * `setGlobalTimeScale()` (slow motion stretches the delay). Use it for
 * sequenced UI work that should pause when the app pauses: toasts,
 * staggered reveals, delayed state changes after an animation.
 *
 * ```ts
 * const call = delayedCall(800, () => setToast("Saved"));
 * call.cancel(); // never fires
 * call.restart(400); // fires 400ms from now
 * ```
 *
 * Throws when the delay is negative or not finite. Without
 * `requestAnimationFrame` (SSR), falls back to `setTimeout`; the fallback
 * does not respect pause or time scale.
 */
export function delayedCall(delayMs: number, callback: () => void): DelayedCall {
  if (!Number.isFinite(delayMs) || delayMs < 0) {
    throw new Error(
      `delayedCall: delay must be a finite number >= 0, got ${delayMs}.`,
    );
  }

  let cancelTask: (() => void) | null = null;
  let timeoutId: ReturnType<typeof setTimeout> | null = null;
  let firedFlag = false;
  let armed = false;

  const fire = () => {
    if (firedFlag) return;
    firedFlag = true;
    armed = false;
    callback();
  };

  const arm = (delay: number) => {
    firedFlag = false;
    armed = true;
    if (typeof requestAnimationFrame === "undefined") {
      timeoutId = setTimeout(fire, delay);
      return;
    }
    const startAt = now() + delay;
    cancelTask = schedule((t) => {
      if (t < startAt) return true;
      fire();
      return false;
    });
  };

  const call: DelayedCall = {
    cancel: () => {
      if (!armed) return;
      armed = false;
      cancelTask?.();
      cancelTask = null;
      if (timeoutId !== null) {
        clearTimeout(timeoutId);
        timeoutId = null;
      }
    },
    restart: (nextDelay?: number) => {
      call.cancel();
      arm(nextDelay ?? delayMs);
    },
    get fired() {
      return firedFlag;
    },
  };

  arm(delayMs);
  return call;
}
