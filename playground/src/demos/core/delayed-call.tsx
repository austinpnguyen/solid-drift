import { createSignal, onCleanup } from "solid-js";
import { delayedCall, pauseAll, resumeAll, type DelayedCall } from "solid-drift";
import { DemoShell } from "../../framework/DemoShell";
import { Slider, Button } from "../../framework/controls";

/* delayedCall: a one-shot callback on the shared engine clock. Schedule
   it, cancel it, or pause the whole engine and watch the countdown freeze. */

export function DelayedCallDemo() {
  const [delay, setDelay] = createSignal(1000);
  const [status, setStatus] = createSignal("Idle. Schedule a call.");
  const [paused, setPaused] = createSignal(false);

  let call: DelayedCall | null = null;

  const schedule = () => {
    call?.cancel();
    setStatus(`Waiting ${delay()}ms...`);
    call = delayedCall(delay(), () => {
      setStatus(`Fired after ${delay()}ms.`);
    });
  };

  const cancel = () => {
    call?.cancel();
    call = null;
    setStatus("Cancelled. The callback never ran.");
  };

  const togglePause = () => {
    if (paused()) {
      resumeAll();
      setPaused(false);
      setStatus("Resumed. The clock continues where it stopped.");
    } else {
      pauseAll();
      setPaused(true);
      setStatus("Paused. The countdown is frozen, not lost.");
    }
  };

  onCleanup(() => {
    call?.cancel();
    resumeAll();
  });

  const snippet = `import { delayedCall, pauseAll, resumeAll } from "solid-drift";

const call = delayedCall(800, () => setToast("Saved"));
call.cancel(); // never fires
call.restart(400); // fires 400ms from now

pauseAll(); // the countdown freezes
resumeAll(); // it continues where it stopped`;

  return (
    <DemoShell
      title="Delayed call"
      description="A one-shot callback on the shared engine clock. It respects pauseAll() and setGlobalTimeScale(), unlike setTimeout."
      snippet={snippet}
    >
      <div class="stage-col">
        <Slider
          label="Delay (ms)"
          value={delay()}
          onChange={setDelay}
          min={100}
          max={3000}
          step={100}
        />
        <div class="stage-row">
          <Button onClick={schedule}>Schedule</Button>
          <Button onClick={cancel}>Cancel</Button>
          <Button onClick={togglePause}>
            {paused() ? "Resume all" : "Pause all"}
          </Button>
        </div>
        <p class="stage-note">{status()}</p>
      </div>
    </DemoShell>
  );
}
