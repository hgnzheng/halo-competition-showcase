import results from "./data_v4/optimization.json";
import { Measurements } from "./Investigation";
import { useState } from "react";
import { ArrowDown, ArrowUp, ArrowUpDown, ArrowUpRight } from "lucide-react";
import { benchmarks, fmt, idLabel, type Benchmark, type Track, type Point } from "./model";
import { Dialog, Heading, Pending, Source, Tabs } from "./ui";

const measured = benchmarks.filter((b) => b.track.lock);
const measures = ["Speedup", "Throughput", "VRAM"] as const;
type Measure = (typeof measures)[number];
const columns = {
  base: "Base tok/s",
  optimized: "Optimized tok/s",
  gain: "Geomean speedup",
  peak: "Peak speedup",
  delta: "VRAM Δ",
};
type Column = keyof typeof columns;
const fields = Object.keys(columns) as Column[];

function Release() {
  const best = measured.reduce((a, b) => (a.gain! > b.gain! ? a : b));
  const stats = [
    [fmt(best.gain) + "×", "Best geometric mean"],
    [fmt(Math.max(...measured.map((b) => b.peak!))) + "×", "Peak speedup"],
    [measured.reduce((n, b) => n + b.count, 0), "Paired workloads"],
    [measured.length + " / " + benchmarks.length, "GPU comparisons"],
  ] as const;
  return (
    <>
      <Heading tag="Research Release" title="Accelerating post-training">
        We measured training speed and GPU memory use for {measured.length} models.{" "}
        {best.track.name} had the largest geometric mean speedup at{" "}
        <span className="num">{fmt(best.gain, 4)}×</span> over its baseline. Across six tracks, the
        best measured CPU speedups range from {cpuRange}.
      </Heading>
      <dl className="stats">
        {stats.map(([value, label]) => (
          <div key={label}>
            <dt>{label}</dt>
            <dd>{value}</dd>
          </div>
        ))}
      </dl>
    </>
  );
}

