import { useEffect, useState, type ReactNode } from 'react'
import { Link, useRouterState } from '@tanstack/react-router'
import { ArrowUp, ChartNoAxesColumn, FlaskConical, Gauge, Network, ShieldCheck } from 'lucide-react'
import { Receipts, Source, SourceContext } from './ui'
import type { AppPath } from './model'

const nav = [
  ['Optimization', 'Optimize', Gauge, '/'],
  ['Forecasts', 'Forecasts', ChartNoAxesColumn, '/forecasts'],
  ['Trial explorer', 'Trials', FlaskConical, '/trials'],
  ['Secure code', 'Code', ShieldCheck, '/code'],
  ['Partners', 'Partners', Network, '/partners'],
] as const satisfies readonly (readonly [string, string, unknown, AppPath])[]

export function Shell({ children }: { children: ReactNode }) {
  const pathname = useRouterState({ select: (s) => s.location.pathname })
  const [ids, setIds] = useState<string[] | null>(null)
  useEffect(() => {
    setIds(null)
    window.scrollTo(0, 0)
    document.querySelector('nav [aria-current]')?.scrollIntoView({ inline: 'nearest', block: 'nearest' })
  }, [pathname])
  return (
    <SourceContext.Provider value={setIds}>
      <header>
        <div className="shell top">
          <Link className="brand" to="/">
            <img src="/mark.svg" alt="" width="33" height="33" />
            CHRONOS
          </Link>
          <nav aria-label="Showcase sections">
            {nav.map(([name, short, Icon, to]) => (
              <Link key={name} to={to} aria-current={pathname === to ? 'page' : undefined}>
                <Icon size={17} strokeWidth={2} />
                <span className="full">{name}</span>
                <span className="short">{short}</span>
              </Link>
            ))}
          </nav>
          <Source label="Sources" />
        </div>
      </header>
      <main className="shell">{children}</main>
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
