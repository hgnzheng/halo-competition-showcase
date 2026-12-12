import "./edition.css";
import { lazy, Suspense, useEffect, useRef, useState } from "react";
import { ArrowRight, ArrowUp, Menu, X } from "lucide-react";
import { keys } from "./model";
import { Source, SourceProvider } from "./ui";
import Optimization from "./Optimization";
import { Code, Partners } from "./Partners";

const Forecasts = lazy(() => import("./Forecasts"));
const Trials = lazy(() => import("./Trials"));

const nav = [
  ["Optimization", Optimization],
  ["Forecasts", Forecasts],
  ["Trial explorer", Trials],
  ["Secure code", Code],
  ["Partners", Partners],
] as const;

export default function App() {
  const [page, go] = useState(0);
  const [expanded, setExpanded] = useState(false);
  const toggle = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    const route = () => {
      go(Math.max(0, keys.indexOf(window.location.hash.slice(1))));
      setExpanded(false);
      window.scrollTo(0, 0);
    };
    route();
    window.addEventListener("hashchange", route);
    return () => window.removeEventListener("hashchange", route);
  }, []);

  const [name, Page] = nav[page]!;
  useEffect(() => {
    document.title = name + " · CHRONOS Research";
  }, [name]);

  return (
    <SourceProvider key={name}>
      <a
        href="#content"
        className="skip"
        onClick={(e) => {
          e.preventDefault();
          document.querySelector("main")?.focus();
        }}
      >
        Skip to content
      </a>
      <header
        className="masthead"
        onKeyDown={(e) => {
          if (expanded && e.key === "Escape") {
            setExpanded(false);
            toggle.current?.focus();
          }
        }}
        onBlur={(e) => {
          if (!e.currentTarget.contains(e.relatedTarget)) setExpanded(false);
        }}
      >
        <div className="shell top">
          <a className="brand" href="#optimization" onClick={() => setExpanded(false)}>
            <img src="./mark.svg" alt="" width="30" height="30" /> CHRONOS
          </a>
          <button
            ref={toggle}
            className="menu"
            aria-expanded={expanded}
            aria-controls="sections"
            onClick={() => setExpanded(!expanded)}
          >
            {expanded ? <X size={18} /> : <Menu size={18} />} Menu
          </button>
          <nav id="sections" aria-label="Research sections" className={expanded ? "expanded" : ""}>
            {nav.map(([label], i) => (
              <a
                key={label}
                href={"#" + keys[i]}
                aria-current={page === i ? "page" : undefined}
                onClick={() => setExpanded(false)}
              >
                {label}
              </a>
            ))}
          </nav>
          <Source />
        </div>
      </header>
      <main className="shell" tabIndex={-1} id="content">
        <Suspense
          fallback={
            <p className="section" role="status">
              Loading {name}…
            </p>
          }
        >
          <Page />
        </Suspense>
        {page < nav.length - 1 && (
          <a className="next-section" href={"#" + keys[page + 1]}>
            <span>Next section</span>
            {nav[page + 1]![0]} <ArrowRight size={22} />
          </a>
        )}
      </main>
      <footer className="shell">
        <span>CHRONOS &nbsp; / &nbsp; Berkeley</span>
        <button
          onClick={() => {
            document.querySelector<HTMLAnchorElement>(".brand")?.focus();
            window.scrollTo(0, 0);
          }}
        >
          Back to top <ArrowUp size={15} />
        </button>
      </footer>
    </SourceProvider>
  );
}
