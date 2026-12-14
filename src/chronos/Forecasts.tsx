import { useState } from "react";
import { ArrowDown, ArrowUpRight } from "lucide-react";
import { fmt, panels as archive, qLabel, signed, range } from "./model";
import { Heading, Tabs, Source, Dialog, SearchBox } from "./ui";
import data from "./data_v4/paired.json";
import { Calibration, Disclosure, Sensitivity, Inkling } from "./Diagnostics";
import { ClinicalRuns } from "./FinalRuns";

const metrics = {
  macro_f1: "Macro-F1",
  balanced_accuracy: "BalAcc",
  auroc: "AUROC",
  brier: "Brier",
};
type Metric = keyof typeof metrics;
const keys = Object.keys(metrics) as Metric[];
const descriptions = {
  macro_f1:
    "Macro-F1 gives equal weight to the F1 score for each outcome. F1 combines precision and recall.",
  balanced_accuracy:
    "Balanced accuracy averages the fraction of correct forecasts in each outcome class.",
  auroc:
    "AUROC measures how often the model ranks a positive endpoint above a negative one. Ties count for half.",
  brier: "Brier loss is the mean squared error of the predicted probability of improvement.",
};
type Estimate = { delta: number; ci95: number[]; p: number; q: number };
type Row = {
  name: string;
  family: string;
  n: number;
  trials: number;
  scores: Record<Metric, number>;
  ci95: Record<Metric, number[]>;
  paired: Partial<Record<string, Record<Metric, Estimate>>>;
};
type Panel = {
  name: string;
  split: string;
  n: number;
  trials: number;
  comparisons: number;
  scores: Row[];
};
const panels: Panel[] = data.panels;
const readable = (name: string) =>
  name === "Inkling base"
    ? "Inkling-2-Mini-Base"
    : name
        .replace(" views ", " · Four prompts · ")
        .replace(" evidence ", " · With evidence · ")
        .replace(" token ", " · Token · ")
        .replace(" stated ", " · Stated · ")
        .replace("offset", "intercept")
        .replace("temperature", "temperature only")
        .replace("Earlier Meta ", "Meta · seed ")
        .replace("Earlier Nemotron ", "Nemotron · seed ");
function previous(panel: Panel) {
  return archive.find((p) => p.name === panel.name)!;
}
function response(row: Row, panel: Panel) {
  const slug = (s: string) => s.toLowerCase().replaceAll(" ", "-");
  return previous(panel).scores.find((s) => slug(s.name) === slug(row.name));
}

function Summary({
  row,
  close,
  panel,
  baseline,
}: {
  row: Row;
  close: () => void;
  panel: Panel;
  baseline: string;
}) {
  const paired = row.paired[baseline];
  const original = response(row, panel);
  return (
    <Dialog title={readable(row.name)} close={close}>
      <p>
        {panel.name} 2026 · {row.family} · {row.n} of {panel.n} endpoints · {row.trials} of{" "}
        {panel.trials} trials
      </p>
      {paired && (
        <p>
          Paired changes compare this forecast with {baseline} on the same {row.n} endpoints.
          Positive changes favor this forecast.
        </p>
      )}
      {keys.map((k) => {
        const test = paired?.[k];
        return (
          <div key={k}>
            <div className="line">
              <strong>{metrics[k]}</strong>
              <span className="num">{fmt(row.scores[k], 6)}</span>
            </div>
            <p className="note">{descriptions[k]}</p>
            <p>
              95% CI <span className="num">{range(row.ci95[k], 6)}</span>
            </p>
            {test && (
              <p className="note">
                {k === "brier" ? "Brier reduction" : "Difference"}{" "}
                <span className="num">{signed(test.delta, 6)}</span>
                {" · "}95% CI <span className="num">{range(test.ci95, 6)}</span>
                <br />
                Two-sided p = {test.p.toPrecision(4)} · FDR-adjusted q = {test.q.toPrecision(4)}
              </p>
            )}
          </div>
        );
      })}
      {row.family === "Frontier" && (
        <p className="note">
          Reported request errors {original?.errors ?? "unavailable"} · Unreadable responses{" "}
          {original?.failed ?? "unavailable"}. Coverage counts scored endpoints.
        </p>
      )}
      <Source
        label="Score receipts"
        ids={["Paired statistics", previous(panel).ref, ...(original ? [original.ref] : [])]}
      />
    </Dialog>
  );
}

