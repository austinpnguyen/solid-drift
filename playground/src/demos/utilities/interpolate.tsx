import { createSignal } from "solid-js";
import { interpolate } from "solid-drift";
import { DemoShell } from "../../framework/DemoShell";

/* One progress slider driving four interpolate forms at once: numbers,
   a piecewise array, matching unit strings, and two colors in linear
   light. */

export function InterpolateDemo() {
  const [t, setT] = createSignal(0.5);

  const snippet = `import { interpolate } from "solid-drift";

interpolate(0, 100, 0.5);            // 50
interpolate([0, 10, 100], 0.75);     // 55 (piecewise across stops)
interpolate("0px", "100px", 0.5);    // "50px"
interpolate("#000000", "#ffffff", 0.5); // "#bcbcbc" (linear light)`;

  const num = () => interpolate(0, 100, t());
  const piecewise = () => interpolate([0, 10, 100], t());
  const px = () => interpolate("0px", "200px", t());
  const color = () => interpolate("#ff0000", "#0000ff", t());

  return (
    <DemoShell
      title="Interpolate"
      description="Blend between two values at any progress: numbers, piecewise arrays, matching unit strings, and colors in linear light."
      snippet={snippet}
    >
      <div class="stage-col">
        <label class="stage-row">
          <span>Progress</span>
          <input
            type="range"
            min="0"
            max="1"
            step="0.01"
            value={t()}
            onInput={(e) => setT(Number(e.currentTarget.value))}
            style="flex: 1"
          />
          <span class="kbd">{t().toFixed(2)}</span>
        </label>
        <div class="stage-row">
          <span class="kbd">interpolate(0, 100, t)</span>
          <span class="stage-badge">{num().toFixed(1)}</span>
        </div>
        <div class="stage-row">
          <span class="kbd">interpolate([0, 10, 100], t)</span>
          <span class="stage-badge">{piecewise().toFixed(1)}</span>
        </div>
        <div class="stage-row">
          <span class="kbd">interpolate("0px", "200px", t)</span>
          <span class="stage-badge">{px()}</span>
        </div>
        <div class="stage-row">
          <span class="kbd">interpolate("#ff0000", "#0000ff", t)</span>
          <span class="stage-badge">{color()}</span>
          <span
            style={{
              width: "28px",
              height: "28px",
              "border-radius": "6px",
              background: color(),
              border: "1px solid var(--border)",
            }}
          />
        </div>
        <div
          style={{
            height: "48px",
            "border-radius": "8px",
            background: color(),
            width: px(),
            "max-width": "100%",
            transition: "none",
          }}
        />
      </div>
    </DemoShell>
  );
}
