import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  LabelList,
  ResponsiveContainer,
  XAxis,
  YAxis,
} from "recharts";
import { fmt, panels, type Row } from "./model";
import { Heading, Tabs, Source, Dialog, SearchBox } from "./ui";

const metrics = { f1: "Macro-F1", balanced: "BalAcc", auc: "AUROC", brier: "Brier" } as const;
type Score = keyof typeof metrics;
type Panel = (typeof panels)[number];
const keys = Object.keys(metrics) as Score[];
const labels: Record<Score, string> = {
  f1: "Macro-F1 averages the F1 scores for improvement and no improvement. F1 combines precision and recall.",
  balanced: "Balanced accuracy averages the fraction of correct forecasts in each outcome class.",
  auc: "AUROC measures how often a model ranks an endpoint with improvement above one without it. Ties count for half.",
  brier:
    "The Brier score measures the mean squared error of the predicted probability of improvement.",
};

function readable(name: string) {
  return name
    .replace("Stage-1 ft-meta m1_s", "Meta · seed ")
    .replace("Stage-1 ft-nemotron a2_v5_s", "Nemotron · seed ")
    .replace(/_e(\d+)/, " · epoch $1")
    .replace(" (tokLP)", " · token")
    .replace(" (statedP)", " · stated")
    .replace("LogisticRegression", "logistic regression")
    .replace("gpt-", "GPT-")
    .replace("muse-", "Muse-");
}

function interval(row: Row, dp = 3) {
  return row.interval.map((v) => fmt(v, dp)).join("–");
}

function Summary({ row, close, panel }: { row: Row; close: () => void; panel: Panel }) {
  return (
    <Dialog title={readable(row.name)} close={close}>
      <p>
        {panel.name} 2026 · {row.family} · {row.n} of {panel.n} endpoints · {row.trials} of{" "}
        {panel.trials} trials
      </p>
      {keys.map((k) => (
        <div key={k}>
          <div className="line">
            <strong>{metrics[k]}</strong>
            <span className="num">{fmt(row[k], 6)}</span>
          </div>
          <p className="note">{labels[k]}</p>
        </div>
      ))}
      <p>
        Trial-clustered 95% confidence interval for Macro-F1 &nbsp;
        <span className="num">{interval(row, 6)}</span>
      </p>
      {row.family === "Frontier" && (
        <p className="note">
          Reported request errors {row.errors ?? "unavailable"} · Unreadable responses{" "}
          {row.failed ?? "unavailable"}. Coverage counts scored endpoints.
        </p>
      )}
      <code>{row.name}</code>
      <Source ids={[row.ref, panel.ref]} label="Score receipts" />
    </Dialog>
  );
}

function Comparison({ rows, metric, panel }: { rows: Row[]; metric: Score; panel: Panel }) {
  const best = Array.from(new Set(rows.map((r) => r.family)), (family) => ({
    family,
    score: rows.find((row) => row.family === family)![metric],
    fill: family === "Post-trained" ? "var(--accent-ink)" : "var(--slate)",
  }));
  return (
    <figure className="paper forecast-chart">
      <figcaption className="row-title">
        <div>
          <span className="figure-number">Fig. 2</span> Best {metrics[metric]} by model family
        </div>
        <span className="note">
          {panel.n} endpoints · {panel.trials} trials
        </span>
      </figcaption>
      <div
        className="chart"
        role="img"
        aria-label={best.map((b) => b.family + " " + fmt(b.score)).join(", ")}
      >
        <ResponsiveContainer
          width="100%"
          height={best.length * 43 + 38}
          minWidth={1}
          initialDimension={{ width: 640, height: 210 }}
        >
          <BarChart
            data={best}
            layout="vertical"
            margin={{ left: 0, top: 4, right: 50, bottom: 0 }}
          >
            <CartesianGrid horizontal={false} stroke="var(--rule)" />
            <XAxis
              type="number"
              domain={[0, 1]}
              ticks={[0, 0.25, 0.5, 0.75, 1]}
              interval={0}
              tickLine={false}
              axisLine={false}
              tickMargin={8}
              tick={{ fontFamily: "var(--mono)", fontSize: 12, fill: "var(--stone)" }}
            />
            <YAxis
              type="category"
              width={100}
              dataKey="family"
              tickMargin={12}
              tickLine={false}
              axisLine={false}
              tick={{ fontSize: 13, fill: "var(--ink)" }}
            />
            <Bar dataKey="score" isAnimationActive={false} barSize={18}>
              <LabelList
                dataKey="score"
                position="right"
                offset={8}
                formatter={(value) => fmt(Number(value))}
                fontSize={13}
                fontFamily="var(--mono)"
                fill="var(--ink)"
              />
            </Bar>
          </BarChart>
        </ResponsiveContainer>
      </div>
      <div className="figure-note">
        <p className="note">
          {labels[metric]} <strong>{metric === "brier" ? "Lower" : "Higher"} is better.</strong>
        </p>
        <Source ids={[panel.ref]} label="Coverage" />
      </div>
    </figure>
  );
}