function Comparison({ rows, metric, panel }: { rows: Row[]; metric: Metric; panel: Panel }) {
  const winners = Array.from(new Set(rows.map((r) => r.family)), (family) =>
    rows.find((r) => r.family === family)!,
  );
  return (
    <figure className="paper forecast-chart">
      <figcaption className="row-title">
        <div>
          <span className="figure-number">Fig. 2</span>Best {metrics[metric]} by model family
        </div>
        <span className="note">
          {panel.n} binary endpoints · {panel.trials} trials
        </span>
      </figcaption>
      <div className="forest">
        {winners.map((r) => {
          const [lo, hi] = r.ci95[metric] as [number, number];
          return (
            <div className="estimate" key={r.family}>
              <strong>{r.family}</strong>
              <span className="rail" aria-hidden="true">
                <span style={{ left: lo * 100 + "%", width: (hi - lo) * 100 + "%" }} />
                <i style={{ left: r.scores[metric] * 100 + "%" }} />
              </span>
              <span className="num">
                {fmt(r.scores[metric], 4)} <span>{range(r.ci95[metric])}</span>
              </span>
            </div>
          );
        })}
        <div className="estimate" aria-hidden="true">
          <div className="ticks">
            {[0, 0.25, 0.5, 0.75, 1].map((n) => (
              <span key={n}>{n}</span>
            ))}
          </div>
        </div>
      </div>
      <div className="figure-note">
        <p className="note">
          {descriptions[metric]}{" "}
          <strong>{metric === "brier" ? "Lower" : "Higher"} is better.</strong> Lines show
          trial-clustered 95% confidence intervals.
        </p>
        <Source ids={["Paired statistics", previous(panel).ref]} label="Coverage" />
      </div>
    </figure>
  );
}

