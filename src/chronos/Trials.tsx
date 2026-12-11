import { useState } from 'react'
import {
  ArrowUpRight,
  CalendarClock,
  Check,
  ChevronLeft,
  ChevronRight,
  Eye,
  EyeOff,
  ShieldCheck,
  BookOpen,
} from 'lucide-react'
import { trials, rules, outcomesHash, type Trial } from './model'
import { Heading, Source } from './ui'

const checks = [
  'The cutoff precedes the earlier of first posting and trial start by one day. A dateline or dated URL confirms the Rewind date. All displayed source dates meet the cutoff.',
  'All excerpts match the saved dossiers verbatim. The Tavily excerpt also matches the saved search response.',
  'The target endpoint comes from the certified protocol question.',
  'Both comparison options match the certified question exactly.',
  'Would evidence from these earlier study populations transfer to this trial?',
  'Do the reported statistics address the specified comparison?',
  'How uncertain is a forecast based on these excerpts?',
  'Do the earlier studies disagree in a way that affects this endpoint?',
]
type Key = { choice: number; observedBy: string; endpointId: string }
function TrialView({ item: t }: { item: Trial }) {
  const [answer, setAnswer] = useState<Key | null>(null),
    [pick, setPick] = useState<number>(),
    [loading, busy] = useState(false),
    [error, setError] = useState(false)
  const [badge, setBadge] = useState(0)
  async function reveal() {
    if (answer) {
      setAnswer(null)
      return
    }
    busy(true)
    setError(false)
    try {
      const res = await fetch(new URL('./outcomes.json', document.baseURI), { cache: 'no-store' })
      if (!res.ok) throw Error()
      const buf = await res.arrayBuffer()
      const hash = await crypto.subtle.digest('SHA-256', buf)
      if (
        Array.from(new Uint8Array(hash), (v) => v.toString(16).padStart(2, '0')).join('') !==
        outcomesHash
      )
        throw Error()
      const key = JSON.parse(new TextDecoder().decode(buf))[t.id] as Key
      if (!key.endpointId.includes(t.id) || ![0, 1].includes(key.choice)) throw Error()
      setAnswer(key)
    } catch {
      setError(true)
    } finally {
      busy(false)
    }
  }
  return (
    <>
      <section className="box panel mt-5">
        <div className="flex flex-wrap items-center gap-3">
          <div className="kicker">
            {t.id} · {t.panel} 2026
          </div>
          <span className="locked">
            <CalendarClock size={14} />
            As of {t.as_of}
          </span>
        </div>
        <h2 className="my-3 max-w-4xl">{t.title}</h2>
        <p className="muted">Target endpoint · {t.endpoint}</p>
        <div className="dates">
          First posted {t.posted} <span>·</span> Trial start {t.start} <span>·</span> Evidence cutoff{' '}
          {t.as_of}
        </div>
      </section>
      <div className="twotrial mt-5">
        <section className="box panel">
          <h3 className="flex items-center gap-2">
            <BookOpen size={18} />
            Earlier evidence
          </h3>
          <p className="note my-2">
            These verbatim excerpts may describe different patients or treatments. Dates indicate archive
            availability or a publication bound. Current links can contain later revisions.
          </p>
          {t.evidence.map((e) => (
            <article className="passage" key={e.partner}>
              <div className="flex items-center justify-between gap-2">
                <b>{e.partner}</b>
                <code>{e.date}</code>
              </div>
              <blockquote>{e.quote}</blockquote>
              <a href={e.url} target="_blank" rel="noopener noreferrer">
                {new URL(e.url).hostname}
                <ArrowUpRight size={14} />
              </a>
            </article>
          ))}
          <Source ids={t.refs} label="Case receipts" />
        </section>
        <div className="flex flex-col gap-5">
          <section className="box panel">
            <h3>Make your forecast</h3>
            <p className="note mt-2 mb-4">
              Choose the more likely outcome or reveal the answer directly.
            </p>
            {t.options.map((o, i) => (
              <button
                key={o}
                aria-pressed={pick === i}
                disabled={!!answer}
                onClick={() => setPick(i)}
                className={'choice ' + (answer?.choice === i ? 'correct' : '')}
              >
                <b>{i ? 'B' : 'A'}</b>
                {o}
              </button>
            ))}
            {answer && (
              <div className="result" role="status">
                <b>
                  Ground truth · {answer.choice ? 'B' : 'A'}
                  {pick !== undefined && (pick === answer.choice ? ' · Match' : ' · Different choice')}
                </b>
                <p>
                  {t.panel === 'Summer' ? 'Earliest outcome evidence' : 'First results posting'} ·{' '}
                  {answer.observedBy}
                </p>
              </div>
            )}
            {error && (
              <p role="alert" className="my-2">
                Could not verify the outcome key. Use the matching build on HTTPS or localhost.
              </p>
            )}
            <button className="cta wide mt-3" onClick={reveal} disabled={loading}>
              {answer ? <EyeOff size={16} /> : <Eye size={16} />}
              {answer ? 'Hide ground truth' : loading ? 'Checking…' : 'Reveal ground truth'}
            </button>
          </section>
          <section className="box panel">
            <h3 className="flex items-center gap-2">
              <ShieldCheck size={19} />
              Integrity checks
            </h3>
            <p className="note mt-2">
              Checks with a tick cover exported inputs. The remaining policies require review of a
              forecast. No per-case service score is claimed.
            </p>
            <div className="badges">
              {rules.map((r, i) => (
                <button key={r} aria-label={r} aria-pressed={badge === i} onClick={() => setBadge(i)}>
                  {i < 4 && <Check size={12} />}
                  {r.split(' ')[0]}
                </button>
              ))}
            </div>
            <b className="text-sm">{rules[badge]}</b>
            <p className="note mt-1">{checks[badge]}</p>
          </section>
        </div>
      </div>
    </>
  )
}
export default function Trials() {
  const [idx, choose] = useState(0)
  return (
    <>
      <Heading tag="Clinical trials · 2026" title="Trial explorer">
        Review earlier evidence and predict one endpoint before revealing its recorded outcome.
      </Heading>
      <section className="casechooser">
        <span className="kicker">
          Case {idx + 1} / {trials.length}
        </span>
        <select aria-label="Choose trial" value={idx} onChange={(e) => choose(Number(e.target.value))}>
          {trials.map((t, i) => (
            <option key={t.id} value={i}>
              {t.condition} · {t.id}
            </option>
          ))}
        </select>
        <button
          className="iconBtn"
          aria-label="Previous trial"
          disabled={!idx}
          onClick={() => choose(idx - 1)}
        >
          <ChevronLeft size={18} />
        </button>
        <button
          className="iconBtn"
          aria-label="Next trial"
          disabled={idx === trials.length - 1}
          onClick={() => choose(idx + 1)}
        >
          <ChevronRight size={18} />
        </button>
      </section>
      <TrialView key={idx} item={trials[idx]!} />
    </>
  )
}
