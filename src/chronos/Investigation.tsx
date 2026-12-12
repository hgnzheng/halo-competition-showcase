import { useState } from "react";
import clinical from "./data/multihop_clinical_replays.json";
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
type Case = (typeof clinical.replays)[number];
const labels: Record<string, string> = {
  query_registry_prior: "Look up earlier trials",
  search_clinical_web: "Search dated pages",
  search_clinical_trials_prior: "Find earlier studies",
  fetch_clinical_page: "Read a page",
};
function Walk({ trial }: { trial: Case }) {
  const [i, set] = useState(0);
  const [show, reveal] = useState(false);
  const hop = trial.hops[i]!;
  const last = i + 1 === trial.hops.length;
  const move = (n: number) => {
    set(n);
    reveal(false);
  };
  const ledger = JSON.parse(
    hop.evidence_ledger.slice(
      "<evidence_ledger>".length,
      -"</evidence_ledger>".length,
    ),
  ) as {
    sources: { title: string; date: string; url: string; fetched: boolean }[];
  };
  return (
    <article>
      <p className="note">
        {trial.nct} · Evidence through {trial.as_of} · {trial.model}
      </p>
      <h3>{trial.question}</h3>
      <details>
        <summary>Trial protocol and answer choices</summary>
        <pre>{trial.protocol}</pre>
      </details>
      <ol className="ixsteps">
        {trial.hops.map((h, n) => (
          <li key={n}>
            <button
              aria-current={n === i ? "step" : undefined}
              aria-label={"Step " + (n + 1) + " · " + labels[h.tool]}
              onClick={() => move(n)}
            >
              {n + 1}
            </button>
          </li>
        ))}
      </ol>
      <div key={i} aria-live="polite">
        <strong>{labels[hop.tool]}</strong>
        <p className="note">
          <code>{hop.tool}</code> · Host cutoff {hop.as_of}
        </p>
        <p>{Object.values(hop.args).join(" · ")}</p>
        {Array.isArray(hop.result) ? (
          hop.result.length ? (
            hop.result.map((entry, n) => (
              <details key={n} open={hop.tool === "fetch_clinical_page"}>
                <summary>
                  {entry.valid_from} · {entry.title}
                </summary>
                <p>{entry.content}</p>
                <code>{entry.url}</code>
              </details>
            ))
          ) : (
            <p>No dated match.</p>
          )
        ) : (
          <p>
            {hop.result.n} exact matches. Estimated probability of A after
            pooling with related trials was {hop.result.shrunk_rate}.
          </p>
        )}
        <details>
          <summary>
            Evidence so far · {ledger.sources.length} distinct pages
          </summary>
          <ol>
            {ledger.sources.map((s) => (
              <li key={s.url}>
                {s.date} · {s.title}
                {s.fetched ? " · Read" : ""}
              </li>
            ))}
          </ol>
          <p className="note">{clinical.fold}</p>
          <details>
            <summary>Folded ledger</summary>
            <pre>{hop.evidence_ledger}</pre>
          </details>
        </details>
        <details>
          <summary>Saved call and observation</summary>
          <pre>
            {JSON.stringify(
              {
                tool: hop.tool,
                args: hop.args,
                as_of: hop.as_of,
                result: hop.result,
              },
              null,
              2,
            )}
          </pre>
          <code>{hop.observation_sha256}</code>
        </details>
      </div>
      <div className="ixsteps">
        <button disabled={!i} onClick={() => move(i - 1)}>
          Previous
        </button>
        {last ? (
          <button onClick={() => reveal(!show)} aria-expanded={show}>
            {show ? "Hide result" : "Reveal forecast and outcome"}
          </button>
        ) : (
          <button onClick={() => move(i + 1)}>Next step →</button>
        )}
      </div>
      {show && last && (
        <div aria-live="polite">
          <h3>Forecast for A · {trial.forecast.p_A}</h3>
          <p>{trial.options.A}</p>
          <p>{trial.forecast.transfer}</p>
          <p>{trial.forecast.forecast}</p>
          <p className="note">{clinical.probability}</p>
          <h3>Reported outcome · {trial.outcome.option}</h3>
          <p>{trial.outcome.answer}</p>
          <p className="note">
            Public by {trial.outcome.postedBy} · Squared error{" "}
            {fmt(trial.outcome.brier, 4)}
          </p>
          <details>
            <summary>Full forecast</summary>
            <pre>{JSON.stringify(trial.forecast, null, 2)}</pre>
          </details>
          <h4>White Circle review</h4>
          <ul className="ixpolicies">
            {trial.audit.policies.map((name) => (
              <li key={name}>
                {name} ·{" "}
                {
                  Object.entries(trial.audit.badges).find(([id]) =>
                    name.startsWith(id),
                  )?.[1]
                }
              </li>
            ))}
          </ul>
          <p className="note">
            {trial.audit.scope}. The review covers the original transcript.
            These examples were selected after the outcomes were known.
          </p>
          <details>
            <summary>Receipt hashes</summary>
            <pre>
              {JSON.stringify(
                {
                  audit: trial.audit,
                  lines: trial.receipt,
                  sources: clinical.receipts,
                },
                null,
                2,
              )}
            </pre>
          </details>
        </div>
      )}
    </article>
  );
}

