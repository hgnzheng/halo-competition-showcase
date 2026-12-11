import { useState } from 'react'
import { ArrowDown, ArrowUp, ChevronRight, Info, Search } from 'lucide-react'
import { fmt, panels, type Row } from './model'
import { Heading, Segments, Source, Dialog, Pending, Next } from './ui'

const metrics = { f1: 'Macro-F1', balanced: 'Balanced accuracy', auc: 'AUROC', brier: 'Brier' }
type Score = keyof typeof metrics
const labels: Record<Score, string> = {
  f1: 'Mean F1 score across both outcome classes. F1 combines precision and recall.',
  balanced: 'Average recall across both outcome classes.',
  auc: 'How often an endpoint with improvement ranks above one without improvement, with half credit for ties.',
  brier: 'Mean squared error of the predicted probability of improvement. Lower scores are better.',
}
function readable(name: string) {
  return name
    .replace('Stage-1 ft-meta m1_s', 'Meta · seed ')
    .replace('Stage-1 ft-nemotron a2_v5_s', 'Nemotron · seed ')
    .replace(/_e(\d+)/, ' · epoch $1')
    .replace(' (tokLP)', ' · token')
    .replace(' (statedP)', ' · stated')
    .replace('LogisticRegression', 'Logistic regression')
    .replace('gpt-', 'GPT-')
    .replace('muse-', 'Muse-')
}
function Summary({
  row,
  close,
  panel,
}: {
  row: Row
  close: () => void
  panel: (typeof panels)[number]
}) {
  return (
    <Dialog title={readable(row.name)} close={close}>
      <div className="kicker">
        {panel.name} · {row.family}
      </div>
      <p className="my-3">
        {row.n} of {panel.n} endpoints · {row.trials} of {panel.trials} trials
      </p>
      {(Object.keys(metrics) as Score[]).map((k) => (
        <div key={k}>
          <div className="line">
            {metrics[k]}
            <b>{fmt(row[k], 6)}</b>
          </div>
          <p className="note">{labels[k]}</p>
        </div>
      ))}
      <p className="my-4">
        Trial-clustered 95% interval for macro-F1
        <br />
        <code>{row.interval.map((v) => fmt(v, 6)).join(' – ')}</code>
      </p>
      {row.family === 'Frontier' && (
        <p className="muted">
          Reported request errors {row.errors ?? 'unavailable'} · failed response parses{' '}
          {row.failed ?? 'unavailable'}. Coverage counts scored endpoints.
        </p>
      )}
      <p className="muted my-3">
        Source model <code>{row.name}</code>
      </p>
      <Source ids={[row.ref, panel.ref]} />
    </Dialog>
  )
}
export default function Forecasts() {
  const [name, setName] = useState(panels[0]!.name),
    [family, setFamily] = useState('All families'),
    [q, setQ] = useState('')
  const [sort, setSort] = useState<Score>('f1'),
    [asc, setAsc] = useState(false),
    [row, select] = useState<Row | null>(null)
  const panel = panels.find((p) => p.name === name)!
  const groups = ['All families', ...new Set(panels.flatMap((p) => p.scores.map((s) => s.family)))]
  const sorted = [...panel.scores].sort((a, b) => (asc ? 1 : -1) * (a[sort] - b[sort]))
  const match = (s: Row) =>
    (family === groups[0] || s.family === family) &&
    (readable(s.name) + ' ' + s.name).toLowerCase().includes(q.toLowerCase())
  const full = sorted.filter((s) => s.n === panel.n),
    partial = sorted.filter((s) => s.n !== panel.n)
  function table(data: Row[], ranked: boolean) {
    const rows = data.filter(match)
    if (!rows.length) return null
    return (
      <div className="scroll">
        <table className="leader">
          <thead>
            <tr>
              <th>{ranked ? 'Rank' : 'Subset'}</th>
              <th>Model</th>
              <th>Endpoints</th>
              <th>Trials</th>
              {(Object.keys(metrics) as Score[]).map((k) => (
                <th
                  key={k}
                  className={k === sort ? 'selected-column' : ''}
                  aria-sort={k !== sort ? 'none' : asc ? 'ascending' : 'descending'}
                >
                  <button
                    className={k === sort ? 'sorted' : ''}
                    onClick={() => {
                      setSort(k)
                      setAsc(k === sort ? !asc : k === 'brier')
                    }}
                  >
                    {metrics[k]}
                    {k === sort && (asc ? <ArrowUp size={13} /> : <ArrowDown size={13} />)}
                  </button>
                </th>
              ))}
              <th />
            </tr>
          </thead>
          <tbody>
            {rows.map((s) => (
              <tr key={s.name} onClick={() => select(s)}>
                <td>{ranked ? 1 + data.findIndex((x) => x[sort] === s[sort]) : '—'}</td>
                <td>
                  <button onClick={() => select(s)}>{readable(s.name)}</button>
                  <small className={s.family === 'Post-trained' ? 'accent' : ''}>
                    {s.family}
                    {s.errors || s.failed ? ' · response issues' : ''}
                  </small>
                </td>
                <td>
                  {s.n}/{panel.n}
                </td>
                <td>
                  {s.trials}/{panel.trials}
                </td>
                {(Object.keys(metrics) as Score[]).map((k) => (
                  <td key={k} className={k === sort ? 'highlight metric-cell' : 'metric-cell'}>
                    {fmt(s[k])}
                  </td>
                ))}
                <td>
                  <ChevronRight size={16} />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    )
  }
  return (
    <>
      {row && <Summary row={row} close={() => select(null)} panel={panel} />}
      <Heading
        tag="Prospective benchmark · 2026"
        title="Trial forecasting"
        action={<Next href="trials">Try a case</Next>}
      >
        Compare predictions of statistically significant improvement on protocol-defined endpoints.
      </Heading>
      <section className="box panel">
        <div className="flex justify-between gap-4 items-center flex-wrap">
          <div>
            <h2>Forecast leaderboard</h2>
            <p className="muted mt-1">
              {panel.n} binary endpoints · {panel.trials} trials · {panel.name} 2026
            </p>
          </div>
          <Segments
            label="Benchmark panel"
            items={panels.map((p) => p.name)}
            value={name}
            onChange={setName}
          />
        </div>
        <div className="tools">
          <label className="input">
            <Search size={16} />
            <input
              placeholder="Search models"
              type="search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
            />
          </label>
          <select aria-label="Model family" value={family} onChange={(e) => setFamily(e.target.value)}>
            {groups.map((g) => (
              <option key={g}>{g}</option>
            ))}
          </select>
          <select
            className="mobile-sort"
            aria-label="Rank by"
            value={sort}
            onChange={(e) => {
              const k = e.target.value as Score
              setSort(k)
              setAsc(k === 'brier')
            }}
          >
            {(Object.keys(metrics) as Score[]).map((k) => (
              <option key={k} value={k}>
                {metrics[k]}
              </option>
            ))}
          </select>
          <span className="note ml-auto">Select a model for exact scores and coverage.</span>
        </div>
        {table(full, true)}
        {partial.some(match) && (
          <>
            <div className="subset">
              <h3>Partial coverage · unranked</h3>
              <p>These predictors require a dated pre-results protocol and a supported phase.</p>
            </div>
            {table(partial, false)}
          </>
        )}
        {!sorted.some(match) && (
          <div className="py-7">
            No matching scores on this panel.{' '}
            <button
              className="accent"
              onClick={() => {
                setQ('')
                setFamily(groups[0]!)
              }}
            >
              Clear filters
            </button>
          </div>
        )}
        <p className="note mt-4">
          Ranks use unrounded scores and the selected sort order before filtering. Lower Brier scores are
          better. Token probability comes from answer-token scores. Stated probability comes from the
          model’s response.
        </p>
      </section>
      <div className="two mt-5">
        <section className="box panel">
          <h3>Does phase predict the model’s choice?</h3>
          <p className="muted my-3">
            MEXA-CTP and SPOT show the same phase pattern on the {name} panel. Their binary choices
            resemble a phase rule even when their probabilities differ.
          </p>
          {panel.phases.map((p) => (
            <div className="line" key={p.phase}>
              <span className="capitalize">
                {p.phase} · {p.n} endpoints
              </span>
              <b>{fmt(p.rate * 100, 2)}% positive</b>
            </div>
          ))}
          <p className="note my-3">
            Positive means the model chose statistically significant improvement. These rates describe
            model choices.
          </p>
          <Source ids={[panel.ref]} label="Phase breakdown" />
        </section>
        <section className="box panel">
          <h3>CHRONOS · post-training</h3>
          <p className="muted my-3">
            Stage 1 checkpoints appear separately by seed and probability method on Summer and Fall. No
            verified final CHRONOS scores are attached.
          </p>
          <Pending />
          <div className="explain">
            <Info size={17} />
            <p>
              These are comparisons on 2026 data. Training cutoffs vary. The trial evidence viewer
              illustrates the available context and does not establish the inputs to every model.
            </p>
          </div>
        </section>
      </div>
    </>
  )
}
