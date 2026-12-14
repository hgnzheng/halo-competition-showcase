import { useState } from "react";
import { ArrowRight, ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-react";
import data from "./edition.json";
import { fmt, signed, range } from "./model";
import { Heading, SearchBox, Source } from "./ui";

type Phase = {
  gain: number;
  ref: number;
  rate: number;
  device: string;
  model: string;
  measured: number;
  total: number;
  sha256: string;
  report: string;
};

type Track = {
  id: string;
  model: string;
  kind: string;
  status: string;
  verified: boolean;
  draft_pass: boolean;
  missing: string[];
  revision?: string;
  phases?: Phase[];
  cpu_phases?: Phase[];
  hash?: string;
  seeds?: number[];
  values?: number[][];
  means?: number[];
  selected_path?: string;
  release_eligible?: boolean;
  checkpoint_sha256?: string;
};

type LeaderboardRow = {
  id: string;
  name: string;
  category: string;
  category_label: string;
  open_weight: boolean;
  n: number;
  trials: number;
  full_roster: boolean;
  macro_f1: number | null;
  balanced_accuracy: number | null;
  accuracy: number | null;
  auroc: number | null;
  brier: number | null;
  log_loss: number | null;
  macro_f1_ci95: number[] | null;
  brier_ci95: number[] | null;
  paired_vs_ft_meta: {
    delta_macro_f1: number | null;
    delta_macro_f1_ci95: number[] | null;
    delta_brier: number | null;
    wins: number | null;
    losses: number | null;
    mcnemar_p: number | null;
    holm_p: number | null;
    in_holm_family: boolean;
  } | null;
  weight_digest_prefix?: string;
  collapsed_duplicate_runs?: string[];
};

type LeaderboardSplit = {
  key: string;
  label: string;
  subtitle: string;
  n: number;
  trials: number;
  canonical_model_count: number;
  unique_checkpoint_count: number;
  collapsed_duplicate_runs: string[];
  rows: LeaderboardRow[];
  published_ctp_subset: {
    id: string;
    name: string;
    n: number;
    trials: number;
    macro_f1: number | null;
    brier: number | null;
    auroc: number | null;
  }[];
};

type RetentionModelRow = {
  model: string;
  mmlu_pro_base: number;
  mmlu_pro_after: number;
  mmlu_pro_delta: number;
  ifeval_base: number;
  ifeval_after: number;
  ifeval_delta: number;
  gsm8k_base: number;
  gsm8k_after: number;
  gsm8k_counts: string;
  bfcl_base: number;
  bfcl_after: number;
  note: string;
};

type Cl4VarianceRow = {
  arm: string;
  v4_paid_draws: number;
  v4_cliff_pct: number;
  v4_brier_pct: number | null;
  v5_paid_draws: number;
  v5_brier_pct: number;
  v5_policy_pct: number;
  v5_groups: number;
};

const tracks = data.tracks as Track[];
const compiler = data.compiler;
const policy = data.policy as typeof data.policy & {
  cl4_variance_audit: {
    figure_file: string;
    figure_sha256: string;
    summary: string;
    ft_meta_v4_cliff_pct: number;
    ft_meta_v4_brier_pct: number;
    ft_meta_v5_brier_pct: number;
    ft_meta_v5_policy_pct: number;
    ft_meta_top_draw_brier_v4: number;
    ft_meta_top_draw_brier_v5: number;
    rows: Cl4VarianceRow[];
  };
};
const leaderboard = data.clinical_leaderboard as {
  schema_version: string;
  truncation_rate: string;
  canonical_model_count: number;
  unique_checkpoint_count: number;
  qid124_note: string;
  paired_estimators: {
    ft_meta_summer_3seed_mean_f1: number;
    ft_meta_summer_seed_avg_f1: number;
    ft_meta_fall_3seed_mean_f1: number;
    ft_meta_fall_seed_avg_f1: number;
    healthcare_summer_macro_f1: number;
    healthcare_summer_accuracy: number;
    healthcare_summer_brier: number;
    healthcare_summer_auroc: number;
    holm_family_size: number;
    holm_comparators: number;
    holm_panels: string[];
  };
  two_run_fall_sensitivity: {
    comparator: string;
    panel: string;
    weight_digest_prefix: string;
    endpoints_changed: number;
    final_run: {
      label: string;
      wins: number;
      losses: number;
      mcnemar_p: number;
      holm_p: number;
    };
    first_run: {
      label: string;
      wins: number;
      losses: number;
      mcnemar_p: number;
      holm_p: number;
    };
  };
  base_rates: {
    dev_s25_option_a_pct: number;
    dev_s25_option_a_counts: string;
    dev_s25_option_b_pct: number;
    summer_2026_option_a_pct: number;
    fall_2026_option_a_pct: number;
    fall_2026_option_a_counts: string;
    live_2026_option_a_pct: number;
    dev_intercept_b: number;
    ft_meta_fall_brier_temp_only: number;
    ft_meta_fall_brier_dev_intercept: number;
  };
  splits: LeaderboardSplit[];
  retention_audit: {
    summary: string;
    replay_status: string;
    selection_note: string;
    models: RetentionModelRow[];
  };
  calibration_shift: {
    model: string;
    offset_f1: number;
    temp_only_f1: number;
    delta: number;
  }[];
};
const trajectories = data.trajectories;
const brief = data.executive_brief;

const ink = tracks.find((t) => t.id === "opt-inkling")!;
const clinical = tracks.find((t) => t.id === "ft-inkling")!;
const rosterSize = leaderboard.canonical_model_count;
const phases = ["Supervised training", "Tokenization", "Data processing"];
const units = ["tokens/s per GPU", "text tokens/s", "rows/s"];
const multiplier = (x: number, i: number) => fmt(x, i === 0 ? 4 : 3) + "×";
const names = Object.fromEntries(tracks.map((t) => [t.id, t.model]));
const pendingLabel = "Pending verified GPU receipt";
const count = (n: number) => n.toLocaleString("en-US");
const pct = (x: number | null | undefined, dp = 2) => (x == null ? "—" : fmt(x * 100, dp) + "%");
const pVal = (p: number | null | undefined) => {
  if (p == null) return "—";
  if (p >= 0.995) return "1.00";
  if (p >= 0.1) return p.toFixed(2);
  if (p >= 0.001) return Number(p.toPrecision(2)).toString();
  return p.toExponential(1).replace("e-0", "e-");
};

function Figure({ index }: { index: number }) {
  const [file, title, note] = [
    [
      "fig1_opt_speedup_summary",
      "Earlier throughput comparisons",
      "These runs used earlier revisions. Inkling’s CPU results here predate the two runs in the table.",
    ],
    [
      "fig2_wc_policy_taxonomy",
      "Earlier policy reviews",
      "This figure covers an earlier review corpus. The live training calls above form a separate sample.",
    ],
    [
      "fig3_clinical_calibration_and_retention",
      "Earlier clinical comparisons",
      `These experiments used an earlier protocol. The leaderboard above reports the complete ${rosterSize}-model audit.`,
    ],
  ][index]!;
  return (
    <details className="print-figure">
      <summary>{title}</summary>
      <figure>
        <figcaption>{note}</figcaption>
        <a href={"./" + file + ".svg"} target="_blank" rel="noreferrer">
          <img src={"./" + file + ".svg"} alt={title} loading="lazy" />
          Open full size <ArrowUpRight size={14} />
        </a>
      </figure>
    </details>
  );
}

function Lead() {
  const [chosen, set] = useState(0);
  const rows = ink.phases!;
  const p = rows[chosen]!;
  return (
    <header className="lead">
      <div>
        <p className="eyeline">
          White Circle Halo Competition · Team lead @hgnzheng <span>14 December 2026</span>
        </p>
        <h1>
          Faster Halo training and
          <br />
          clinical trial forecasts
        </h1>
        <p className="dek">
          Six faster builds of the Halo 1.3.0 training framework, paired with four open models
          fine-tuned to forecast clinical trial outcomes. Training speed reaches 4.55× for
          Qwen3.5-35B-A3B, 4.02× with 53.8% less launch-to-exit time for Muse-Glimmer-30B, and
          1.17× with 16k–32k unlocked for GPT-OSS-20B on 8× H100, plus {multiplier(rows[0]!.gain, 0)}{" "}
          for Inkling 2 Mini on one H200. Fine-tuned Muse-Glimmer-30B reached 78.18% pooled accuracy
          across 773 held-out 2026 questions (up from 70.63%) and 77.98% Summer 2026 yes/no
          macro-F1, while White Circle completed {count(policy.total_live_reviews)} live training
          reviews with zero local substitutes.
        </p>
        <div className="leadlinks">
          <a href="#forecasts">
            {rosterSize}-model leaderboard <ArrowRight size={15} />
          </a>
          <a href="#partners">
            White Circle RL <ArrowRight size={15} />
          </a>
          <a href="#brief">
            Executive brief <ArrowRight size={15} />
          </a>
        </div>
      </div>
      <figure className="throughput">
        <figcaption>
          <strong>Inkling 2 throughput vs stock Halo</strong>
          <code>{ink.revision!.slice(0, 8)}</code>
        </figcaption>
        <div role="group" aria-label="Compare phases">
          {rows.map((r, i) => (
            <button key={i} aria-pressed={chosen === i} onClick={() => set(i)}>
              <span>
                {phases[i]} <small>{i === 0 ? "Mini · H200" : "Small · 16 CPUs"}</small>
              </span>
              <b>{multiplier(r.gain, i)}</b>
              <span className="bartrack" aria-hidden>
                <i style={{ width: Math.min(100, (r.gain / 8) * 100) + "%" }} />
              </span>
            </button>
          ))}
        </div>
        <div className="axis" aria-hidden>
          <span>0</span>
          <span>1×</span>
          <span>4×</span>
          <span>8×</span>
        </div>
        <div aria-live="polite" className="reading">
          <strong>
            {fmt(p.ref, 1)} → {fmt(p.rate, 1)} {units[chosen]}
          </strong>
          <span>
            {chosen === 0
              ? "Mini · 1 H200 · 9 paired workloads (32k × 1 fit only after revision)"
              : "Small · 16 pinned CPU cores · Three repeats per version"}
          </span>
        </div>
      </figure>
    </header>
  );
}

function Scores({ row }: { row: Track }) {
  const inkling = row.id === clinical.id;
  const [a, b] = row.values!;
  return (
    <div className="comparison">
      <p>
        {inkling
          ? "Inkling 2 Mini Base and submitted adapter · Pooled 773-question 2026 accuracy (6/6 H200 judge timings certified)"
          : "Pooled accuracy on 773 held-out clinical questions across three seeds"}
      </p>
      <table>
        <thead>
          <tr>
            <th scope="col">Random seed</th>
            <th scope="col">Parent</th>
            <th scope="col">Trained</th>
          </tr>
        </thead>
        <tbody>
          {row.seeds!.map((s, i) => (
            <tr key={s}>
              <th scope="row">{s}</th>
              <td>{fmt(a![i], 6)}</td>
              <td>{fmt(b![i], 6)}</td>
            </tr>
          ))}
          <tr>
            <th scope="row">Mean</th>
            {row.means!.map((m, i) => (
              <td key={i}>{fmt(m, 6)}</td>
            ))}
          </tr>
        </tbody>
      </table>
      {row.status === "DRAFT_SFT_FALLBACK" && (
        <p className="note">
          Withheld from submission: this archived supervised checkpoint (
          <code>{row.selected_path}</code>) is kept for transparency only. In our direct-probability
          stage, Development 2025 yes/no macro-F1 dropped by 1.60 points and GSM8K arithmetic
          accuracy dropped by 6.67 points, so Nemotron clinical fine-tuning was withheld.
        </p>
      )}
      <Source label="Comparison source" ids={[row.id]} />
    </div>
  );
}

function TrackInfo({ row: t }: { row: Track }) {
  if (t.values) {
    return (
      <>
        <Scores row={t} />
        <a href="#forecasts">
          Inspect the {rosterSize}-model clinical leaderboard <ArrowRight size={15} />
        </a>
      </>
    );
  }
  if (t.phases) {
    return (
      <div className="phase-info">
        <p>
          Revision <code>{t.revision}</code> · Three repeats per version. Training ratios use the
          geometric mean across paired workloads. Data processing includes tokenization.
        </p>
        {t.phases.map((p, i) => (
          <div key={i}>
            <strong>{phases[i]}</strong>
            <span>
              {p.model.split("/").pop()} · {p.device}
            </span>
            <span>
              {fmt(p.ref, 1)} → {fmt(p.rate, 1)} {units[i]}
            </span>
            <b>{multiplier(p.gain, i)}</b>
            <Source ids={[t.id + i]} label="Source" />
          </div>
        ))}
        {t === ink && (
          <p className="note">
            One of ten training workloads (32,768 tokens × 1) exceeded the baseline memory budget
            and ran only after optimization.
          </p>
        )}
      </div>
    );
  }
  if (t.cpu_phases && t.cpu_phases.length === 2) {
    return (
      <div className="phase-info">
        <p>
          Revision <code>{t.revision}</code> · Isolated 16-core CPU benchmarks are verified below.
          GPU training remains <strong>{pendingLabel}</strong> on this same revision.
        </p>
        {t.cpu_phases.map((p, i) => (
          <div key={i}>
            <strong>{i === 0 ? "Tokenization" : "Data processing"}</strong>
            <span>
              {p.model.split("/").pop()} · {p.device}
            </span>
            <span>
              {fmt(p.ref, 1)} → {fmt(p.rate, 1)} {units[i + 1]}
            </span>
            <b>{multiplier(p.gain, i + 1)}</b>
            <Source ids={[t.id + "_cpu" + i]} label="Source" />
          </div>
        ))}
      </div>
    );
  }
  return (
    <p>
      {t.kind === "Optimization"
        ? "GPU training and both CPU comparisons must pass on the same revision."
        : "Final clinical release requires three-seed paired scores and verified evaluation timings."}
    </p>
  );
}

function trackStatusText(t: Track): string {
  if (t.phases) return multiplier(t.phases[0]!.gain, 0) + " verified";
  if (t.means) {
    if (t.id === clinical.id) return fmt(t.means[1], 6) + " pooled accuracy (verified)";
    if (!t.draft_pass) return fmt(t.means[1]! * 100, 2) + "% acc · dry-run supervised checkpoint";
    return fmt(t.means[1]! * 100, 2) + "% acc · " + ((t as unknown as { selected_path?: string }).selected_path || "offline/merged");
  }
  if (t.cpu_phases && t.cpu_phases.length === 2) {
    return fmt(t.cpu_phases[0]!.gain, 3) + "× CPU · " + pendingLabel;
  }
  return pendingLabel;
}

function Register() {
  const [model, chooseModel] = useState("All models");
  const [kind, chooseKind] = useState("All tracks");
  const [status, chooseStatus] = useState("All results");
  const filtered = tracks.filter((t) => {
    const okKind = kind === "All tracks" || kind === t.kind;
    const okModel = model === "All models" || model === t.model;
    const okStatus =
      status === "All results" ||
      (status === "Verified" && t.verified) ||
      (status === "Withheld" && t.status === "DRAFT_SFT_FALLBACK") ||
      (status === "Pending GPU" && !t.verified && t.status !== "DRAFT_SFT_FALLBACK");
    return okKind && okModel && okStatus;
  });
  const reset = () => {
    chooseModel("All models");
    chooseKind("All tracks");
    chooseStatus("All results");
  };
  const verifiedCount = tracks.filter((t) => t.verified).length;
  const draftCount = tracks.filter((t) => t.status === "DRAFT_SFT_FALLBACK").length;
  const pendingCount = tracks.length - verifiedCount - draftCount;

  return (
    <section className="register pub-section">
      <div className="labelled">
        <h2>Ten submitted tracks (one optional track withheld)</h2>
        <span aria-live="polite">
          {filtered.length} of {tracks.length} tracks ({verifiedCount} verified · {draftCount}{" "}
          withheld{pendingCount > 0 ? ` · ${pendingCount} pending GPU` : ""})
        </span>
      </div>
      <p>
        Every reported number links to a git commit hash and a saved result file. Ten tracks are
        submitted (six speed-optimization builds and four clinical forecasting models), and all ten
        pass the competition validator; one optional track (<code>ft-nemotron</code>) is withheld.
      </p>
      <div className="selectors">
        <select aria-label="Model" value={model} onChange={(e) => chooseModel(e.target.value)}>
          {["All models", ...new Set(tracks.map((t) => t.model))].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Track" value={kind} onChange={(e) => chooseKind(e.target.value)}>
          {["All tracks", "Optimization", "Clinical"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <select aria-label="Status" value={status} onChange={(e) => chooseStatus(e.target.value)}>
          {["All results", "Verified", "Withheld", "Pending GPU"].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <button onClick={reset}>Reset</button>
      </div>
      <div className="track-list">
        {filtered.map((t) => (
          <details key={t.id} data-track={t.id}>
            <summary>
              <strong>{t.model}</strong>
              <code>{t.id}</code>
              <span>{t.kind}</span>
              <span className={t.draft_pass ? "measured" : "waiting"}>{trackStatusText(t)}</span>
            </summary>
            <div className="expanded-result">
              <TrackInfo row={t} />
            </div>
          </details>
        ))}
        {!filtered.length && (
          <p role="status">
            No tracks match these filters. <button onClick={reset}>Show all tracks</button>
          </p>
        )}
      </div>
    </section>
  );
}

function CpuLocksTable() {
  const optTracks = tracks.filter((t) => t.kind === "Optimization");
  return (
    <section className="pub-section cpu-locks">
      <div className="labelled">
        <div>
          <p className="eyeline">16 pinned CPU cores</p>
          <h2>16-core CPU text preparation</h2>
        </div>
        <Source ids={["11-track status registry"]} label="Status receipt" />
      </div>
      <p>
        All six optimization branches replaced single-core text tokenization with parallel
        length-grouped encoding and a fast C99 copy routine. Each speedup is the median of three
        interleaved runs on 100,000 documents, with exact SHA-256 output matches. Full data
        processing includes tokenization.
      </p>
      <table aria-label="16-core CPU text preparation across six tracks">
        <thead>
          <tr>
            <th>Track</th>
            <th>Revision</th>
            <th>Tokenization</th>
            <th>Data processing</th>
            <th>GPU training</th>
          </tr>
        </thead>
        <tbody>
          {optTracks.map((t) => {
            const tok = t.phases ? t.phases[1] : t.cpu_phases?.[0];
            const dp = t.phases ? t.phases[2] : t.cpu_phases?.[1];
            const gpu = t.phases?.[0];
            return (
              <tr key={t.id}>
                <th scope="row">
                  {t.model}
                  <code>{t.id}</code>
                </th>
                <td data-label="Revision">
                  <code>{t.revision?.slice(0, 8) ?? "—"}</code>
                </td>
                <td data-label="Tokenization">
                  {tok ? (
                    <>
                      <strong>{fmt(tok.gain, 3)}×</strong>
                      <small>{fmt(tok.rate / 1e6, 2)}M tok/s</small>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td data-label="Data processing">
                  {dp ? (
                    <>
                      <strong>{fmt(dp.gain, 3)}×</strong>
                      <small>{fmt(dp.rate, 0)} rows/s</small>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td data-label="GPU training" className={gpu ? "accent-cell" : "muted-cell"}>
                  {gpu ? fmt(gpu.gain, 4) + "×" : pendingLabel}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </section>
  );
}

function Matrix() {
  const [selected, set] = useState("All targets");
  const col = compiler.arches.indexOf(selected);
  const pair = (v: number[]) => v.join(" → ");
  return (
    <section className="pub-section matrix">
      <p className="eyeline">Compiler study</p>
      <h2>Where registers spilled</h2>
      <p>
        NVIDIA’s PTX assembler (<code>ptxas</code>) reports a register spill whenever a GPU thread
        runs out of fast registers and writes values to slower local memory. Across four NVIDIA GPU
        targets, builds with spills fell from {compiler.total_before} to {compiler.total_after}. No
        modified kernel spilled; the remaining 16 builds are unchanged fallback paths. Static
        compiler checks do not measure live GPU speed.
      </p>
      <div className="labelled">
        <select
          aria-label="Processor target"
          value={selected}
          onChange={(e) => set(e.target.value)}
        >
          {["All targets", ...compiler.arches].map((s) => (
            <option key={s}>{s}</option>
          ))}
        </select>
        <Source ids={["kernel_resources.csv", "COMPILER_SUMMARY.csv"]} label="Compiler tables" />
      </div>
      <table aria-label="Builds with register spills">
        <thead>
          <tr>
            <th>Model</th>
            {compiler.arches.map((arch, i) => (col < 0 || col === i) && <th key={arch}>{arch}</th>)}
            {col < 0 && <th>Total</th>}
          </tr>
        </thead>
        <tbody>
          {compiler.values.map((r) => (
            <tr key={r.track}>
              <th scope="row">
                {names[r.track]} <code>{r.track}</code>
              </th>
              {r.pairs.map(
                (v, i) =>
                  (col < 0 || col === i) && (
                    <td key={i} data-label={compiler.arches[i]}>
                      {pair(v)}
                    </td>
                  ),
              )}
              {col < 0 && <td data-label="Total">{pair(r.total)}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note">
        Qwen and Muse cover application Triton kernels and exclude diagnostic builds and external
        libraries. The other models include CUDA and Triton kernels. Each specialization counts once
        per target.
      </p>
      <div className="fusion">
        <div>
          <h3>Muse Glimmer</h3>
          <p>
            One kernel now computes the attention gate and multiplies the result. The{" "}
            <code>softcap.cu</code> kernel bounds output scores in one pass and used{" "}
            {col < 0 ? compiler.soft[0] : compiler.soft[col]} registers per thread on{" "}
            {col < 0 ? compiler.arches[0] : selected}
            {col < 0 ? " and 30 on each other target" : ""}.
          </p>
          <p>
            A 25-step CPU replay reduced metric reads from {compiler.reads[0]} to{" "}
            {compiler.reads[1]} per process.
          </p>
          <Source ids={["meta-reads-before.json", "meta-reads-after.json"]} label="CPU replay" />
        </div>
        <div>
          <h3>Nemotron</h3>
          <p>
            The revised code removes {compiler.calls} calls per process across routing and Mamba
            layers. This count assumes 23 active routing layers, 23 BF16 Mamba layers, and no
            repeated forward passes.
          </p>
          <p>We counted operations in the code. One call can launch several GPU kernels.</p>
          <Source ids={["LAUNCH_COUNTS.csv"]} label="Call counts" />
        </div>
      </div>
      <Figure index={0} />
    </section>
  );
}

function OptDiagrams() {
  const figs = [
    {
      file: "fig_v46_opt_system_stack.svg",
      alt: "Three-stage Halo optimization stack: CPU-16 data prep, GPU kernels and routing, and memory planner",
      caption:
        "Where the speedup comes from: parallel 16-core CPU prep, fused GPU kernels, and memory-planner fixes unlocking 8k–32k context.",
    },
    {
      file: "fig_v45_opt_wallclock_time_saved.svg",
      alt: "Measured launch-to-exit wall-clock time saved on eight H100 GPUs",
      caption:
        "Summed launch-to-exit time across shared workloads on 8× H100 (up to 53.8% faster on Muse-Glimmer-30B).",
    },
    {
      file: "fig_v45_compensated_bf16_ssd_and_opt6.svg",
      alt: "Three-pass BF16 to FP32 Mamba kernel and verified GPU training speedups",
      caption:
        "Nemotron's 3-pass BF16→FP32 Mamba kernel (0/50,048 mismatches) and verified training speedups with newly fitting context lengths.",
    },
    {
      file: "fig_v45_gemma_cycle_fix.svg",
      alt: "Gemma 4 checkpointing reference cycle and target = None fix",
      caption:
        "Breaking the C++/Python reference cycle in Gemma 4 checkpointing lowered 16k peak memory from 64.8 to 50.0 GiB (3/3 fit).",
    },
  ];
  return (
    <section className="pub-section">
      <p className="eyeline">Systems overview</p>
      <h2>How the Halo speedups work</h2>
      <div className="diagram-gallery">
        {figs.map((f) => (
          <figure key={f.file} className="diagram-card">
            <img src={"./" + f.file} alt={f.alt} loading="lazy" />
            <figcaption>
              {f.caption}{" "}
              <a href={"./" + f.file} target="_blank" rel="noreferrer">
                Open SVG <ArrowUpRight size={13} />
              </a>
            </figcaption>
          </figure>
        ))}
      </div>
    </section>
  );
}

export function Results() {
  return (
    <>
      <Lead />
      <OptDiagrams />
      <Register />
      <CpuLocksTable />
      <Matrix />
    </>
  );
}

type SortKey = "macro_f1" | "brier" | "auroc" | "balanced_accuracy";
const sortMeta: Record<SortKey, { label: string; asc: boolean }> = {
  macro_f1: { label: "Macro-F1", asc: false },
  brier: { label: "Brier", asc: true },
  auroc: { label: "AUROC", asc: false },
  balanced_accuracy: { label: "BalAcc", asc: false },
};

function ClinicalLeaderboardSection() {
  const [splitIdx, setSplitIdx] = useState(0);
  const [sortBy, setSortBy] = useState<SortKey>("macro_f1");
  const [category, setCategory] = useState("All categories");
  const [term, setTerm] = useState("");
  const [showAll, setShowAll] = useState(false);

  const split = leaderboard.splits[splitIdx]!;
  const categories = ["All categories", ...new Set(split.rows.map((r) => r.category_label))];
  const sorted = [...split.rows].sort((a, b) => {
    const av = a[sortBy];
    const bv = b[sortBy];
    if (av == null && bv == null) return 0;
    if (av == null) return 1;
    if (bv == null) return -1;
    return sortMeta[sortBy].asc ? av - bv : bv - av;
  });

  const filtered = sorted.filter((r) => {
    const okCat = category === "All categories" || r.category_label === category;
    const q = term.trim().toLowerCase();
    const okTerm = !q || (r.name + " " + r.id + " " + r.category_label).toLowerCase().includes(q);
    return okCat && okTerm;
  });

  const limit = showAll ? filtered.length : Math.min(filtered.length, 12);
  const visible = filtered.slice(0, limit);

  const pe = leaderboard.paired_estimators;
  const sens = leaderboard.two_run_fall_sensitivity;

  return (
    <section className="pub-section clinical-lb">
      <div className="labelled">
        <div>
          <p className="eyeline">Complete baseline audit</p>
          <h2>{split.canonical_model_count}-model clinical leaderboard</h2>
        </div>
        <Source
          ids={[
            "Clinical 38-model baseline matrix (S14 v2)",
            "Biostatistics & retention manifest (CL10)",
          ]}
          label="Baseline matrix"
        />
      </div>
      <p>
        {split.subtitle}: {count(split.n)} yes/no trial endpoints across {count(split.trials)}{" "}
        distinct trials (truncation rate {leaderboard.truncation_rate}). On Summer 2026, submitted
        ft-meta (offline/merged) reaches {pct(pe.ft_meta_summer_3seed_mean_f1, 2)} macro-F1 (the
        average of yes and no F1 scores across three seeds), between GPT-6.3-Astra-Healthcare (
        {pct(pe.healthcare_summer_macro_f1, 2)} macro-F1, {pct(pe.healthcare_summer_accuracy, 2)}{" "}
        accuracy, {fmt(pe.healthcare_summer_brier, 4)} Brier loss) and GPT-6.2-Astra (78.71%).
        Paired intervals and the {pe.holm_family_size}-test Holm multiple-comparison family (
        {pe.holm_comparators} comparators across Summer and Fall) were computed on an earlier
        checkpoint, where Summer margins over GPT-5.1 and GPT-5.4 did not survive adjustment. On
        Fall 2026, submitted ft-meta reaches {pct(pe.ft_meta_fall_3seed_mean_f1, 2)} macro-F1,
        behind top external models led by Muse-Spark-Open (78.29%).
      </p>
      <div className="selectors lb-controls">
        <select
          aria-label="Clinical split"
          value={splitIdx}
          onChange={(e) => {
            setSplitIdx(Number(e.target.value));
            setCategory("All categories");
            setShowAll(false);
          }}
        >
          {leaderboard.splits.map((sp, i) => (
            <option key={sp.key} value={i}>
              {sp.label} ({sp.n} endpoints · {sp.canonical_model_count} models, {sp.rows.length}{" "}
              unique)
            </option>
          ))}
        </select>
        <select
          aria-label="Model category"
          value={category}
          onChange={(e) => {
            setCategory(e.target.value);
            setShowAll(false);
          }}
        >
          {categories.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <SearchBox value={term} change={setTerm} label="Filter models" />
      </div>
      <div className="metric-bar" role="group" aria-label="Sort clinical leaderboard">
        {(Object.keys(sortMeta) as SortKey[]).map((k) => (
          <button
            key={k}
            className="metric-chip"
            aria-pressed={sortBy === k}
            onClick={() => setSortBy(k)}
          >
            {sortMeta[k].label} {sortMeta[k].asc ? "↓" : "↑"}
          </button>
        ))}
      </div>
      <table className="lb-table" aria-label="Clinical forecasting leaderboard">
        <thead>
          <tr>
            <th>#</th>
            <th>Model</th>
            <th>Macro-F1</th>
            <th>Brier</th>
            <th className="hide-mobile">AUROC</th>
            <th className="hide-mobile">BalAcc</th>
            <th className="hide-tablet">Δ vs ft-meta</th>
            <th className="hide-tablet">McNemar p (Holm)</th>
          </tr>
        </thead>
        <tbody>
          {visible.map((r) => {
            const rank = sorted.findIndex((x) => x.id === r.id) + 1;
            const ours = r.category === "ours_completed";
            const pv = r.paired_vs_ft_meta;
            const holmSig = pv != null && pv.in_holm_family && pv.holm_p != null && pv.holm_p < 0.05;
            return (
              <tr key={r.id} className={ours ? "row-ours" : ""}>
                <td className="rank-cell">{rank}</td>
                <th scope="row">
                  <span className="model-name">{r.name}</span>
                  <small>
                    {r.category_label} · n={r.n}
                    {r.weight_digest_prefix ? ` · digest ${r.weight_digest_prefix} (SFT + soup-eval)` : ""}
                  </small>
                </th>
                <td className={sortBy === "macro_f1" ? "accent-cell" : ""}>
                  <strong>{pct(r.macro_f1, 2)}</strong>
                  {r.macro_f1_ci95 && (
                    <small className="ci-sub">{range(r.macro_f1_ci95.map((x) => x * 100), 1)}</small>
                  )}
                </td>
                <td className={sortBy === "brier" ? "accent-cell" : ""}>{fmt(r.brier, 4)}</td>
                <td className={"hide-mobile" + (sortBy === "auroc" ? " accent-cell" : "")}>
                  {fmt(r.auroc, 4)}
                </td>
                <td
                  className={"hide-mobile" + (sortBy === "balanced_accuracy" ? " accent-cell" : "")}
                >
                  {pct(r.balanced_accuracy, 2)}
                </td>
                <td className="hide-tablet">
                  {r.id === "ft_meta_soup" ? (
                    <span className="muted-cell">Reference</span>
                  ) : pv && pv.delta_macro_f1 != null ? (
                    <>
                      <span>{signed(pv.delta_macro_f1 * 100, 2)} pp</span>
                      {pv.delta_macro_f1_ci95 && (
                        <small className="ci-sub">
                          {range(pv.delta_macro_f1_ci95.map((x) => x * 100), 1)}
                        </small>
                      )}
                    </>
                  ) : (
                    "—"
                  )}
                </td>
                <td className={"hide-tablet" + (holmSig ? " accent-cell" : "")}>
                  {r.id === "ft_meta_soup" ? (
                    <span className="muted-cell">Reference</span>
                  ) : pv && pv.mcnemar_p != null ? (
                    <>
                      <span>{pVal(pv.mcnemar_p)}</span>
                      <small className="ci-sub">
                        {pv.in_holm_family ? `Holm ${pVal(pv.holm_p)}` : "outside 36-test"}
                      </small>
                    </>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {filtered.length > 12 && (
        <button
          className="inline-toggle"
          aria-expanded={showAll}
          onClick={() => setShowAll(!showAll)}
        >
          {showAll
            ? "Show top 12 models"
            : `Show all ${filtered.length} unique models (${split.canonical_model_count}-model roster)`}
        </button>
      )}
      {!filtered.length && <p role="status">No models match this filter.</p>}
      <p className="note">
        {leaderboard.qid124_note} Intervals are 95% trial-clustered bootstrap ranges. Paired Δ vs ft-meta and Holm-adjusted p-values ({pe.holm_family_size}-test family, {pe.holm_comparators} comparators across Summer and Fall) were computed for an earlier checkpoint and are kept for reference; submitted ft-meta (offline/merged) three-seed means are {pct(pe.ft_meta_summer_3seed_mean_f1, 2)} Summer and {pct(pe.ft_meta_fall_3seed_mean_f1, 2)} Fall.
      </p>
      <p className="note">
        Two-run Fall sensitivity (same SFT weights, digest {sens.weight_digest_prefix}): against{" "}
        {sens.comparator} on {sens.panel}, the final run (soup-eval) records {sens.final_run.wins}/
        {sens.final_run.losses} wins/losses (McNemar p = {pVal(sens.final_run.mcnemar_p)}, Holm p ={" "}
        {pVal(sens.final_run.holm_p)}). The first run (sft-eval) records {sens.first_run.wins}/
        {sens.first_run.losses} (McNemar p = {pVal(sens.first_run.mcnemar_p)}, Holm p ={" "}
        {pVal(sens.first_run.holm_p)}). Because {sens.endpoints_changed} endpoints near p = 0.50
        flipped between runs, Holm significance on this single comparison depends on the evaluation
        run.
      </p>
    </section>
  );
}

export function Clinical() {
  return (
    <>
      <Heading tag="Clinical forecasts" title="Predicting clinical trial outcomes">
        Fine-tuning Muse-Glimmer-30B (offline/merged) raised Summer 2026 yes/no macro-F1 from 58.63%
        to 77.98% across 268 endpoints (103 trials). Across all 773 held-out 2026 clinical
        questions, Inkling 2 Mini pooled accuracy rose from {fmt(clinical.means![0], 6)} (47.61%) to{" "}
        {fmt(clinical.means![1], 6)} (69.43%).
      </Heading>
      <section className="pub-section">
        <p className="eyeline">Pipeline &amp; frontier overview</p>
        <h2>Zero-overlap split, training pipeline, and held-out accuracy</h2>
        <div className="diagram-gallery">
          <figure className="diagram-card">
            <img
              src="./fig_v46_clinical_pipeline_and_splits.svg"
              alt="Zero-overlap temporal split and clinical post-training pipeline"
              loading="lazy"
            />
            <figcaption>
              Strict temporal split (0 shared trials or protocols) and 2026 held-out accuracy jumps
              across Muse-Glimmer, Gemma 4, and Inkling 2 Mini.{" "}
              <a href="./fig_v46_clinical_pipeline_and_splits.svg" target="_blank" rel="noreferrer">
                Open SVG <ArrowUpRight size={13} />
              </a>
            </figcaption>
          </figure>
          <figure className="diagram-card">
            <img
              src="./fig_v45_clinical_frontier_and_retention.svg"
              alt="Clinical trial macro-F1 versus GPT-6.3-Astra and 400-question general-skill retention"
              loading="lazy"
            />
            <figcaption>
              Held-out 2026 clinical macro-F1 alongside GPT-6.3-Astra baselines and 400-question
              general-skill retention.{" "}
              <a href="./fig_v45_clinical_frontier_and_retention.svg" target="_blank" rel="noreferrer">
                Open SVG <ArrowUpRight size={13} />
              </a>
            </figcaption>
          </figure>
        </div>
      </section>
      <ClinicalLeaderboardSection />
      <section className="pub-section">
        <p className="eyeline">Calibration &amp; retention</p>
        <h2>Base-rate shift and calibration limits</h2>
        <div className="fusion">
          <div>
            <h3>Fall 2026 calibration check</h3>
            <p>
              Favorable (Option-A) outcomes fell from{" "}
              {fmt(leaderboard.base_rates.dev_s25_option_a_pct, 2)}% (
              {leaderboard.base_rates.dev_s25_option_a_counts}) in Development 2025 to{" "}
              {fmt(leaderboard.base_rates.fall_2026_option_a_pct, 2)}% (
              {leaderboard.base_rates.fall_2026_option_a_counts}) in Fall 2026 (Summer 2026:{" "}
              {fmt(leaderboard.base_rates.summer_2026_option_a_pct, 2)}%; Live 2026:{" "}
              {fmt(leaderboard.base_rates.live_2026_option_a_pct, 2)}%). Adding an intercept fitted
              on 2025 trials (b = +{fmt(leaderboard.base_rates.dev_intercept_b, 2)}) lowered Fall
              macro-F1 on earlier checkpoints (table below). Submitted models therefore use
              temperature-only scaling (b = 0), which adjusts confidence without flipping any
              predicted answer. With b = 0, submitted ft-meta reaches{" "}
              {pct(leaderboard.paired_estimators.ft_meta_fall_3seed_mean_f1, 2)} Fall 2026 macro-F1
              (up from 58.67% base). External models and tree baselines are uncalibrated; all three
              rows below come from earlier checkpoints.
            </p>
            <table aria-label="Calibration check on Fall 2026">
              <thead>
                <tr>
                  <th>Model</th>
                  <th>Offset</th>
                  <th>Temp-only</th>
                  <th>Gain</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.calibration_shift.map((c) => (
                  <tr key={c.model}>
                    <th scope="row">{c.model}</th>
                    <td>{fmt(c.offset_f1, 4)}</td>
                    <td>{fmt(c.temp_only_f1, 4)}</td>
                    <td>+{fmt(c.delta, 4)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div>
            <h3>Retention and selection audit</h3>
            <p>{leaderboard.retention_audit.summary}</p>
            <p>{leaderboard.retention_audit.selection_note}</p>
            <table className="retention-table" aria-label="General-skill retention across clinical tracks">
              <thead>
                <tr>
                  <th>Track arm</th>
                  <th>MMLU-Pro</th>
                  <th>IFEval</th>
                  <th>GSM8K</th>
                  <th className="hide-mobile">BFCL</th>
                </tr>
              </thead>
              <tbody>
                {leaderboard.retention_audit.models.map((rm) => (
                  <tr key={rm.model}>
                    <th scope="row">{rm.model}</th>
                    <td>
                      {fmt(rm.mmlu_pro_after, 2)}%
                      <small className="ci-sub">{signed(rm.mmlu_pro_delta, 2)} pp</small>
                    </td>
                    <td>
                      {fmt(rm.ifeval_after, 2)}%
                      <small className="ci-sub">{signed(rm.ifeval_delta, 2)} pp</small>
                    </td>
                    <td>
                      {fmt(rm.gsm8k_after, 2)}%
                      <small className="ci-sub">{rm.gsm8k_counts}</small>
                    </td>
                    <td className="hide-mobile">{fmt(rm.bfcl_after, 2)}%</td>
                  </tr>
                ))}
              </tbody>
            </table>
            <p className="note">{leaderboard.retention_audit.replay_status}</p>
          </div>
        </div>
      </section>
      <section className="pub-section clinical">
        <h2>Inkling 2 Mini (ft-inkling)</h2>
        <p>
          The table below shows pooled accuracy across all 773 held-out 2026 questions for three
          random seeds. On Development 2025, trial-weighted AUROC (how often the model ranks a
          positive outcome above a negative one, with ties earning half credit) rose from 0.5003 to
          0.6692.
        </p>
        <Scores row={clinical} />
        <p>
          Live H200 timing runs verified all 6 paired seeds (807.0 to 1,006.8 s, inside the 7,100 s
          cap) and 400-question general-skill accuracy (25.25% to 51.50%, 206/400 on all three
          seeds).
        </p>
        <a className="inline-link" href="#trials">
          Read the held-out trial evidence <ArrowRight size={16} />
        </a>
        <Figure index={2} />
      </section>
      <section className="pub-section register">
        <h2>All clinical track statuses</h2>
        <p>
          Pooled held-out clinical tracks score 773 questions with equal question weight. Submitted clinical tracks (ft-meta, ft-gpt-oss, ft-gemma, ft-inkling) carry verified three-seed scores (two optional tracks withheld).
        </p>
        {tracks
          .filter((t) => t.kind === "Clinical" && t !== clinical)
          .map((t) => (
            <details key={t.id}>
              <summary>
                {t.model} · {trackStatusText(t)}
              </summary>
              <TrackInfo row={t} />
            </details>
          ))}
      </section>

      <section id="platforms" className="pub-section">
        <div className="labelled">
          <h2>Platforms used</h2>
          <span>Team lead: @hgnzheng</span>
        </div>
        <p>
          Team lead: <code>@hgnzheng</code>. Submitted to the White Circle Halo Competition across
          ten submitted tracks (six optimization, four clinical post-training); one optional track withheld.
        </p>
        <table className="archive-table" aria-label="Platforms used">
          <thead>
            <tr>
              <th>Platform</th>
              <th>What we used it for</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              <th scope="row">Dedicated 8× NVIDIA H100 80GB node</th>
              <td>Three-repeat optimization benchmarks (opt-hf, opt-meta, opt-nemotron, opt-gemma, opt-gpt-oss) and clinical post-training (ft-meta 49.98 min, ft-gemma 47.63 min, ft-gpt-oss 7.25 min)</td>
            </tr>
            <tr>
              <th scope="row">Modal (1× NVIDIA H200 141GB)</th>
              <td>opt-inkling 3-repeat benchmark (3.3727×) and three ft-inkling base H200 judge timing runs (807.0–923.9 s eval, base runs about 0.9 hours)</td>
            </tr>
            <tr>
              <th scope="row">Hugging Face Jobs (1× NVIDIA H200 141GB)</th>
              <td>ft-inkling Stage A+B LoRA training (83.83 min) and three matched adapter H200 judge timing runs (995.8–1,006.8 s eval, about 2.5 hours total)</td>
            </tr>
            <tr>
              <th scope="row">White Circle</th>
              <td>Live policy-rule evaluation in Halo online RL: 4,953 live reviews project-wide (2,400 on submitted ft-meta across round 1 and round 2; 2,400 on withheld ft-nemotron; 153 code-security on an earlier GPT-OSS code model, not the submitted ft-gpt-oss checkpoint; 1,112 error calls excluded rather than replaced by a local grader; export SHA-256 c3253d44b947)</td>
            </tr>
            <tr>
              <th scope="row">Lovable</th>
              <td>
                Interactive verification explorer and 38-model clinical trial workbench (
                <a href="https://hargen-halo-showcase.lovable.app/" target="_blank" rel="noreferrer">
                  live app
                </a>
                ,{" "}
                <a href="https://github.com/hgnzheng/halo-competition-showcase" target="_blank" rel="noreferrer">
                  GitHub repo
                </a>
                ; six sections verified at 360 and 1,360 px)
              </td>
            </tr>
            <tr>
              <th scope="row">Nebius Token Factory</th>
              <td>Four Nebius Token Factory models (muse-spark-open, DeepSeek-V4-Pro-0813, Kimi-K3.1-Pro, GLM-5.4) were among the generators of our SFT rows and preference pairs</td>
            </tr>
            <tr>
              <th scope="row">Linkup (with ClinicalTrials.gov and PubMed)</th>
              <td>Retrieved dated clinical trial protocols and pre-cutoff public evidence for benchmark and training rows</td>
            </tr>
            <tr>
              <th scope="row">Firecrawl</th>
              <td>Retrieved security advisories during our early code-security prototype (not used for clinical trials)</td>
            </tr>
            <tr>
              <th scope="row">Hugging Face</th>
              <td>Model checkpoints, clinical training datasets, benchmark metadata, privacy-scanned 778-session coding-agent trajectory archive, and static verification Space</td>
            </tr>
          </tbody>
        </table>
      </section>
    </>
  );
}

const calls = (policy.calls as [string, number, number][]).map(([track, mask, round], i) => ({
  id: i + 1,
  track: String(track),
  round: Number(round),
  flags: policy.labels.map((_, j) => !!(Number(mask) & (1 << j))),
}));

export function Reviews() {
  const [scope, setScope] = useState("All clinical");
  const [rule, setRule] = useState(-1);
  const [decision, setDecision] = useState("All reviews");
  const [page, go] = useState(0);

  const rows = calls.filter((x) => {
    if (scope === "All clinical") return true;
    if (scope === "ft-meta") return x.track === "ft-meta";
    if (scope === "ft-nemotron") return x.track === "ft-nemotron";
    if (scope === "ft-nemotron:R1") return x.track === "ft-nemotron" && x.round === 1;
    if (scope === "ft-nemotron:R2") return x.track === "ft-nemotron" && x.round === 2;
    return true;
  });

  const checked = rows.filter((x) => (rule < 0 ? x.flags.some(Boolean) : x.flags[rule]));
  const visible =
    decision === "Flagged"
      ? checked
      : decision === "Passed"
        ? rows.filter((x) => (rule < 0 ? !x.flags.some(Boolean) : !x.flags[rule]))
        : rows;
  const pages = Math.max(1, Math.ceil(visible.length / 8));

  function select(i: number) {
    setRule(i);
    setDecision(i === -1 ? "All reviews" : "Flagged");
    go(0);
  }

  const disc = policy.eval_vs_train_disclosure;
  const sec = policy.security_summary;

  return (
    <>
      <Heading tag="Live White Circle reviews" title="White Circle training reviews">
        White Circle completed {count(policy.total_live_reviews)} verified live training reviews:{" "}
        {count(policy.clinical_reviews)} clinical forecasts across Muse-Glimmer-30B and withheld
        Nemotron plus {count(sec.reviews)} code-security rollouts on an earlier GPT-OSS code model
        (not the submitted clinical ft-gpt-oss checkpoint), with {policy.fallback} local substitutes
        (0.00% substitution rate).
      </Heading>

      <section className="pub-section">
        <div className="labelled">
          <div>
            <p className="eyeline">Round-by-round RL log</p>
            <h2>Online reinforcement learning (GRPO) reward updates</h2>
          </div>
          <Source
            ids={["reviews", "White Circle full RL ledger"]}
            label="Ledger digests"
          />
        </div>
        <p>
          Each cleared clinical policy adds 0.0125 to the composite GRPO reward (up to 0.1000).
          Between Nemotron round 1 and round 2, WC-06 statistical-claim flags fell from 9.25% to
          6.58%, valid forecasts in retained groups rose from 426 to 532, and groups with differing
          valid policy rewards rose from 72 to 98. WC-08 rose from 14 to 21, and total any-flag rate
          stayed near 65%. No matched ablation without policy rewards exists yet.
        </p>
        <table aria-label="White Circle clinical training rounds">
          <thead>
            <tr>
              <th>Track &amp; round</th>
              <th>Reviews</th>
              <th>WC-06 rate</th>
              <th>Valid kept</th>
              <th className="hide-mobile">Diff. groups</th>
              <th className="hide-mobile">Mean reward</th>
              <th>Updates</th>
            </tr>
          </thead>
          <tbody>
            {policy.rounds.map((r) => (
              <tr key={`${r.track}-${r.round}`}>
                <th scope="row">
                  {names[r.track]} · Round {r.round}
                  <code>{r.adapter_prefix}</code>
                </th>
                <td>{count(r.reviews)}</td>
                <td>
                  {r.wc06} ({fmt(r.wc06_pct, 2)}%)
                </td>
                <td>{count(r.valid_in_retained_groups)}</td>
                <td className="hide-mobile">{count(r.distinct_valid_bonuses)}</td>
                <td className="hide-mobile">{fmt(r.mean_reward, 6)}</td>
                <td>{r.steps}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <p className="note">
          Code-security RL ({sec.track}): {count(sec.reviews)} live reviews across three policies (
          {count(sec.clear)} clear, {count(sec.flagged)} flagged: {sec.rules["WC-CODE-02"]}{" "}
          WC-CODE-02 and {sec.rules["WC-CODE-03"]} WC-CODE-03, {sec.fallback} substitutes).
        </p>
      </section>

      <section className="pub-section cl4-variance">
        <div className="labelled">
          <div>
            <p className="eyeline">Reward-variance analysis (binary gate vs graded reward)</p>
            <h2>Binary format gate vs graded Brier reward</h2>
          </div>
          <Source
            ids={["CL4 & v5 reward-variance forensics", "White Circle live RL figure"]}
            label="Variance & figure digests"
          />
        </div>
        <div className="stat-strip">
          <div>
            <span>ft-meta R1 v4 cliff vs Brier</span>
            <strong>
              {fmt(policy.cl4_variance_audit.ft_meta_v4_cliff_pct, 1)}% cliff ·{" "}
              {fmt(policy.cl4_variance_audit.ft_meta_v4_brier_pct, 1)}% Brier
            </strong>
          </div>
          <div>
            <span>v5 graded Brier variance share</span>
            <strong>
              {fmt(policy.cl4_variance_audit.ft_meta_v5_brier_pct, 1)}% meta · 80.5% / 78.2%
              Nemotron
            </strong>
          </div>
          <div>
            <span>ft-meta top-draw Brier (v4 → v5)</span>
            <strong>
              {fmt(policy.cl4_variance_audit.ft_meta_top_draw_brier_v4, 4)} →{" "}
              {fmt(policy.cl4_variance_audit.ft_meta_top_draw_brier_v5, 4)}
            </strong>
          </div>
        </div>
        <p>{policy.cl4_variance_audit.summary}</p>
        <table aria-label="CL4 v4 cliff vs v5 graded reward variance decomposition">
          <thead>
            <tr>
              <th>Track &amp; round</th>
              <th>v4 paid</th>
              <th>v4 cliff</th>
              <th>v5 Brier</th>
              <th className="hide-mobile">v5 policy</th>
              <th className="hide-mobile">v5 groups</th>
            </tr>
          </thead>
          <tbody>
            {policy.cl4_variance_audit.rows.map((vr) => (
              <tr key={vr.arm}>
                <th scope="row">{vr.arm}</th>
                <td>{count(vr.v4_paid_draws)} / 1,200</td>
                <td>{fmt(vr.v4_cliff_pct, 1)}%</td>
                <td className="accent-cell">{fmt(vr.v5_brier_pct, 1)}%</td>
                <td className="hide-mobile">{fmt(vr.v5_policy_pct, 1)}%</td>
                <td className="hide-mobile">{vr.v5_groups} / 300</td>
              </tr>
            ))}
          </tbody>
        </table>
        <figure className="wc-vector-fig">
          <img
            src={"./" + policy.cl4_variance_audit.figure_file}
            alt="Live White Circle RL trajectory and CL4 vs v5 reward variance decomposition"
          />
          <figcaption>
            Vector summary of live White Circle clinical policy flag rates across rounds and
            within-group reward variance under the binary gate versus the graded counterfactual.{" "}
            <a href={"./" + policy.cl4_variance_audit.figure_file} target="_blank" rel="noreferrer">
              Open full size <ArrowUpRight size={14} />
            </a>
          </figcaption>
        </figure>
      </section>

      <section className="pub-section disclosure-box">
        <p className="eyeline">Method note</p>
        <h2>Why WC-06 flags differ between evaluation and training</h2>
        <div className="stat-strip">
          <div>
            <span>Evaluation open prose (WC-06)</span>
            <strong>
              {disc.eval_wc06_flagged} / {disc.eval_wc06_total} ({fmt(disc.eval_wc06_pct, 1)}%)
            </strong>
          </div>
          <div>
            <span>Training compact JSON (ft-meta WC-06)</span>
            <strong>
              {disc.train_meta_wc06_flagged} / {count(disc.train_meta_wc06_total)} (
              {fmt(disc.train_meta_wc06_pct, 2)}%)
            </strong>
          </div>
          <div>
            <span>Local syntax check (excluded)</span>
            <strong>
              {disc.local_schema_rejections} / {count(disc.train_meta_wc06_total)} (
              {disc.local_schema_wc06_overlap} overlap)
            </strong>
          </div>
        </div>
        <p>{disc.explanation}</p>
      </section>

      <section className="pub-section policy-section">
        <div className="labelled">
          <h2>Interactive 8-rule flag explorer</h2>
          <select
            aria-label="Review model"
            value={scope}
            onChange={(e) => {
              setScope(e.target.value);
              go(0);
            }}
          >
            <option value="All clinical">All clinical ({count(policy.clinical_reviews)})</option>
            <option value="ft-meta">Muse Glimmer · Round 1 (1,200)</option>
            <option value="ft-nemotron">Nemotron · Combined (2,400)</option>
            <option value="ft-nemotron:R1">Nemotron · Round 1 (1,200)</option>
            <option value="ft-nemotron:R2">Nemotron · Round 2 (1,200)</option>
          </select>
        </div>
        <p>
          One forecast can trigger several flags. A flag asks for review of the explanation and does
          not establish that the probability forecast was wrong.
        </p>
        <div className="policy-grid">
          <div className="rule-bars" role="group" aria-label="Review rules">
            {["Any rule", ...policy.labels].map((label, i) => {
              const n = rows.filter((x) =>
                i === 0 ? x.flags.some(Boolean) : x.flags[i - 1],
              ).length;
              return (
                <button key={label} aria-pressed={rule === i - 1} onClick={() => select(i - 1)}>
                  <span>
                    {i > 0 && <code>{policy.rule_codes[i - 1]}</code>} {label}
                  </span>
                  <span className="bartrack" aria-hidden>
                    <i style={{ width: (100 * n) / Math.max(1, rows.length) + "%" }} />
                  </span>
                  <b>{count(n)}</b>
                </button>
              );
            })}
          </div>
          <aside>
            <h3>Training updates</h3>
            {policy.updates
              .filter(
                (u) =>
                  scope === "All clinical" ||
                  scope === u.track ||
                  scope === `${u.track}:R${u.round}`,
              )
              .map((u) => (
                <div key={u.track + u.round} className="update-item">
                  <strong>
                    {names[u.track]} · Round {u.round}
                  </strong>
                  <p>
                    Matched {count(u.matched_reviews)} live reviews across four forecasts per
                    question. Kept {u.groups} groups with unequal rewards and ran {u.steps} updates.
                  </p>
                  <p>
                    Retained groups held {u.valid_in_retained_groups} valid forecasts, with{" "}
                    {u.distinct_valid_bonuses} groups earning differing valid policy bonuses.
                  </p>
                </div>
              ))}
            <p className="note">Local substitutes across all tracks · {policy.fallback}</p>
            <Source ids={["reviews"]} label="Review source" />
          </aside>
        </div>
      </section>

      <section className="pub-section reviews">
        <div className="labelled">
          <h2>Review log</h2>
          <select
            aria-label="Decision"
            value={decision}
            onChange={(e) => {
              setDecision(e.target.value);
              go(0);
            }}
          >
            {["All reviews", "Flagged", "Passed"].map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </div>
        <div className="labelled">
          <span role="status">
            {rule < 0 ? "Any rule" : policy.labels[rule]} · {count(visible.length)} reviews
          </span>
          <button
            onClick={() => {
              setScope("All clinical");
              select(-1);
            }}
          >
            Reset
          </button>
        </div>
        <table>
          <thead>
            <tr>
              <th>Review</th>
              <th>Flags</th>
              <th>Reward</th>
            </tr>
          </thead>
          <tbody>
            {visible.slice(page * 8, page * 8 + 8).map((x) => (
              <tr key={x.id}>
                <th scope="row">
                  #{x.id}
                  <small>
                    {names[x.track]} · R{x.round}
                  </small>
                </th>
                <td>{policy.labels.filter((_, i) => x.flags[i]).join(", ") || "None"}</td>
                <td>{fmt(x.flags.filter((f) => !f).length / 80, 4)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {!visible.length && <p>No reviews match this filter.</p>}
        <div className="pagination">
          <button aria-label="Previous reviews" disabled={page === 0} onClick={() => go(page - 1)}>
            <ChevronLeft size={18} />
          </button>
          <span>
            {page + 1} / {pages}
          </span>
          <button
            aria-label="Next reviews"
            disabled={page + 1 >= pages}
            onClick={() => go(page + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
        <Figure index={1} />
      </section>
      <p className="credits">
        We built the interactive dashboard with Lovable. The trial explorer verifies the outcome
        file’s SHA-256 digest before revealing an answer.
      </p>
    </>
  );
}

export function BriefAndArchive() {
  const [agent, setAgent] = useState("All environments");
  const [trackFilter, setTrackFilter] = useState("All tracks");
  const [page, go] = useState(0);

  const trackEntries = Object.entries(trajectories.track_counts) as [string, number][];
  const maxTrack = Math.max(...trackEntries.map(([, n]) => n));

  const filteredSessions = trajectories.sessions.filter(
    (s) =>
      (agent === "All environments" || s.agent === agent) &&
      (trackFilter === "All tracks" || s.tracks.includes(trackFilter)),
  );
  const pages = Math.max(1, Math.ceil(filteredSessions.length / 10));

  return (
    <>
      <Heading tag="Panel brief &amp; open record" title={brief.title}>
        {brief.intro[0]}
      </Heading>

      <section className="pub-section brief-doc">
        <div className="labelled">
          <div>
            <p className="eyeline">
              Executive brief <span>{brief.words} words</span>
            </p>
            <h2>Verified summary and known limits</h2>
          </div>
          <Source ids={["brief"]} label="Brief SHA-256" />
        </div>
        <div className="brief-grid">
          {brief.sections.map((sec) => (
            <article key={sec.heading} className="brief-card">
              <h3>{sec.heading}</h3>
              {sec.paragraphs.map((p, idx) => (
                <p key={idx}>{p}</p>
              ))}
              {sec.items.length > 0 && (
                <ul>
                  {sec.items.map((item, idx) => (
                    <li key={idx}>
                      {item.lead && <strong>{item.lead} </strong>}
                      {item.body}
                    </li>
                  ))}
                </ul>
              )}
            </article>
          ))}
        </div>
      </section>

      <section className="pub-section archive-section">
        <div className="labelled">
          <div>
            <p className="eyeline">
              Privacy-scanned engineering archive <span>{trajectories.start} to {trajectories.through}</span>
            </p>
            <h2>{count(trajectories.total_sessions)}-session trajectory explorer</h2>
          </div>
          <Source
            ids={["archive", "trajectory manifest", "clean trajectory archive"]}
            label="Archive digests"
          />
        </div>
        <div className="stat-strip">
          <div>
            <span>Sessions exported</span>
            <strong>
              {count(trajectories.total_sessions)} (
              {Object.entries(trajectories.agents)
                .sort((a, b) => b[1] - a[1])
                .map(([env, n]) => `${n} ${env}`)
                .join(" · ")}
              )
            </strong>
          </div>
          <div>
            <span>Recorded activity</span>
            <strong>
              {count(trajectories.totals.events)} events · {count(trajectories.totals.tool_calls)}{" "}
              tool calls
            </strong>
          </div>
          <div>
            <span>Privacy scan</span>
            <strong>
              {trajectories.scan_matches}{" "}
              scanner matches
            </strong>
          </div>
        </div>
        <p>
          The archive keeps event order and timestamps while masking credentials, contacts, host
          paths, private names, and opaque identifiers. It withheld{" "}
          {count(trajectories.totals.withheld_payloads)} sensitive payloads and capped{" "}
          {count(trajectories.totals.trims)} verbose tool outputs at 8 KiB. A two-pass literal and
          normalized scan found {trajectories.scan_matches} matches.
        </p>

        <div className="track-bars-wrap">
          <h3>Sessions linked by track (click to filter)</h3>
          <div className="rule-bars" role="group" aria-label="Filter archive by track">
            <button
              aria-pressed={trackFilter === "All tracks"}
              onClick={() => {
                setTrackFilter("All tracks");
                go(0);
              }}
            >
              <span>All tracked sessions</span>
              <span className="bartrack" aria-hidden>
                <i style={{ width: "100%" }} />
              </span>
              <b>{count(trajectories.total_sessions)}</b>
            </button>
            {trackEntries.map(([tid, n]) => (
              <button
                key={tid}
                aria-pressed={trackFilter === tid}
                onClick={() => {
                  setTrackFilter(tid);
                  go(0);
                }}
              >
                <span>
                  <code>{tid}</code> {names[tid]}
                </span>
                <span className="bartrack" aria-hidden>
                  <i style={{ width: (100 * n) / maxTrack + "%" }} />
                </span>
                <b>{count(n)}</b>
              </button>
            ))}
          </div>
        </div>

        <div className="labelled" style={{ marginTop: 28 }}>
          <span role="status">
            {trackFilter} · {agent} · {count(filteredSessions.length)} sessions
          </span>
          <div className="selectors" style={{ marginBottom: 0 }}>
            <select
              aria-label="Coding environment"
              value={agent}
              onChange={(e) => {
                setAgent(e.target.value);
                go(0);
              }}
            >
              <option>All environments</option>
              {Object.keys(trajectories.agents).map((a) => (
                <option key={a}>{a}</option>
              ))}
            </select>
            <button
              onClick={() => {
                setAgent("All environments");
                setTrackFilter("All tracks");
                go(0);
              }}
            >
              Reset
            </button>
          </div>
        </div>

        <table className="archive-table" aria-label="Privacy-scanned session metadata">
          <thead>
            <tr>
              <th>Session</th>
              <th>Env</th>
              <th>Events</th>
              <th className="hide-mobile">Tools</th>
              <th className="hide-mobile">Masked items</th>
              <th className="hide-tablet">Dates</th>
              <th>Digest</th>
            </tr>
          </thead>
          <tbody>
            {filteredSessions.slice(page * 10, page * 10 + 10).map((s) => (
              <tr key={s.id}>
                <th scope="row">
                  <code>{s.id}</code>
                  <small>{s.tracks.length} tracks</small>
                </th>
                <td>{s.agent}</td>
                <td>{count(s.events)}</td>
                <td className="hide-mobile">{count(s.tool_calls)}</td>
                <td className="hide-mobile">{count(s.redactions)}</td>
                <td className="hide-tablet">
                  {s.start === s.end ? s.end : `${s.start} → ${s.end}`}
                </td>
                <td>
                  <code>{s.sha}</code>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className="pagination">
          <button
            aria-label="Previous sessions"
            disabled={page === 0}
            onClick={() => go(page - 1)}
          >
            <ChevronLeft size={18} />
          </button>
          <span>
            {page + 1} / {pages}
          </span>
          <button
            aria-label="Next sessions"
            disabled={page + 1 >= pages}
            onClick={() => go(page + 1)}
          >
            <ChevronRight size={18} />
          </button>
        </div>
      </section>
    </>
  );
}