function Points({ points }: { points: Point[] }) {
  return (
    <table className="points" aria-label="Workload measurements">
      <thead>
        <tr>
          <th scope="col">Tokens × batch</th>
          <th scope="col">
            Base <span>tok/s</span>
          </th>
          <th scope="col">
            Optimized <span>tok/s</span>
          </th>
          <th scope="col">Base GiB</th>
          <th scope="col">Optimized GiB</th>
          <th scope="col">Speedup</th>
        </tr>
      </thead>
      <tbody>
        {points.map((p) => (
          <tr key={p.key}>
            <td>{idLabel(p.key)}</td>
            <td>{fmt(p.base, 1)}</td>
            <td>{fmt(p.head, 1)}</td>
            <td>{fmt(p.before, 2)}</td>
            <td>{fmt(p.after, 2)}</td>
            <td>{p.speedup == null ? "—" : fmt(p.speedup) + "×"}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Workloads({ track, close }: { track: Track; close: () => void }) {
  const { lock, profile } = track;
  const newlyFit = lock?.points.filter((p) => p.head != null && p.base == null) ?? [];
  const peak = lock?.points.find((p) => p.speedup === lock.peak);
  const fastest = lock?.points
    .filter((p) => p.base != null && p.head != null)
    .sort((a, b) => b.head! - a.head!)[0];
  const meta =
    track.id === "opt-meta" && lock?.commit === "d05c8d41f8e8aaaf1e7b0351420a8020ad0da38a";
  return (
    <Dialog title={track.name} close={close}>
      <code>{track.row}</code>
      {lock ? (
        <>
          <p>
            <span className="num">{lock.gain.toPrecision(8)}×</span> geometric mean &nbsp;·&nbsp;{" "}
            <span className="num">{lock.peak.toPrecision(8)}×</span> peak
          </p>
          <p>
            {lock.devices} × {lock.gpu} · {lock.repeats} repeats · Peak allocation{" "}
            <span className="num">{fmt(lock.vram, 2)} GiB</span>
          </p>
          {meta && <p>Full fine-tuning in 16-bit brain floating-point (BF16) precision</p>}
          {peak && fastest?.before != null && fastest.after != null && (
            <p>
              Speedup peaked at {idLabel(peak.key)}. At {idLabel(fastest.key)}, peak memory changed
              from {fmt(fastest.before, 1)} to {fmt(fastest.after, 1)} GiB (
              {fmt(fastest.after - fastest.before, 1)} GiB).
            </p>
          )}
          {newlyFit.length > 0 && (
            <p>
              Only the optimized run fit{" "}
              {new Intl.ListFormat("en").format(newlyFit.map((p) => idLabel(p.key)))} in GPU memory.
            </p>
          )}
          <code>Revision {lock.commit}</code>
          <Points points={lock.points} />
          <p className="note">
            Rates are tokens per second per GPU. Memory is peak allocated GPU memory. Dashes mark
            unavailable measurements. Only paired workloads enter the geometric mean.
          </p>
          <Source ids={[lock.ref]} label="Comparison receipt" />
        </>
      ) : (
        <p>
          <Pending /> · The preliminary measurements below do not enter the benchmarks.
        </p>
      )}
      {track.screen && Object.keys(track.screen).some((k) => !k.includes("/")) && (
        <>
          <h3>Preliminary screen</h3>
          {Object.entries(track.screen)
            .filter(([key]) => !key.includes("/"))
            .map(([k, v]) => (
              <div className="line" key={k}>
                <span>Tokens × batch &nbsp; {idLabel(k)}</span>
                <span className="num">{fmt(v)}×</span>
              </div>
            ))}
          <Source ids={[track.screenRef!]} label="Screen receipt" />
        </>
      )}
      {track.diagnostic && (
        <>
          <p>
            The partial run reports the median token rate and maximum memory across saved repeats.
          </p>
          <Points points={[track.diagnostic]} />
          <Source ids={track.diagnosticRefs} label="Run receipts" />
        </>
      )}
      <h3>Kernel timings</h3>
      {profile ? (
        <>
          <p className="note">{profile.scope}</p>
          {Object.entries(profile.rows).map(([name, val]) => (
            <div className="line" key={name}>
              <span>{name}</span>
              <span className="num">
                {fmt(val)} {profile.unit}
              </span>
            </div>
          ))}
          <Source ids={[profile.ref]} label="Profile receipt" />
        </>
      ) : (
        <p className="note">This track has no verified kernel profile.</p>
      )}
    </Dialog>
  );
}

const charts = {
  Speedup: {
    label: "Geometric mean speedup",
    unit: "×",
    decimals: 3,
    step: 2,
    values: (b: Benchmark) => [b.gain!, 1] as const,
  },
  Throughput: {
    label: "Tokens per second per GPU",
    unit: "",
    decimals: 0,
    step: 2000,
    values: (b: Benchmark) => [b.optimized!, b.base!] as const,
  },
  VRAM: {
    label: "Peak GPU memory (GiB)",
    unit: "",
    decimals: 2,
    step: 20,
    values: (b: Benchmark) => [b.after!, b.before!] as const,
  },
};

function Comparison({ open }: { open: (track: Track) => void }) {
  const [measure, setMeasure] = useState<Measure>("Speedup");
  const { label, unit, decimals, step, values } = charts[measure];
  const max = Math.ceil(Math.max(...measured.flatMap(values)) / step) * step;
  const ticks = Array.from({ length: max / step + 1 }, (_, i) => i * step);

  return (
    <>
      <div className="row-title">
        <h2>Optimization benchmarks</h2>
        <Tabs items={measures} value={measure} onChange={setMeasure} label="Benchmark metric" />
      </div>
      <figure className="paper comparison">
        <figcaption className="row-title">
          <div>
            <span className="figure-number">Fig. 1</span> {label}
          </div>
          <div className="legend">
            <span>Optimized</span>
            <span>Baseline</span>
          </div>
        </figcaption>
        <div className="plot">
          <div className="scale" aria-hidden>
            {ticks.map((tick) => (
              <span key={tick} style={{ left: (tick / max) * 100 + "%" }}>
                <span>
                  {fmt(tick, 0)}
                  {unit}
                </span>
              </span>
            ))}
          </div>
          {measured.map((b) => (
            <button
              key={b.track.id}
              className="group-bar"
              onClick={() => open(b.track)}
              aria-haspopup="dialog"
            >
              <span>{b.track.name}</span>
              <span className="bar-pair">
                {values(b).map((n, i) => (
                  <span key={i} className="bar" style={{ width: (n / max) * 100 + "%" }}>
                    <span className="sr-only">{i ? "Baseline" : "Optimized"}</span>
                    <span className="value">
                      {fmt(n, decimals)}
                      {unit}
                    </span>
                  </span>
                ))}
              </span>
            </button>
          ))}
        </div>
        <div className="figure-note">
          <p className="note">
            {measure === "Speedup"
              ? "Each pair compares a model with its own baseline across matched workloads."
              : "Both bars use the matched workload with the highest optimized token rate."}
          </p>
          <Source ids={measured.map((b) => b.track.lock!.ref)} label="Run receipts" />
        </div>
      </figure>
    </>
  );
}

function readout(b: Benchmark, key: Column) {
  const n = b[key];
  if (n == null) return "—";
  if (key === "delta") return (n === 0 ? "" : n > 0 ? "+" : "−") + fmt(Math.abs(n), 2) + " GiB";
  if (key === "gain" || key === "peak") return fmt(n, key === "gain" ? 4 : 3) + "×";
  return fmt(n, 1);
}

const phaseBests = results.cpu.filter((r) => r.best).map((r) => r.gain);
const cpuRange = fmt(Math.min(...phaseBests), 2) + "×–" + fmt(Math.max(...phaseBests), 2) + "×";

function Preparation() {
  const [view, change] = useState("Best by phase");
  const rows = results.cpu.filter((r) => (view === "Best by phase" ? r.best : r.selected));
  const meta = results.cpu.find(
    (r) => r.id === "opt-meta" && r.phase === "data-processing" && r.selected,
  )!;
  const token = results.cpu.find(
    (r) => r.id === "opt-meta" && r.phase === "tokenization" && r.selected,
  )!;
  return (
    <section className="section prep">
      <div className="row-title controls">
        <h2>Speedup by track</h2>
        <Tabs
          items={["Best by phase", "Same CPU revision"]}
          value={view}
          onChange={change}
          label="CPU selection"
        />
      </div>
      <p className="note above">
        {view === "Best by phase"
          ? "Each CPU column shows the largest verified speedup for that phase. Revisions can differ."
          : "Both CPU measurements use the same revision on each track."}{" "}
        Full processing includes tokenization. We timed GPU training separately.
      </p>
      <table className="bench">
        <thead>
          <tr>
            <th>Track</th>
            <th>CPU tokenization</th>
            <th>CPU processing</th>
            <th>GPU training</th>
            <th>Audit</th>
          </tr>
        </thead>
        <tbody>
          {benchmarks.map(({ track }) => {
            const phases = ["tokenization", "data-processing"].map((phase) =>
              rows.find((r) => r.id === track.id && r.phase === phase)!,
            );
            const gpu = results.gpu.find((r) => r.id === track.id);
            return (
              <tr key={track.id}>
                <th scope="row">
                  {track.id}
                  <small>{phases[0]!.name}</small>
                </th>
                {phases.map((r, i) => (
                  <td key={r.phase} data-label={i ? "CPU processing" : "CPU tokenization"}>
                    <span className="highlight">{fmt(r.gain, 4)}×</span>
                    <small>
                      {i ? fmt(r.head, 1) + " rows/s" : fmt(r.head / 1e6, 2) + "M tok/s"}
                    </small>
                  </td>
                ))}
                <td data-label="GPU training">
                  {gpu ? (
                    <>
                      {fmt(gpu.gain, 4)}×
                      <small>
                        {gpu.locked ? "Verified" : "Prior run"} · {gpu.commit.slice(0, 8)}
                      </small>
                    </>
                  ) : (
                    <Pending />
                  )}
                </td>
                <td>
                  <Source
                    label="Receipts"
                    description={track.id + " measurements"}
                    ids={[...phases.map((r) => r.ref), ...(gpu ? [gpu.ref] : [])]}
                  />
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      <p className="note below">
        At <code>{meta.commit.slice(0, 8)}</code>, opt-meta processed {fmt(meta.head, 1)} rows/s (
        {fmt(meta.gain, 4)}×) and tokenized {fmt(token.gain, 4)}× as fast as baseline. All{" "}
        {Object.keys(meta.checks).length}/4 kit checks passed. CPU and GPU models differ for Qwen
        and Inkling.
      </p>
      <details className="prep-audit">
        <summary>CPU rates and revision history</summary>
        <p>
          Each rate is the median of three runs on 16 pinned CPU cores. Tokenization uses millions
          of tokens per second. Processing uses rows per second.
        </p>
        <table className="bench">
          <thead>
            <tr>
              <th>Track · revision</th>
              <th>Phase</th>
              <th>Baseline</th>
              <th>Optimized</th>
              <th>Checks</th>
              <th>Source</th>
            </tr>
          </thead>
          <tbody>
            {results.cpu.map((r) => {
              const rate = (v: number) =>
                r.phase === "tokenization" ? fmt(v / 1e6, 2) + "M" : fmt(v, 1);
              return (
                <tr key={r.ref}>
                  <th scope="row">
                    {r.id} · <code>{r.commit.slice(0, 8)}</code>
                  </th>
                  <td data-label="Phase">{r.phase}</td>
                  <td data-label="Baseline">{rate(r.base)}</td>
                  <td data-label="Optimized">{rate(r.head)}</td>
                  <td data-label="Checks">
                    {Object.values(r.checks).filter(Boolean).length}/4 PASS
                  </td>
                  <td>
                    <Source ids={[r.ref]} label="Receipt" description={r.ref} />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </details>
    </section>
  );
}

export default function Optimization() {
  const [selected, setSelected] = useState<Track | null>(null);
  const [sort, setSort] = useState<Column>("gain");
  const [ascending, setAscending] = useState(false);
  const rows = [...benchmarks].sort((a, b) => {
    const x = a[sort],
      y = b[sort];
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return (ascending ? 1 : -1) * (x - y);
  });

  return (
    <>
      <Release />
      <Preparation />
      <section className="section">
        <Comparison open={setSelected} />
        <div className="row-title subheading">
          <h3>Results by model</h3>
          <span className="note">Select a model for individual runs and profiles.</span>
        </div>
        <div className="mobile-sort">
          <select
            aria-label="Sort results by"
            value={sort}
            onChange={(e) => setSort(e.target.value as Column)}
          >
            {fields.map((k) => (
              <option value={k} key={k}>
                {columns[k]}
              </option>
            ))}
          </select>
          <button onClick={() => setAscending(!ascending)}>
            {ascending ? (
              <>
                Ascending <ArrowUp size={14} />
              </>
            ) : (
              <>
                Descending <ArrowDown size={14} />
              </>
            )}
          </button>
        </div>
        <table className="bench">
          <thead>
            <tr>
              <th scope="col">Model</th>
              {fields.map((k) => {
                const Icon = sort !== k ? ArrowUpDown : ascending ? ArrowUp : ArrowDown;
                return (
                  <th
                    scope="col"
                    key={k}
                    aria-sort={sort !== k ? "none" : ascending ? "ascending" : "descending"}
                  >
                    <button
                      onClick={() => {
                        setSort(k);
                        setAscending(k === sort ? !ascending : k === "delta");
                      }}
                    >
                      {columns[k]} <Icon size={13} />
                    </button>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {rows.map((b) => (
              <tr key={b.track.id}>
                <th scope="row">
                  <button
                    className="model"
                    onClick={() => setSelected(b.track)}
                    aria-haspopup="dialog"
                  >
                    {b.track.name} <ArrowUpRight size={14} />
                  </button>
                </th>
                {b.track.lock ? (
                  fields.map((k) => (
                    <td key={k} data-label={columns[k]} className={k === sort ? "highlight" : ""}>
                      {readout(b, k)}
                    </td>
                  ))
                ) : (
                  <td className="waiting" colSpan={fields.length}>
                    <Pending />
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note below">
          Rates and the change in peak GPU memory (VRAM) refer to the paired workload with the
          highest optimized rate. We subtract baseline memory from optimized memory. The geometric
          mean and peak speedup cover all paired workloads for each model.
        </p>
        <p className="note below">
          Each comparison uses baseline <code>{results.baseline.slice(0, 8)}</code>. The GPU column
          above distinguishes verified runs from earlier runs.{" "}
          <Source ids={["Six-track scorecard"]} label="Scorecard" />
        </p>
      </section>
      <Measurements />
      {selected && <Workloads track={selected} close={() => setSelected(null)} />}
    </>
  );
}