export function ClinicalReplay() {
  const [index, select] = useState(0);
  const trial = clinical.replays[index]!;
  return (
    <section className="section ix">
      <h2>Inside a trial forecast</h2>
      <p>{clinical.scope}</p>
      <label>
        Training example{" "}
        <select value={index} onChange={(e) => select(+e.target.value)}>
          {clinical.replays.map((v, n) => (
            <option key={v.id} value={n}>
              {v.title}
            </option>
          ))}
        </select>
      </label>
      <Walk key={trial.id} trial={trial} />
    </section>
  );
}

function Chart({ run }: { run: Revision }) {
  const [selected, pick] = useState(0);
  const point = run.points[selected]!;
  const rates = run.points.flatMap((p) => [p.base ?? 0, p.head ?? 0]);
  const mem = run.points.flatMap((p) => [p.before ?? 0, p.after ?? 0]);
  const gpu = run.method === "sft";
  const maxRate = Math.max(...rates),
    maxMem = Math.max(...mem);
  const citation = Object.entries(telemetry.sources).find(
    ([key]) => key === run.ref,
  )?.[1];
  return (
    <>
      <h3>
        {fmt(run.gain, 4)}× · {run.method === "sft" ? "Training" : run.method}
      </h3>
      <p>
        {run.model} · {run.gpu ?? "CPU"} · {run.status}
      </p>
      <p className="note">
        {run.paired} paired workloads · {run.repeats} repeats per revision ·{" "}
        {run.units}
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
                      fill={
                        label === "Base" ? "var(--ink)" : "var(--accent-ink)"
                      }
                    >
                      <title>
                        {label} · {p.key} · {fmt(x)} GiB · {fmt(y)} {run.units}
                      </title>
                    </circle>
                  ),
                )}
              </g>
            ))}
          </svg>
          <figcaption>
            ● Base　<span>● New revision</span>
          </figcaption>
        </figure>
      )}
      <div className="ixsteps">
        {run.points.map((p, i) => (
          <button
            key={p.key}
            aria-pressed={selected === i}
            onClick={() => pick(i)}
          >
            {p.key}
          </button>
        ))}
      </div>
      <div aria-live="polite">
        <p>
          {point.speedup == null
            ? "No paired comparison"
            : fmt(point.speedup, 4) + "×"}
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
      <h2>Measured performance</h2>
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
                {r.scope} · {r.method} · {r.commit.slice(0, 8)} ·{" "}
                {r.ref.slice(0, 6)}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Chart key={run.ref} run={run} />
      <p className="note">{telemetry.interpretation}</p>
      <p>
        {track.pending.label} · {track.pending.status}
      </p>
    </section>
  );
}
