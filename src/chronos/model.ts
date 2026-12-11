import snapshot from "./data/verified_metrics.json";

export type Point = {
  key: string;
  base: number | null;
  head: number | null;
  before: number | null;
  after: number | null;
  speedup: number | null;
};
type Lock = {
  gain: number;
  peak: number;
  vram: number;
  rate: number;
  gpu: string;
  devices: number;
  repeats: number;
  commit: string;
  points: Point[];
  ref: string;
};
export type Track = {
  id: string;
  name: string;
  row: string;
  status: string;
  lock: Lock | null;
  screen: Record<string, number> | null;
  screenRef: string | null;
  diagnostic: Point | null;
  diagnosticRefs: string[];
  profile: {
    scope: string;
    unit: string;
    rows: Record<string, number | undefined>;
    ref: string;
  } | null;
};
export const tracks: Track[] = snapshot.tracks;
export const { panels, trials, security, partners, rules, outcomesHash } = snapshot;
export const sources: Record<string, { label: string; hash: string }> = snapshot.sources;
export type Trial = (typeof trials)[number];
export type Row = (typeof panels)[number]["scores"][number];
export const fmt = (n: number | null | undefined, dp = 3) =>
  n == null
    ? "—"
    : n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const idLabel = (s: string) => s.replace("x", " × ");
export const keys = ["optimization", "forecasts", "trials", "code", "partners"];

// Pair rate and memory on the same workload, even when an unpaired run is faster.
export const benchmarks = tracks.map((track) => {
  const matched = track.lock?.points.filter((p) => p.base != null && p.head != null) ?? [];
  const fastest = matched.reduce<Point | undefined>(
    (best, p) => (!best || p.head! > best.head! ? p : best),
    undefined,
  );
  const before = fastest?.before,
    after = fastest?.after;
  return {
    track,
    count: matched.length,
    base: fastest?.base,
    optimized: fastest?.head,
    before,
    after,
    delta: before == null || after == null ? null : after - before,
    gain: track.lock?.gain,
    peak: track.lock?.peak,
  };
});
export type Benchmark = (typeof benchmarks)[number];
