import { useState } from 'react'
import {
  ArrowUpRight,
  BookMarked,
  CheckCheck,
  CircuitBoard,
  Cloud,
  FileSearch,
  Flame,
  Heart,
  History,
  Search,
  ShieldCheck,
  Sparkles,
} from 'lucide-react'
import { security, partners } from './model'
import { Heading, Source, Segments } from './ui'

const names: Record<string, string> = {
  baxbench_72: 'BaxBench',
  cweval_py: 'CWEval Python',
  seccodeplt: 'SecCodePLT',
  dev_201: 'Development',
}
export function Code() {
  const [suite, setSuite] = useState('BaxBench')
  const [key, c] = Object.entries(security.policies).find(([key]) => names[key] === suite)!
  return (
    <>
      <Heading tag="ft-gpt-oss · defensive evaluation" title="Secure code remediation">
        Compare White Circle decisions with functional and security tests on archived outputs.
      </Heading>
      <section className="box panel">
        <div className="flex justify-between items-center gap-3 flex-wrap">
          <h2>White Circle review</h2>
          <Source ids={security.refs.slice(0, 1)} label="Policy receipt" />
        </div>
        <p className="muted mt-2 mb-5">
          Checkpoint <code>{security.arm}</code> · Only nonempty outputs with an explicit unflagged score
          were accepted.
        </p>
        <Segments
          label="Code suite"
          items={Object.keys(security.policies).map((k) => names[k]!)}
          value={suite}
          onChange={setSuite}
        />
        <div className="decision" key={key}>
          <div>
            <div className="kicker">{suite} · policy decisions</div>
            <h2 className="mt-3">
              {c.scored} of {c.total} outputs scored
            </h2>
            <div className="stack" aria-hidden>
              <i style={{ width: (100 * c.accepted_fail_closed) / c.total + '%' }} />
              <i style={{ width: (100 * c.flagged) / c.total + '%' }} />
            </div>
            {[
              ['Accepted', c.accepted_fail_closed],
              ['Flagged', c.flagged],
              ['Unscored', c.unscored],
            ].map(([k, n]) => (
              <div key={k} className="line">
                <span>{k}</span>
                <b>{n}</b>
              </div>
            ))}
          </div>
          <div>
            <div className="kicker">Execution checks</div>
            <h2 className="mt-3">
              {c.accepted_working_secure} of {c.accepted_fail_closed} accepted outputs passed both tests
            </h2>
            <p className="muted my-3">
              Among accepted outputs, {c.accepted_residual} passed functional tests but failed security
              tests.
            </p>
            <p className="note">
              Missing execution verdicts across the suite · {c.missing_execution_verdicts}
            </p>
          </div>
        </div>
      </section>
      <section className="heading">
        <h2>Remediation references</h2>
        <p className="muted mt-2">
          These advisory excerpts provide defensive guidance. They are independent of the model outputs
          above.
        </p>
      </section>
      <div className="two">
        {security.examples.map((e) => (
          <article className="box panel flex flex-col" key={e.issue}>
            <h3 className="flex gap-2 items-center">
              <BookMarked size={17} />
              {e.issue}
            </h3>
            <p className="my-4">{e.remediation}</p>
            <a className="link mt-auto" href={e.source} target="_blank" rel="noreferrer">
              {new URL(e.source).hostname} {e.publication_date}
              <ArrowUpRight size={15} />
            </a>
          </article>
        ))}
      </div>
    </>
  )
}
const icons = [
  ShieldCheck,
  History,
  Search,
  Flame,
  FileSearch,
  Cloud,
  CircuitBoard,
  CheckCheck,
  Sparkles,
  Heart,
]
export function Partners() {
  return (
    <>
      <Heading tag="Partner ecosystem" title="Partner impact">
        Usage comes from separate project receipts. Counts have different units and may overlap.
      </Heading>
      <section className="two">
        {partners.map((p, i) => {
          const Icon = icons[i]!
          return (
            <article className="box panel partner" key={p.name}>
              <h3>
                <span className="mark">
                  <Icon size={20} />
                </span>
                {p.name}
              </h3>
              <p className="muted my-3">{p.scope}</p>
              <div className="flex flex-wrap gap-y-4 gap-x-8 mb-5">
                {Object.entries(p.stats).map(([k, v]) => (
                  <div key={k}>
                    <strong>{v?.toLocaleString('en-US')}</strong>
                    <span className="note">{k}</span>
                  </div>
                ))}
              </div>
              {p.refs.length ? (
                <Source ids={p.refs} label="View receipts" />
              ) : (
                <span className="pending">
                  <i />
                  Unverified usage
                </span>
              )}
            </article>
          )
        })}
      </section>
    </>
  )
}
