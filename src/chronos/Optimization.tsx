import { useEffect, useState, type CSSProperties } from 'react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import {
  Activity,
  ArrowUpRight,
  Boxes,
  ChevronRight,
  Cpu,
  Database,
  Feather,
  FlaskConical,
  Infinity,
  Layers3,
  Orbit,
  Sparkles,
  Triangle,
  Workflow,
} from 'lucide-react'
import { Link } from '@tanstack/react-router'
import { tracks, fmt, idLabel, pathOf, type Track, type Point } from './model'
import { Dialog, Locked, Pending, Source, Segments } from './ui'
import { Wave } from './Wave'

const icons = [Triangle, Feather, Sparkles, Layers3, Infinity, Orbit]
const colors = ['#7255d7', '#0879cc', '#2b8aa5', '#679423', '#395ccc', '#475461']
const metrics = ['Speedup', 'VRAM', 'Throughput'] as const
type Measure = (typeof metrics)[number]
const measure = {
  Speedup: {
    key: 'gain',
    point: 'speedup',
    suffix: '×',
    dp: 3,
    label: 'Geometric mean across comparable workloads',
  },
  VRAM: {
    key: 'vram',
    point: 'after',
    suffix: ' GiB',
    dp: 2,
    label: 'Maximum allocated GPU memory on optimized runs',
  },
  Throughput: {
    key: 'rate',
    point: 'head',
    suffix: ' tok/s',
    dp: 0,
    label: 'Highest optimized token rate per GPU',
  },
} as const
function Mark({ track }: { track: Track }) {
  const i = tracks.indexOf(track),
    Icon = icons[i]!
  return (
    <span className="mark" style={{ '--color': colors[i] } as CSSProperties}>
      <Icon size={21} strokeWidth={2.35} />
    </span>
  )
}
function Banner() {
  const locks = tracks.flatMap((t) => (t.lock ? [t.lock] : []))
  return (
    <section className="hero">
      <Wave />
      <div className="relative">
        <div className="kicker">
          <span className="pulse" />
          Berkeley <span className="slash">/</span> Post-training showcase
        </div>
        <h1>Training performance</h1>
        <p>Explore GPU speedups across optimization tracks.</p>
        <div className="stats">
          <div>
            <b>
              {fmt(Math.max(...locks.map((l) => l.gain)))}
              <em>×</em>
            </b>
            <span>Best geometric mean</span>
          </div>
          <div>
            <b>
              {fmt(Math.max(...locks.map((l) => l.peak)))}
              <em>×</em>
            </b>
            <span>Peak speedup</span>
          </div>
          <div>
            <b>
              {locks.length}
              <small> / {tracks.length}</small>
            </b>
            <span>Locked tracks</span>
          </div>
        </div>
      </div>
    </section>
  )
}
function Points({ points }: { points: Point[] }) {
  return (
    <div className="scroll">
      <table className="compact">
        <thead>
          <tr>
            <th>Tokens × batch</th>
            <th>Base tok/s</th>
            <th>New tok/s</th>
            <th>Base GiB</th>
            <th>New GiB</th>
            <th>Speedup</th>
          </tr>
        </thead>
        <tbody>
          {points.map((p) => (
            <tr key={p.key}>
              <td>{idLabel(p.key)}</td>
              <td>{fmt(p.base, 1)}</td>
              <td>{fmt(p.head, 1)}</td>
              <td>{fmt(p.before, 2)}</td>
              <td>{fmt(p.after, 2)}</td>
              <td>{p.speedup ? fmt(p.speedup) + '×' : '—'}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
function Workloads({ t, close }: { t: Track; close: () => void }) {
  const { lock: l, profile: p } = t
  return (
    <Dialog title={t.name} close={close}>
      <div className="flex flex-wrap items-center gap-2 mb-4">
        <code>{t.row}</code>
        {l && <Locked />}
        {t.status !== 'Locked' && (
          <span className="flex items-center gap-2 text-sm">
            {l && 'Next wave'}
            <Pending />
          </span>
        )}
      </div>
      {l && (
        <>
          <p className="mb-2">
            <b>{l.gain.toPrecision(8)}×</b> geometric mean · <b>{l.peak.toPrecision(8)}×</b> peak
          </p>
          <p>
            {l.devices} × {l.gpu} · {l.repeats} repeats · revision <code>{l.commit.slice(0, 8)}</code>
          </p>
          <Points points={l.points} />
          <p className="note">
            Rates are tokens per second per GPU. Memory is peak allocated VRAM. Dashes indicate
            unavailable measurements. Only paired runs enter the geometric mean.
          </p>
          <Source ids={[l.ref]} label="Comparison receipt" />
        </>
      )}
      {t.screen && (
        <>
          <h3>Preliminary screen</h3>
          {Object.entries(t.screen).map(([k, v]) => (
            <div className="line" key={k}>
              {idLabel(k)}
              <b>{fmt(v)}×</b>
            </div>
          ))}
          <Source ids={[t.screenRef!]} label="Screen receipt" />
        </>
      )}
      {t.diagnostic && (
        <>
          <p>Partial run · median token rate and maximum memory across saved repeats.</p>
          <Points points={[t.diagnostic]} />
          <Source ids={t.diagnosticRefs} />
        </>
      )}
      <h3 className="mt-6">Kernel breakdown</h3>
      {p ? (
        <>
          <p className="muted">{p.scope}. </p>
          {Object.entries(p.rows).map(([name, val]) => (
            <div className="line" key={name}>
              {name}
              <b>
                {fmt(val)} {p.unit}
              </b>
            </div>
          ))}
          <Source ids={[p.ref]} label="Profile receipt" />
        </>
      ) : (
        <p className="muted">No verified kernel profile is attached to this track.</p>
      )}
    </Dialog>
  )
}
function Details({ t, m, open }: { t: Track; m: Measure; open: () => void }) {
  const l = t.lock,
    metric = measure[m]
  const points = l?.points
    .filter((p) => p[metric.point] !== null)
    .map((p) => ({ shape: p.key, value: p[metric.point] }))
  const pointLabel = {
    Speedup: 'Speedup by workload',
    VRAM: 'Allocated VRAM by workload',
    Throughput: 'Token rate by workload',
  }[m]
  return (
    <aside className="box details">
      <div className="flex items-center justify-between">
        <div className="kicker">Track details</div>
        {l ? <Locked /> : <Pending />}
      </div>
      <h2 className="flex items-center gap-3 mt-4">
        <Mark track={t} />
        {t.name}
      </h2>
      <code className="rowid">{t.row}</code>
      {l ? (
        <>
          <div className="pair">
            <div>
              <span>Peak speedup</span>
              <b>{fmt(l.peak)}×</b>
            </div>
            <div>
              <span>Peak VRAM</span>
              <b>
                {fmt(l.vram, 2)} <small>GiB</small>
              </b>
            </div>
          </div>
          <h4 className="flex items-center gap-2">
            <Activity size={15} />
            {pointLabel}
          </h4>
          <div className="plot" aria-label={pointLabel}>
            <ResponsiveContainer
              width="100%"
              height="100%"
              minWidth={1}
              minHeight={1}
              initialDimension={{ width: 320, height: 146 }}
            >
              <AreaChart data={points ?? []} margin={{ top: 10, left: 0, right: 14, bottom: 0 }}>
                <defs>
                  <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0" stopColor="#16b99c" stopOpacity=".29" />
                    <stop offset="1" stopColor="#16b99c" stopOpacity=".01" />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 4" vertical={false} stroke="#dce5e6" />
                <XAxis
                  dataKey="shape"
                  tickLine={false}
                  axisLine={false}
                  tickMargin={7}
                  minTickGap={5}
                  tick={{ fontSize: 10, fill: '#567078' }}
                />
                <YAxis
                  width={m === 'Throughput' ? 45 : 31}
                  tickCount={4}
                  tickLine={false}
                  axisLine={false}
                  tick={{ fontSize: 10, fill: '#567078' }}
                />
                <Tooltip
                  formatter={(v) => [typeof v === 'number' ? fmt(v, metric.dp) + metric.suffix : '—', m]}
                  labelFormatter={(v) => idLabel(String(v))}
                  contentStyle={{ borderRadius: 10, fontSize: 12 }}
                />
                <Area
                  type="linear"
                  dataKey="value"
                  stroke="#06977e"
                  fill="url(#area)"
                  strokeWidth={2.5}
                  isAnimationActive={false}
                  dot={{ r: 3.5, fill: 'white', strokeWidth: 2 }}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
          <div className="meta">
            <Cpu size={15} />
            {l.devices} × {l.gpu.split(' ').slice(0, 2).join(' ')}
            <span>·</span>
            {l.repeats} repeats
          </div>
          {t.status !== 'Locked' && <p className="nextwave">Next wave · {t.status}</p>}
        </>
      ) : (
        <div className="preliminary">
          <FlaskConical size={26} />
          <h3>{t.screen ? 'Preliminary screen' : 'Partial measurement'}</h3>
          <p>
            These measurements lack a complete passing comparison. They are excluded from the aggregate
            figures.
          </p>
          {t.screen &&
            Object.entries(t.screen).map(([k, v]) => (
              <div className="line" key={k}>
                {idLabel(k)}
                <b>{fmt(v)}×</b>
              </div>
            ))}
          {t.diagnostic && (
            <div className="line">
              {idLabel(t.diagnostic.key)}
              <b>{fmt(t.diagnostic.after, 2)} GiB</b>
            </div>
          )}
        </div>
      )}
      <button className="cta wide" onClick={open}>
        Inspect run data <ArrowUpRight size={16} />
      </button>
    </aside>
  )
}
export default function Optimization() {
  const [compact, setCompact] = useState(false)
  useEffect(() => {
    const query = window.matchMedia('(max-width: 960px)')
    const resize = () => setCompact(query.matches)
    resize()
    query.addEventListener('change', resize)
    return () => query.removeEventListener('change', resize)
  }, [])
  const [t, setTrack] = useState(tracks[0]!),
    [m, setM] = useState<Measure>('Speedup'),
    [show, setShow] = useState(false)
  const metric = measure[m]
  const max = Math.max(...tracks.map((t) => t.lock?.[metric.key] ?? 0))
  return (
    <>
      <Banner />
      <div className="optgrid">
        <section className="box board">
          <div className="flex justify-between items-center gap-3 flex-wrap">
            <h2>Track comparison</h2>
            <Segments items={metrics} label="Compare by" value={m} onChange={setM} />
          </div>
          <p className="muted mt-2">{metric.label}</p>
          <div className="tracks" role="group" aria-label="Choose a track">
            {tracks.map((track) => {
              const v = track.lock?.[metric.key]
              return (
                <button
                  key={track.id}
                  className="track"
                  onClick={() => {
                    setTrack(track)
                    if (compact) setShow(true)
                  }}
                  aria-pressed={t === track}
                >
                  <Mark track={track} />
                  <span className="identity">
                    <b>{track.id}</b>
                    <small>{track.name}</small>
                  </span>
                  {v != null ? (
                    <>
                      <span className="bar">
                        <i style={{ width: (v / max) * 100 + '%' }} />
                      </span>
                      <strong>
                        {fmt(v, metric.dp)}
                        <small>{metric.suffix}</small>
                      </strong>
                    </>
                  ) : (
                    <Pending />
                  )}
                  <ChevronRight size={16} />
                </button>
              )
            })}
          </div>
          <div className="boardfoot">
            <span>
              <i />
              Locked result
            </span>
            <span>
              <i />
              Pending final lock
            </span>
            <Source ids={tracks.flatMap((t) => (t.lock ? [t.lock.ref] : []))} />
          </div>
        </section>
        {!compact && <Details t={t} m={m} open={() => setShow(true)} />}
      </div>
      <div className="explain">
        <Workflow size={18} />
        <p>
          Each speedup compares an optimized run with its own baseline. Hardware and workloads vary
          across tracks. Locked values stay visible while later waves await a final result.
        </p>
      </div>
      <section className="journey">
        {([
          [Boxes, 'forecasts', 'Compare forecasts'],
          [Database, 'trials', 'Explore trial evidence'],
        ] as const).map(([Icon, link, text]) => (
          <Link to={pathOf(String(link))} key={String(link)}>
            <Icon size={18} />
            {String(text)}
            <ArrowUpRight size={16} />
          </Link>
        ))}
      </section>
      {show && <Workloads t={t} close={() => setShow(false)} />}
    </>
  )
}
