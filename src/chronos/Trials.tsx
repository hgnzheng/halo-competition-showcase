import { ClinicalReplay } from "./ClinicalReplay";
import { useRef, useState } from "react";
import { ArrowUpRight, Check, ChevronLeft, ChevronRight, Eye, EyeOff } from "lucide-react";
import { trials, rules, outcomesHash, type Trial } from "./model";
import { Heading, Source } from "./ui";

const checks = [
  "The cutoff falls one day before the earlier of first posting and trial start. All excerpt dates meet this cutoff.",
  "The excerpts match the archived source text word for word. The Tavily excerpt also matches the saved search response.",
  "The target endpoint matches the certified protocol question.",
  "Both options reproduce the trial comparison exactly.",
  "How closely do the earlier studies resemble this trial’s population and treatment?",
  "Do the reported statistics address the specified comparison?",
  "How uncertain is a forecast based on these excerpts?",
  "Do the earlier studies disagree in a way that affects this endpoint?",
];

type Outcome = { choice: number; observedBy: string; endpointId: string };

async function verifiedOutcome(id: string): Promise<Outcome> {
  const response = await fetch(new URL("./outcomes.json", document.baseURI), {
    cache: "no-store",
    mode: "same-origin",
  });
  if (!response.ok) throw Error();
  const bytes = await response.arrayBuffer();
  const hash = await crypto.subtle.digest("SHA-256", bytes);
  if (
    Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, "0")).join("") !==
    outcomesHash
  )
    throw Error();
  const outcome: Outcome = JSON.parse(new TextDecoder().decode(bytes))[id];
  if (!outcome.endpointId.split("_").includes(id) || ![0, 1].includes(outcome.choice))
    throw Error();
  return outcome;
}

function Forecast({ trial }: { trial: Trial }) {
  const [answer, setAnswer] = useState<Outcome | null>(null);
  const [pick, setPick] = useState<number>();
  const [loading, busy] = useState(false);
  const [error, setError] = useState(false);

  async function reveal() {
    if (answer) {
      setAnswer(null);
      return;
    }
    busy(true);
    setError(false);
    try {
      setAnswer(await verifiedOutcome(trial.id));
    } catch {
      setError(true);
    } finally {
      busy(false);
    }
  }
  return (
    <section className="forecast">
      <h3>Forecast the outcome</h3>
      <p className="note">
        Choose the more likely outcome for this endpoint or reveal the result directly.
      </p>
      {trial.options.map((option, i) => (
        <button
          key={option}
          aria-pressed={pick === i}
          disabled={!!answer || loading}
          onClick={() => setPick(i)}
          className={"choice" + (answer?.choice === i ? " correct" : "")}
        >
          <span>{i ? "B" : "A"}</span>
          {option}
        </button>
      ))}
      {answer && (
        <div className="result" role="status">
          <strong>
            Observed outcome {answer.choice ? "B" : "A"}
            {pick !== undefined &&
              (pick === answer.choice ? " · Forecast matched" : " · Forecast differed")}
          </strong>
          <p>
            {trial.panel === "Summer" ? "Earliest outcome evidence" : "First results posting"} ·{" "}
            <time>{answer.observedBy}</time>
          </p>
          <p className="note">SHA-256 verified</p>
        </div>
      )}
      {error && (
        <p role="alert">
          Could not verify the outcome file. Use the matching release on HTTPS or localhost and try
          again.
        </p>
      )}
      <button className="reveal" onClick={reveal} disabled={loading}>
        {answer ? <EyeOff size={17} /> : <Eye size={17} />}
        {answer ? "Hide observed outcome" : loading ? "Verifying…" : "Reveal observed outcome"}
      </button>
    </section>
  );
}

function TrialView({ item: t }: { item: Trial }) {
  return (
    <article className="paper trial">
      <div className="row-title">
        <span className="num">{t.id}</span>
        <span className="note">{t.panel} 2026</span>
      </div>
      <h2>{t.title}</h2>
      <h3>Pre-registration protocol</h3>
      <p>{t.condition}</p>
      <p>
        <strong>Target endpoint</strong> &nbsp;{t.endpoint}
      </p>
      <dl className="dates">
        <div>
          <dt>Evidence cutoff (as of)</dt>
          <dd>{t.as_of}</dd>
        </div>
        <div>
          <dt>First posted</dt>
          <dd>{t.posted}</dd>
        </div>
        <div>
          <dt>Trial start</dt>
          <dd>{t.start}</dd>
        </div>
      </dl>
      <section>
        <h3>Evidence before the cutoff</h3>
        <p className="note">
          Dates show when the text was available in an archive or the latest possible publication
          date. Linked pages may have changed.
        </p>
        {t.evidence.map((e) => (
          <figure key={e.ref} className="excerpt">
            <figcaption>
              <strong>{e.partner}</strong> <time>{e.date}</time>
            </figcaption>
            <blockquote>{e.quote}</blockquote>
            <a href={e.url} rel="noopener noreferrer" target="_blank">
              {new URL(e.url).hostname} <ArrowUpRight size={14} />
            </a>
          </figure>
        ))}
        <Source ids={t.refs} label="Trial receipts" />
      </section>
      <Forecast trial={t} />
      <section>
        <h3>Integrity checks</h3>
        <p className="note">
          The first four checks verify the archived inputs. The remaining four guide a human
          reviewer assessing a forecast.
        </p>
        {rules.map((rule, i) => (
          <details key={rule}>
            <summary>
              <code>{rule.split(" ")[0]}</code> {rule.substring(rule.indexOf(" ") + 1)}{" "}
              {i < 4 && <Check size={15} aria-label="Verified" />}
            </summary>
            <p>{checks[i]}</p>
          </details>
        ))}
      </section>
    </article>
  );
}

export default function Trials() {
  const [idx, setIdx] = useState(0);
  const explorer = useRef<HTMLDivElement>(null);
  const trial = trials[idx]!;
  function choose(i: number) {
    setIdx(i);
    explorer.current?.scrollIntoView({ block: "start" });
  }
  return (
    <>
      <Heading tag="Clinical trials" title="Held-out clinical trial explorer">
        Read the evidence available before each trial’s start date or first registry posting,
        whichever came first. Make a forecast, then reveal the outcome reported in 2026.
      </Heading>
      <div className="explorer" ref={explorer}>
        <aside aria-label="Trial index">
          <div className="row-title">
            <strong>
              Trial {idx + 1} of {trials.length}
            </strong>
            <div className="pager">
              <button
                className="icon-button"
                aria-label="Previous trial"
                disabled={!idx}
                onClick={() => choose(idx - 1)}
              >
                <ChevronLeft size={18} />
              </button>
              <button
                className="icon-button"
                aria-label="Next trial"
                disabled={idx === trials.length - 1}
                onClick={() => choose(idx + 1)}
              >
                <ChevronRight size={18} />
              </button>
            </div>
          </div>
          <select
            aria-label="Choose trial"
            value={idx}
            onChange={(e) => choose(Number(e.target.value))}
          >
            {trials.map((t, i) => (
              <option key={t.id} value={i}>
                {t.id} · {t.condition}
              </option>
            ))}
          </select>
          <ol>
            {trials.map((t, i) => (
              <li key={t.id}>
                <button aria-current={i === idx ? "true" : undefined} onClick={() => choose(i)}>
                  <code>{t.id}</code>
                  {t.condition}
                </button>
              </li>
            ))}
          </ol>
        </aside>
        <TrialView key={trial.id} item={trial} />
      </div>
      <ClinicalReplay />
    </>
  );
}