function Scores({
  rows,
  ranking,
  metric,
  baseline,
  panel,
  select,
}: {
  rows: Row[];
  ranking?: Row[];
  metric: Metric;
  baseline: string;
  panel: Panel;
  select: (row: Row) => void;
}) {
  const [expanded, expand] = useState(false);
  const fold = !!ranking && rows.length > 10;
  return (
    <>
      <table className="leader paired">
        <thead>
          <tr>
            {ranking && <th scope="col">Rank</th>}
            <th scope="col">Model</th>
            <th scope="col" className="highlight">
              {metrics[metric]} {metric === "brier" ? "↓" : "↑"}
            </th>
            <th scope="col" className="interval">
              95% CI
            </th>
            <th scope="col" className="extra">
              {metric === "brier" ? "Reduction" : "Difference"}
            </th>
            <th scope="col" className="interval">
              Paired 95% CI
            </th>
            <th scope="col" className="extra">
              FDR q
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r, index) => {
            const test = r.paired[baseline]?.[metric];
            const original = response(r, panel);
            const significant = test && test.q < 0.05;
            return (
              <tr key={r.name} hidden={fold && !expanded && index >= 10}>
                {ranking && (
                  <td className="rank">
                    {1 + ranking.findIndex((s) => s.scores[metric] === r.scores[metric])}
                  </td>
                )}
                <th scope="row">
                  <button className="model" aria-haspopup="dialog" onClick={() => select(r)}>
                    {readable(r.name)} <ArrowUpRight size={14} />
                  </button>
                  <small>
                    {r.family}
                    {original?.errors || original?.failed ? " · response issues" : ""}
                  </small>
                  <small className="mobile-ci">95% CI {range(r.ci95[metric])}</small>
                  <small className="mobile-ci">
                    {test ? (
                      <>
                        Δ {signed(test.delta)} {range(test.ci95)} · q {qLabel(test.q)}
                        {significant ? " *" : ""}
                      </>
                    ) : (
                      "Reference"
                    )}
                  </small>
                </th>
                <td className="highlight">{fmt(r.scores[metric], 4)}</td>
                <td className="interval">{range(r.ci95[metric])}</td>
                <td className="extra">{test ? signed(test.delta) : "Reference"}</td>
                <td className="interval">{test ? range(test.ci95) : "—"}</td>
                <td className="extra">
                  {test ? (
                    <span className={significant ? "highlight" : ""}>
                      {qLabel(test.q)}
                      {significant ? " *" : ""}
                    </span>
                  ) : (
                    "—"
                  )}
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
      {fold && (
        <button className="source fold" aria-expanded={expanded} onClick={() => expand(!expanded)}>
          {expanded ? "Show first 10" : "Show all " + rows.length + " forecasts"}
        </button>
      )}
    </>
  );
}

function Leaderboard() {
  const [panel, setPanel] = useState(panels[0]!);
  const [family, setFamily] = useState("All families");
  const [term, setTerm] = useState("");
  const [metric, setMetric] = useState<Metric>("macro_f1");
  const [baseline, compare] = useState(data.references[0]!);
  const [row, select] = useState<Row | null>(null);
  const sorted = [...panel.scores].sort(
    (a, b) => (metric === "brier" ? 1 : -1) * (a.scores[metric] - b.scores[metric]),
  );
  const match = (r: Row) =>
    (family === "All families" || r.family === family) &&
    (readable(r.name) + " " + r.name).toLowerCase().includes(term.trim().toLowerCase());
  const full = sorted.filter((r) => r.n === panel.n && r.trials === panel.trials);
  const ranked = full.filter(match);
  const partial = sorted.filter((r) => !full.includes(r) && match(r));
  const subset = partial[0];
  const reset = () => {
    setFamily("All families");
    setTerm("");
  };
  return (
    <section id="leaderboard" tabIndex={-1}>
      <div className="row-title controls">
        <h2>Forecast leaderboard</h2>
        <select
          aria-label="Trial split"
          value={panel.name}
          onChange={(e) => {
            setPanel(panels.find((p) => p.name === e.target.value)!);
            reset();
          }}
        >
          {panels.map((p) => (
            <option value={p.name} key={p.split}>
              {p.name} 2026
            </option>
          ))}
        </select>
      </div>
      <Tabs
        items={Object.values(metrics)}
        value={metrics[metric]}
        onChange={(v) => setMetric(keys.find((k) => metrics[k] === v)!)}
        label="Rank by metric"
      />
      <Comparison rows={full} metric={metric} panel={panel} />
      <div className="row-title subheading">
        <h3>{ranked.length ? "Full coverage" : "Model results"}</h3>
        <div className="filters">
          <SearchBox value={term} change={setTerm} label="Search models" />
          <select
            aria-label="Model family"
            value={family}
            onChange={(e) => setFamily(e.target.value)}
          >
            {["All families", ...new Set(panel.scores.map((s) => s.family))].map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
        </div>
      </div>
      <div className="pair-control">
        <label>
          Compare with{" "}
          <select value={baseline} onChange={(e) => compare(e.target.value)}>
            {data.references.map((v) => (
              <option key={v}>{v}</option>
            ))}
          </select>
        </label>
        <p className="note">
          Positive {metric === "brier" ? "reductions" : "differences"} favor the listed model.{" "}
          <strong className="highlight">* q &lt; 0.05</strong> after false discovery rate (FDR)
          adjustment on this earlier panel; the technical report uses Holm adjustment across 36 tests. Select a model for all four scores.
        </p>
      </div>
      {ranked.length > 0 && (
        <Scores
          key={[panel.name, metric, term, family].join("|")}
          rows={ranked}
          ranking={full}
          {...{ metric, baseline, panel, select }}
        />
      )}
      {subset && (
        <>
          <h3 className="subheading">Partial coverage · unranked</h3>
          <p className="note above">
            MEXA-CTP and SPOT require a supported trial phase and a dated protocol. We compared both
            forecasts on the same {subset.n} endpoints from {subset.trials} trials.
          </p>
          <Scores rows={partial} {...{ metric, baseline, panel, select }} />
        </>
      )}
      {!ranked.length && !subset && (
        <p>
          No matching models.{" "}
          <button className="source" onClick={reset}>
            Clear filters
          </button>
        </p>
      )}
      <details className="interpret">
        <summary>How to read the intervals and paired tests</summary>
        <p>
          Ranks use unrounded endpoint scores before filtering. We drew {fmt(data.draws, 0)}{" "}
          bootstrap samples of whole trials. Each sample kept all endpoints from a trial together.
          The intervals cover the middle 95% of those estimates. For AUROC we omitted draws with
          only one outcome class.
        </p>
        <p>
          We used paired, two-sided tests with a trial-clustered DeLong test for AUROC and a
          centered bootstrap for other metrics or zero variance. We adjusted p-values with the
          Benjamini–Hochberg procedure across all {fmt(panel.comparisons, 0)} pairs for this panel,
          metric and option count. The intervals themselves are unadjusted.
        </p>
        <p>
          “Token” uses the answer token’s probability. “Stated” uses the written response. “With
          evidence” adds dated sources to four prompts. LR means logistic regression. We used the
          2025 development panel to select models. Fall and Live share eight trials.
        </p>
        {panel.name === "Live" && (
          <p>
            We excluded the hybrid logistic regression result from paired testing after a replay
            failed to reproduce the archived score. Failed prompt responses received equal
            probabilities.
          </p>
        )}
        <Source ids={["Paired statistics"]} label="Statistical analysis" />
      </details>
      <details className="interpret">
        <summary>Published predictors by trial phase</summary>
        <p>MEXA-CTP and SPOT predicted improvement at the following rates.</p>
        {previous(panel).phases.map((p) => (
          <div key={p.phase} className="line">
            <span className="phase">
              {p.phase} · {p.n} endpoints
            </span>
            <span className="num">{fmt(p.rate * 100, 2)}% positive</span>
          </div>
        ))}
        <Source ids={[previous(panel).ref]} label="Phase breakdown" />
      </details>
      {row && <Summary row={row} close={() => select(null)} panel={panel} baseline={baseline} />}
    </section>
  );
}

export default function Forecasts() {
  return (
    <>
      <Heading tag="Clinical research" title="Clinical trial forecasting">
        Can a model predict whether a treatment will show a statistically significant improvement on
        a prespecified trial endpoint?
      </Heading>
      <div className="contents">
        {[
          ["leaderboard", "Leaderboard"],
          ["calibration", "Calibration"],
          ["disclosure", "Cutoff audit"],
        ].map(([id, label]) => (
          <button
            key={id}
            onClick={() => {
              const el = document.getElementById(id!);
              el?.focus({ preventScroll: true });
              el?.scrollIntoView();
            }}
          >
            {label}
            <ArrowDown size={14} />
          </button>
        ))}
      </div>
      <Leaderboard />
      <Inkling />
      <ClinicalRuns />
      <Calibration />
      <Sensitivity />
      <Disclosure />
    </>
  );
}
