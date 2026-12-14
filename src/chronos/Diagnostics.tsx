import { useState } from "react";
import { fmt, signed, range } from "./model";
import { Source, Tabs } from "./ui";
import replay from "./data_v4/calibration.json";
import audit from "./data_v4/audit.json";

const percentage = (p: number) => fmt(100 * p, 1) + "%";
const rates = replay.rates;

export function Inkling() {
  const base = audit.inkling;
  return (
    <aside className="inkling line">
      <div>
        <strong>{base.name} · Development benchmark</strong>
        <p className="note">
          Across {base.seeds} answer orders on the 2025 development panel, trial-level AUROC was{" "}
          <span className="num">{fmt(base.auroc_trial, 4)}</span> and endpoint Brier loss was{" "}
          <span className="num">{fmt(base.brier_endpoint, 4)}</span>. The 2026 leaderboard weights
          endpoints equally for both metrics.
        </p>
      </div>
      <Source ids={["Inkling base"]} label="Base receipt" />
    </aside>
  );
}

const arms = [
  ["raw", "Raw"],
  ["offset", "With intercept"],
  ["temperature", "Temperature only"],
] as const;

export function Calibration() {
  const [name, choose] = useState(replay.models[0]!.name);
  const selected = replay.models.find((m) => m.name === name)!;
  const { training } = replay;
  return (
    <section id="calibration" className="section study" tabIndex={-1}>
      <span className="dateline">
        <span>Calibration</span> · Fall 2026
      </span>
      <h2>When the positive rate fell</h2>
      <p className="lead">
        The share of endpoints with a significant improvement fell from{" "}
        <strong>{percentage(rates.dev_s25)}</strong> in development to{" "}
        <strong>{percentage(rates.test_fall26)}</strong> in fall. The fitted intercept added a fixed
        bias toward improvement to every forecast. All three models then predicted too many positive
        outcomes, and Macro-F1 fell.
      </p>
      <figure className="paper">
        <figcaption className="row-title">
          <div>Predicted improvement · {replay.n} endpoints</div>
          <Tabs
            items={replay.models.map((m) => m.name)}
            value={name}
            onChange={choose}
            label="Calibration model"
          />
        </figcaption>
        <div aria-live="polite" aria-atomic="true">
          <div className="rate-plot">
            <div className="rate-row rate-key note">
              <div className="rate-lane">
                <span style={{ left: percentage(rates.test_fall26) }}>
                  Fall {percentage(rates.test_fall26)}
                </span>
                <span style={{ left: percentage(rates.dev_s25) }}>
                  Dev {percentage(rates.dev_s25)}
                </span>
              </div>
            </div>
            {arms.map(([key, label]) => {
              const score = selected.scores[key];
              return (
                <div className="rate-row" key={key}>
                  <strong>{label}</strong>
                  <div className="rate-lane" aria-hidden="true">
                    <span
                      className={key === "offset" ? "shift" : ""}
                      style={{ width: percentage(score.positive / replay.n) }}
                    />
                    <i style={{ left: percentage(rates.test_fall26) }} />
                    <i style={{ left: percentage(rates.dev_s25) }} />
                  </div>
                  <span className="num">
                    {score.positive} <span>({percentage(score.positive / replay.n)})</span>
                  </span>
                </div>
              );
            })}
          </div>
          <p>
            For this earlier checkpoint, the intercept changed {selected.scores.offset.flips} of {name}’s{" "}
            {replay.n} decisions.
            Its Macro-F1 fell from <span className="num">{fmt(selected.scores.raw.f1, 4)}</span> to{" "}
            <span className="num">{fmt(selected.scores.offset.f1, 4)}</span>. Temperature-only
            scaling preserved the original score.
          </p>
          <p className="note below">
            Brier loss, lower is better &nbsp;{" "}
            {arms
              .map(([key, label]) => label + " " + fmt(selected.scores[key].brier, 4))
              .join("  ·  ")}
          </p>
        </div>
        <div className="figure-note">
          <p className="note">
            Each forecast combines four prompts about the same protocol. Both calibrators used only
            the 2025 development panel. With <code>b = {replay.intercept}</code>, temperature
            scaling adjusts confidence without changing which outcome is most likely.
          </p>
          <Source ids={["Calibration replay"]} label="Replay" />
        </div>
      </figure>
      <h3 className="subheading">Macro-F1 before and after calibration</h3>
      <p className="note above">
        The paired gain compares temperature only with the fitted intercept across {replay.trials}{" "}
        fall trials. An asterisk marks an FDR-adjusted q below 0.05.
      </p>
      <table className="bench recovery">
        <thead>
          <tr>
            <th>Model</th>
            <th>Raw</th>
            <th>Intercept</th>
            <th>Temperature only</th>
            <th>Gain</th>
            <th>Paired 95% CI</th>
            <th>FDR q</th>
          </tr>
        </thead>
        <tbody>
          {replay.models.map(({ name, scores, gain }) => (
            <tr key={name}>
              <th scope="row">{name}</th>
              {arms.map(([key, label]) => (
                <td data-label={label} key={key}>
                  {fmt(scores[key].f1, 4)}
                </td>
              ))}
              <td data-label="Gain" className="highlight">
                {signed(gain.delta)}
              </td>
              <td data-label="Paired 95% CI">{range(gain.ci95, 4)}</td>
              <td data-label="FDR q">
                {fmt(gain.q, 6)}
                {gain.q < 0.05 ? " *" : ""}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="split-notes">
        <div>
          <h3>{fmt(replay.forecasts, 0)} decisions unchanged</h3>
          <p>
            Across all panels and four ways of extracting probabilities, temperature-only scaling
            preserved every decision. It reduced Brier loss relative to raw forecasts in{" "}
            {replay.brier_improved} of {replay.cells} comparisons.
          </p>
          <Source ids={["Calibration replay", "Paired statistics"]} label="Paired tests" />
        </div>
        <div>
          <h3>
            {training.before} → {fmt(training.after, 0)} three-option examples
          </h3>
          <p>
            The training compiler merged the second and third outcomes. We restored all three
            choices for {training.groups} comparisons and used all six orders with two response
            formats. Each answer position is correct {training.letters.A} times. The effect on
            accuracy remains unmeasured.
          </p>
          <Source ids={["Training inventory", "Three-option training set"]} label="Training data" />
        </div>
      </div>
    </section>
  );
}

export function Sensitivity() {
  const { full, reduced } = audit.sensitivity[0]!;
  return (
    <section className="section study">
      <div className="row-title">
        <h3>Related trials · Fall 2026</h3>
        <Source ids={["Related trials and cutoff"]} label="Sensitivity analysis" />
      </div>
      <p className="lead">
        We found {audit.related} related training and evaluation trial pairs. Excluding the affected
        fall trial left {reduced.n} of {full.n} endpoints across {reduced.trials} trials. We
        recomputed endpoint AUROC from each model’s answer token on a single prompt.
      </p>
      {audit.sensitivity.map((r) => (
        <div key={r.name} className="line">
          <strong>{r.name}</strong>
          <span className="num">
            {fmt(r.full.auroc, 4)} → {fmt(r.reduced.auroc, 4)}
          </span>
        </div>
      ))}
    </section>
  );
}

const day = (date: string) => new Date(date + "T00:00:00Z").getUTCDate();

export function Disclosure() {
  const { channels, candidates, exposed, dates } = audit;
  const steps = [
    [audit.postings, "Results posted"],
    [candidates, "Superiority trials"],
    [exposed + "/" + candidates, "Earlier disclosures"],
    [audit.eligible, "Eligible trials"],
  ] as const;
  return (
    <section id="disclosure" className="section study" tabIndex={-1}>
      <span className="dateline">
        <span>Prospective audit</span> · December {day(dates[0]!)}–{day(dates[1]!)}, 2026
      </span>
      <h2>When did the results first become public?</h2>
      <p className="lead">
        We screened interventional trials with new results on ClinicalTrials.gov after December{" "}
        {day(audit.date)}. Only {candidates} randomized phase 2 or 3 trials reported an
        interpretable p-value for a test of whether one treatment outperformed another.
      </p>
      <div className="paper audit">
        <dl className="stats">
          {steps.map(([value, label]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
        <div className="audit-body">
          <div>
            <h3>Evidence by the cutoff</h3>
            <p>
              Linkup Rewind found earlier results for {channels.rewind_readout}/{candidates} trials.
              PubMed covered {channels.pubmed_readout} and the registry showed{" "}
              {channels.registry_early} earlier postings. These groups overlap.
            </p>
            <p>
              The remaining trial, <code>{audit.unresolved}</code>, lacked a verifiable direction of
              effect. No trial qualified for a prospective score.
            </p>
          </div>
          <div>
            <h3>Primary model for ft-gemma</h3>
            <p>
              We selected <code>{audit.primary}</code>. Its model card dates the pretraining data to{" "}
              {audit.pretraining}. Earlier reports could still have appeared in training.
            </p>
            <p className="note">The Live leaderboard uses a separate, earlier panel.</p>
          </div>
        </div>
        <div className="figure-note">
          <p className="note">
            {audit.capped} of {audit.searches} Rewind queries reached the result limit. Other
            disclosures may have gone undetected.
          </p>
          <Source
            ids={["December disclosure review", "Related trials and cutoff", "Gemma parent model"]}
            label="Audit receipts"
          />
        </div>
      </div>
    </section>
  );
}
