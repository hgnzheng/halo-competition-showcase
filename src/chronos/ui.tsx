import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { ArrowUpRight, Search, X } from "lucide-react";
import { sources } from "./model";

const SourceContext = createContext<(ids: string[]) => void>(() => {});

export function SourceProvider({ children }: { children: ReactNode }) {
  const [ids, setIds] = useState<string[] | null>(null);
  return (
    <SourceContext.Provider value={setIds}>
      {children}
      {ids && <Receipts ids={ids} close={() => setIds(null)} />}
    </SourceContext.Provider>
  );
}

export function Source({
  ids = [],
  label = "Sources",
  description,
}: {
  ids?: string[];
  label?: string;
  description?: string;
}) {
  const open = useContext(SourceContext);
  return (
    <button
      className="source"
      aria-haspopup="dialog"
      aria-label={description}
      onClick={() => open(ids)}
    >
      {label} <ArrowUpRight size={15} />
    </button>
  );
}

export function Dialog({
  close,
  title,
  children,
}: {
  close: () => void;
  title: string;
  children: ReactNode;
}) {
  const el = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const dialog = el.current!;
    dialog.showModal();
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      dialog.close();
      document.body.style.overflow = previous;
    };
  }, []);
  return (
    <dialog
      ref={el}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === el.current) close();
      }}
    >
      <div className="dialog-body">
        <div className="row-title">
          <h2>{title}</h2>
          <button className="icon-button" onClick={close} aria-label="Close">
            <X size={20} />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  );
}

export function SearchBox({
  value,
  change,
  label,
}: {
  value: string;
  change: (term: string) => void;
  label: string;
}) {
  return (
    <label className="search">
      <Search size={16} />
      <input
        type="search"
        placeholder={label}
        aria-label={label}
        value={value}
        onChange={(e) => change(e.target.value)}
      />
    </label>
  );
}

function Receipts({ ids, close }: { ids: string[]; close: () => void }) {
  const [term, setTerm] = useState("");
  const list = Object.entries(sources).filter(
    ([id, v]) =>
      (!ids.length || ids.includes(id)) &&
      (v.label + " " + v.hash).toLowerCase().includes(term.toLowerCase().trim()),
  );
  return (
    <Dialog close={close} title="Source register">
      <p>Each SHA-256 fingerprint identifies the exact file used for this release.</p>
      <SearchBox value={term} change={setTerm} label="Find a source or hash" />
      {list.map(([id, s]) => (
        <div key={id} className="receipt">
          <strong>{s.label}</strong>
          <code>{s.hash}</code>
        </div>
      ))}
      {!list.length && <p>No matching sources.</p>}
    </Dialog>
  );
}

export function Tabs<T extends string>({
  items,
  value,
  onChange,
  label,
}: {
  items: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div className="tabs" role="group" aria-label={label}>
      {items.map((item) => (
        <button key={item} aria-pressed={item === value} onClick={() => onChange(item)}>
          {item}
        </button>
      ))}
    </div>
  );
}

export function Heading({
  tag,
  title,
  children,
}: {
  tag: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <div className="heading">
      <p className="dateline">
        <span>{tag}</span> · December 2026
      </p>
      <h1>{title}</h1>
      <p className="abstract">{children}</p>
    </div>
  );
}

export function Pending() {
  return <em className="pending">Pending lock</em>;
}