function Scores({
  rows,
  ranking,
  metric,
  select,
}: {
  rows: Row[];
  ranking?: Row[];
  metric: Score;
  select: (row: Row) => void;
}) {
  const columns = [metric, ...keys.filter((k) => k !== metric)];
  return (
    <table className="leader">
      <thead>
        <tr>
          {ranking && <th scope="col">Rank</th>}
          <th scope="col">Model</th>
          {columns.map((k) => (
            <th scope="col" key={k} className={k === metric ? "highlight" : "extra"}>
              {metrics[k]}
              {k === metric && (k === "brier" ? " ↓" : " ↑")}
            </th>
          ))}
          <th scope="col" className="interval">
            Macro-F1 · 95% CI
          </th>
        </tr>
      </thead>
      <tbody>
        {rows.map((s) => (
          <tr key={s.name}>
            {ranking && (
              <td className="rank">{1 + ranking.findIndex((row) => row[metric] === s[metric])}</td>
            )}
            <th scope="row">
              <button className="model" aria-haspopup="dialog" onClick={() => select(s)}>
                {readable(s.name)} <ArrowUpRight size={14} />
              </button>
              <small>
                {s.family}
                {s.errors || s.failed ? " · response issues" : ""}
              </small>
              <small className="mobile-ci">
                Macro-F1 · 95% CI &nbsp; <span className="num">{interval(s)}</span>
              </small>
            </th>
            {columns.map((k) => (
              <td key={k} className={k === metric ? "highlight" : "extra"}>
                {fmt(s[k])}
              </td>
            ))}
            <td className="interval">{interval(s)}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function Forecasts() {
  const [panel, setPanel] = useState(panels[0]!);
  const [family, setFamily] = useState("All families");
  const [term, setTerm] = useState("");
  const [metric, setMetric] = useState<Score>("f1");
  const [row, select] = useState<Row | null>(null);
  const groups = ["All families", ...new Set(panel.scores.map((s) => s.family))];
  const sorted = [...panel.scores].sort(
    (a, b) => (metric === "brier" ? 1 : -1) * (a[metric] - b[metric]),
  );
  const match = (s: Row) =>
    (family === groups[0] || s.family === family) &&
    (readable(s.name) + " " + s.name).toLowerCase().includes(term.toLowerCase().trim());
  const full = sorted.filter((s) => s.n === panel.n && s.trials === panel.trials);
  const ranked = full.filter(match);
  const partial = sorted.filter((s) => !full.includes(s) && match(s));
  const subset = partial[0];

  function reset() {
    setFamily("All families");
    setTerm("");
  }

  return (
    <>
      <Heading tag="Prospective benchmark" title="Clinical trial forecasting">
        Can a model predict whether a treatment will show a statistically significant improvement on
        a prespecified trial endpoint? Compare forecasts across three 2026 trial groups.
      </Heading>
      <section>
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
              <option value={p.name} key={p.name}>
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
              {groups.map((g) => (
                <option key={g}>{g}</option>
              ))}
            </select>
          </div>
        </div>
        <p className="note above">
          Ranks use unrounded scores before filtering. The 95% confidence intervals (CIs) account
          for endpoints from the same trial. Only Macro-F1 has reported intervals. Select a model
          for exact scores.
        </p>
        {ranked.length > 0 && (
          <Scores rows={ranked} ranking={full} metric={metric} select={select} />
        )}
        {subset && (
          <>
            <h3 className="subheading">Partial coverage · unranked</h3>
            <p className="note above">
              MEXA-CTP and SPOT require a supported trial phase and a dated protocol from before
              results appeared. They cover {subset.n} of {panel.n} endpoints across {subset.trials}{" "}
              of {panel.trials} trials.
            </p>
            <Scores rows={partial} metric={metric} select={select} />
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
        <div className="methods">
          <h3>Reading the scores</h3>
          <p>
            Training cutoffs vary by model. The trial explorer illustrates the evidence available
            before a cutoff. Individual models may have received different inputs.
          </p>
          <p>
            Summer and Fall include intermediate checkpoints from the first stage of training.
            “Token” uses the scores of answer tokens. “Stated” uses the probability in the model’s
            response.{" "}
            {panel.scores.some((r) => r.name.startsWith("CHRONOS v2 "))
              ? "CHRONOS v2 reports each evaluation seed separately."
              : "Final CHRONOS scores await verification."}
          </p>
          <details>
            <summary>Published predictors by trial phase</summary>
            <p>
              MEXA-CTP and SPOT showed the same pattern of positive forecasts. These percentages
              describe how often the predictors chose improvement.
            </p>
            {panel.phases.map((p) => (
              <div key={p.phase} className="line">
                <span className="phase">
                  {p.phase} · {p.n} endpoints
                </span>
                <span className="num">{fmt(p.rate * 100, 2)}% positive</span>
              </div>
            ))}
            <Source ids={[panel.ref]} label="Phase breakdown" />
          </details>
        </div>
      </section>
      {row && <Summary row={row} close={() => select(null)} panel={panel} />}
    </>
  );
}
