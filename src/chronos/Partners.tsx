import { CodeRuns } from "./FinalRuns";
import { useState } from "react";
import { ArrowUpRight } from "lucide-react";
import { security, partners, sources } from "./model";
import { Heading, Source, Tabs } from "./ui";

const names = {
  baxbench_72: "BaxBench",
  cweval_py: "CWEval Python",
  seccodeplt: "SecCodePLT",
  dev_201: "Development",
};
type Suite = keyof typeof names;

export function Code() {
  const [suite, setSuite] = useState<Suite>("baxbench_72");
  const c = security.policies[suite];
  const decisions = [
    ["Accepted", c.accepted_fail_closed],
    ["Flagged", c.flagged],
    ["Unscored", c.unscored],
  ] as const;
  return (
    <>
      <Heading tag="Defensive evaluation" title="Secure code evaluation">
        White Circle reviewed archived code from a fine-tuned GPT-OSS model. We compared its
        decisions with the results of functional and security tests.
      </Heading>
      <div className="row-title controls">
        <h2>Review by test suite</h2>
        <Source ids={security.refs} label="Audit receipts" />
      </div>
      <Tabs
        label="Code suite"
        items={Object.values(names)}
        value={names[suite]}
        onChange={(name) =>
          setSuite((Object.keys(names) as Suite[]).find((k) => names[k] === name)!)
        }
      />
      <figure className="paper policy">
        <figcaption>
          <span className="figure-number">Fig. 3</span> {names[suite]} · {c.scored} of {c.total}{" "}
          outputs scored
        </figcaption>
        <div className="distribution" aria-hidden>
          {decisions.map(([key, n]) => (
            <span key={key} style={{ width: (n / c.total) * 100 + "%" }} />
          ))}
        </div>
        <div className="review">
          <div>
            {decisions.map(([key, n]) => (
              <div className="line" key={key}>
                <span>{key}</span>
                <span className="num">{n}</span>
              </div>
            ))}
          </div>
          <div>
            <h3>
              {c.accepted_working_secure} of {c.accepted_fail_closed} accepted outputs passed both
              tests
            </h3>
            <p>
              Of the accepted outputs, {c.accepted_residual} passed the functional tests but failed
              the security tests.
            </p>
            <p className="note">
              Missing execution verdicts across this suite &nbsp; {c.missing_execution_verdicts}
            </p>
          </div>
        </div>
        <p className="note">
          The policy accepted only nonempty outputs that received an explicit unflagged score. Model
          checkpoint &nbsp;<code>{security.arm}</code>
        </p>
      </figure>
      {security.refs
        .filter((id) => sources[id]?.label.startsWith("GPT-OSS passed"))
        .map((id) => (
          <p className="note below" key={id}>
            {sources[id]!.label} <Source ids={[id]} label="Comparison receipt" />
          </p>
        ))}
      <CodeRuns />
      <h2 className="subheading">Remediation references</h2>
      <p className="note above">
        These archived advisories provide independent examples of defensive guidance.
      </p>
      <table className="references">
        <thead>
          <tr>
            <th>Issue</th>
            <th>Guidance</th>
            <th>Source</th>
          </tr>
        </thead>
        <tbody>
          {security.examples.map((e) => (
            <tr key={e.issue}>
              <th scope="row">
                <code>{e.issue}</code>
              </th>
              <td>{e.remediation}</td>
              <td>
                <a href={e.source} target="_blank" rel="noreferrer">
                  {new URL(e.source).hostname} <ArrowUpRight size={14} />
                </a>
                {e.publication_date && <time>{e.publication_date}</time>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </>
  );
}

export function Partners() {
  return (
    <>
      <Heading tag="Partner ecosystem" title="Partners and provenance">
        We traced partner usage to archived receipts for training and evaluation. Counts may overlap
        across partners and use different units.
      </Heading>
      <div className="row-title controls">
        <h2>Partner usage</h2>
        <Source label={"All " + Object.keys(sources).length + " sources"} />
      </div>
      <table className="partners">
        <thead>
          <tr>
            <th scope="col">Partner</th>
            <th scope="col">Scope</th>
            <th scope="col">Reported usage</th>
            <th scope="col">Audit</th>
          </tr>
        </thead>
        <tbody>
          {partners.map((p) => (
            <tr key={p.name}>
              <th scope="row">{p.name}</th>
              <td>{p.scope}</td>
              <td>
                {p.refs.length ? (
                  <dl>
                    {Object.entries(p.stats).map(([k, v]) => (
                      <div key={k}>
                        <dt>{k}</dt>
                        <dd>{v?.toLocaleString("en-US")}</dd>
                      </div>
                    ))}
                  </dl>
                ) : (
                  <em className="pending">Unverified usage</em>
                )}
              </td>
              <td>
                {p.refs.length ? (
                  <Source
                    ids={p.refs}
                    label={p.refs.length === 1 ? "Receipt" : "Receipts"}
                    description={p.name + " receipts"}
                  />
                ) : (
                  "—"
                )}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="note below">
        Each receipt lists the source file and its SHA-256 fingerprint. The source register also
        covers the benchmark comparisons and trial evidence.
      </p>
    </>
  );
}
