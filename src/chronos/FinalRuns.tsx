import { useState } from "react";
import updates from "./data_v4/runs.json";
import { fmt } from "./model";
import { Source } from "./ui";

type ClinicalRun = {
  model: string;
  ref: string;
  results: { stage: string; panel: string; n: number; f1: number; brier: number }[];
};
type CodeRow = { stage: string; n: number; functional: number; secure: number };
const clinical: ClinicalRun[] = updates.clinical;
const code: CodeRow[] = updates.code;
const stages: Record<string, string> = {
  base: "Base",
  sft: "Supervised",
  grpo: "Reinforcement learning",
  soup: "Weight average",
  grpo1: "Offline preference",
  grpo2: "Online RL round 1",
  grpo2b: "Online RL round 2",
};
const periods: Record<string, string> = {
  dev_s25: "Development",
  test_s26_303: "Summer · revised",
  test_fall26: "Fall",
  live_2026_34: "Live",
};

export function ClinicalRuns() {
  const [period, choose] = useState("test_fall26");
  if (!clinical.length) return null;
  return (
    <section className="section">
      <div className="row-title controls">
        <h2>Clinical evaluation runs</h2>
        <select
          aria-label="Clinical evaluation panel"
          value={period}
          onChange={(e) => choose(e.target.value)}
        >
          {Object.entries(periods).map(([id, title]) => (
            <option key={id} value={id}>
              {title}
            </option>
          ))}
        </select>
      </div>
      <p className="note above">
        Means over three evaluation seeds for binary endpoints. The revised summer panel contains
        303 questions before filtering to binary endpoints. These runs have separate coverage and no
        paired tests.
      </p>
      <table className="bench">
        <thead>
          <tr>
            <th>Model</th>
            <th>Stage</th>
            <th>Endpoints</th>
            <th>Macro-F1 ↑</th>
            <th>Brier ↓</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {clinical.map((run) =>
            run.results
              .filter((r) => r.panel === period)
              .map((r) => (
                <tr key={run.model + r.stage}>
                  <th scope="row">{run.model}</th>
                  <td data-label="Stage">{stages[r.stage]}</td>
                  <td data-label="Endpoints">{r.n}</td>
                  <td data-label="Macro-F1">{fmt(r.f1, 4)}</td>
                  <td data-label="Brier">{fmt(r.brier, 4)}</td>
                  <td>
                    <Source ids={[run.ref]} label="Receipt" />
                  </td>
                </tr>
              )),
          )}
        </tbody>
      </table>
    </section>
  );
}

export function CodeRuns() {
  if (!code.length) return null;
  return (
    <section className="section">
      <div className="row-title controls">
        <h2>Earlier GPT-OSS code-security runs</h2>
        <Source ids={["GPT-OSS V3++"]} label="Run receipt" />
      </div>
      <p className="note above">
        Each checkpoint faced the same held-out tests. Counts include repeated runs of each task.
      </p>
      <table className="bench">
        <thead>
          <tr>
            <th>Checkpoint</th>
            <th>Outputs</th>
            <th>Functional passes</th>
            <th>Secure passes</th>
          </tr>
        </thead>
        <tbody>
          {code.map((r) => (
            <tr key={r.stage}>
              <th scope="row">{stages[r.stage]}</th>
              <td data-label="Outputs">{r.n}</td>
              <td data-label="Functional passes">{r.functional}</td>
              <td data-label="Secure passes">{r.secure}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
