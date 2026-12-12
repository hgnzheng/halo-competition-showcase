import { useState } from "react";
import { fmt } from "./model";
import clinical from "./data/multihop_clinical_replays.json";
import "./investigation.css";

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
    hop.evidence_ledger.slice("<evidence_ledger>".length, -"</evidence_ledger>".length),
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
            {hop.result.n} exact matches. Estimated probability of A after pooling with related
            trials was {hop.result.shrunk_rate}.
          </p>
        )}
        <details>
          <summary>Evidence so far · {ledger.sources.length} distinct pages</summary>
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
            Public by {trial.outcome.postedBy} · Squared error {fmt(trial.outcome.brier, 4)}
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
                {Object.entries(trial.audit.badges).find(([id]) => name.startsWith(id))?.[1]}
              </li>
            ))}
          </ul>
          <p className="note">
            {trial.audit.scope}. The review covers the original transcript. These examples were
            selected after the outcomes were known.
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
