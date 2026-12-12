import { useState } from "react";
import telemetry from "./data/optimization_telemetry_atlas.json";
import { fmt, type Track } from "./model";
import "./investigation.css";

const data: (Track & {
  ablations: Revision[];
  pending: { label: string; status: string };
})[] = telemetry.tracks as (Track & {
  ablations: Revision[];
  pending: { label: string; status: string };
})[];
type Revision = (typeof telemetry.tracks)[number]["ablations"][number];
function Chart({ run }: { run: Revision }) {
  const [selected, pick] = useState(0);
  const point = run.points[selected]!;
  const rates = run.points.flatMap((p) => [p.base ?? 0, p.head ?? 0]);
  const mem = run.points.flatMap((p) => [p.before ?? 0, p.after ?? 0]);
  const gpu = run.method === "sft";
  const maxRate = Math.max(...rates),
    maxMem = Math.max(...mem);
  const citation = Object.entries(telemetry.sources).find(([key]) => key === run.ref)?.[1];
  return (
    <>
      <h3>
        {fmt(run.gain, 4)}× · {run.method === "sft" ? "Training" : run.method}
      </h3>
      <p>
        {run.model} · {run.gpu ?? "CPU"} · {run.status}
      </p>
      <p className="note">
        {run.paired} paired workloads · {run.repeats} repeats per revision · {run.units}
      </p>
      {gpu && (
        <figure>
          <figcaption>Throughput by peak allocation · {point.key}</figcaption>
          <svg
            viewBox="0 0 600 248"
            role="img"
            aria-label="Throughput against peak allocated memory. Choose a workload below to highlight its measurements."
          >
            <path d="M74 22 V207 H578" stroke="currentColor" fill="none" />
            <text x="65" y="26" textAnchor="end">
              {fmt(maxRate, 0)}
            </text>
            <text x="65" y="210" textAnchor="end">
              0
            </text>
            <text x="578" y="231" textAnchor="end">
              {fmt(maxMem, 1)} GiB
            </text>
            <text x="94" y="20">
              {run.units}
            </text>
            {run.points.map((p, i) => (
              <g key={p.key} opacity={i === selected ? 1 : 0.35}>
                {(
                  [
                    ["Base", p.before, p.base],
                    ["New", p.after, p.head],
                  ] as const
                ).map(([label, x, y]) =>
                  x == null || y == null ? null : (
                    <circle
                      key={label}
                      cx={74 + (x / maxMem) * 504}
                      cy={207 - (y / maxRate) * 185}
                      r={i === selected ? 7 : 4}
                      fill={label === "Base" ? "var(--ink)" : "var(--accent-ink)"}
                    >
                      <title>
                        {[label, p.key, fmt(x) + " GiB", fmt(y) + " " + run.units].join(" · ")}
                      </title>
                    </circle>
                  ),
                )}
              </g>
            ))}
          </svg>
          <figcaption>
            ● Base &nbsp; <span>● New revision</span>
          </figcaption>
        </figure>
      )}
      <div className="ixsteps">
        {run.points.map((p, i) => (
          <button key={p.key} aria-pressed={selected === i} onClick={() => pick(i)}>
            {p.key}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <p>
          {point.speedup == null ? "No paired comparison" : fmt(point.speedup, 4) + "×"}
          {point.within_noise ? " · Within noise" : ""}
        </p>
        {(["base", "head"] as const).map((side) => {
          const rate = point[side],
            mem = side === "base" ? point.before : point.after;
          return (
            <div key={side}>
              <strong>{side === "base" ? "Base" : "New revision"}</strong> ·{" "}
              {rate == null ? "Did not fit" : fmt(rate, 2) + " " + run.units}
              {mem == null ? "" : " · " + fmt(mem, 2) + " GiB"}
            </div>
          );
        })}
      </div>
      <details>
        <summary>Launches and correctness checks</summary>
        <pre>{JSON.stringify(point, null, 2)}</pre>
      </details>
      <details>
        <summary>Receipt · {run.ref}</summary>
        <p>
          Base <code>{run.base_commit}</code>
        </p>
        <p>
          Revision <code>{run.commit}</code>
        </p>
        <code>{citation?.hash}</code>
      </details>
    </>
  );
}

export function Measurements() {
  const [model, choose] = useState(0);
  const [revision, switchTo] = useState(0);
  const track = data[model]!;
  const run = track.ablations[revision]!;
  return (
    <section className="section ix">
      <h2>Revision history</h2>
      <p>{telemetry.scope}</p>
      <div className="ixfilters">
        <label>
          Track{" "}
          <select
            value={model}
            onChange={(e) => {
              choose(+e.target.value);
              switchTo(0);
            }}
          >
            {data.map((t, i) => (
              <option key={t.id} value={i}>
                {t.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Comparison{" "}
          <select value={revision} onChange={(e) => switchTo(+e.target.value)}>
            {track.ablations.map((r, i) => (
              <option key={r.ref} value={i}>
                {r.scope} · {r.method} · {r.commit.slice(0, 8)} · {r.ref.slice(0, 6)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Chart key={run.ref} run={run} />
      <p className="note">{telemetry.interpretation}</p>
      <p>Research focus · {track.pending.label}</p>
    </section>
  );
}
