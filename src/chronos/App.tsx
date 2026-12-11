import { useEffect, useState } from 'react'
import { ArrowUp, ChartNoAxesColumn, FlaskConical, Gauge, Network, ShieldCheck } from 'lucide-react'
import { keys } from './model'
import { Receipts, Source, SourceContext } from './ui'
import Optimization from './Optimization'
import Forecasts from './Forecasts'
import Trials from './Trials'
import { Code, Partners } from './Partners'

const nav = [
  ['Optimization', Gauge, Optimization],
  ['Forecasts', ChartNoAxesColumn, Forecasts],
  ['Trial explorer', FlaskConical, Trials],
  ['Secure code', ShieldCheck, Code],
  ['Partners', Network, Partners],
] as const
function route() {
  return Math.max(0, keys.indexOf(window.location.hash.slice(1)))
}
export default function App() {
  const [page, go] = useState(0),
    [ids, setIds] = useState<string[] | null>(null)
  useEffect(() => {
    go(route())
    const handle = () => {
      go(route())
      setIds(null)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', handle)
    return () => window.removeEventListener('hashchange', handle)
  }, [])
  useEffect(() => {
    document.title = 'CHRONOS · ' + nav[page]![0]
    document.querySelector('nav [aria-current]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [page])
  const Page = nav[page]![2]
  return (
    <SourceContext.Provider value={setIds}>
      <header>
        <div className="shell top">
          <a className="brand" href="#optimization">
            <img src="./mark.svg" alt="" width="33" height="33" />
            CHRONOS
          </a>
          <nav aria-label="Showcase sections">
            {nav.map(([name, Icon], i) => (
              <a key={name} href={'#' + keys[i]} aria-current={page === i ? 'page' : undefined}>
                <Icon size={17} strokeWidth={2} />
                <span className="full">{name}</span>
                <span className="short">
                  {['Optimize', 'Forecasts', 'Trials', 'Code', 'Partners'][i]}
                </span>
              </a>
            ))}
          </nav>
          <Source label="Sources" />
        </div>
      </header>
      <main className="shell">
        <Page />
      </main>
      <footer className="shell">
        <span>
          CHRONOS <b>/</b> Berkeley
        </span>
        <button onClick={() => window.scrollTo({ top: 0 })}>
          Back to top <ArrowUp size={14} />
        </button>
      </footer>
      {ids && <Receipts ids={ids} close={() => setIds(null)} />}
    </SourceContext.Provider>
  )
}
