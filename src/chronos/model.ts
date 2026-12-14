import edition from "./edition.json";
import snapshot from "./data/verified_metrics.json";

import register from "./data_v4/sources.json";
import measurements from "./data_v4/optimization.json";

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
export const tracks: Track[] = snapshot.tracks.map((track) => {
  const lock = measurements.gpu.find((r) => r.id === track.id) ?? null;
  const sameRevision = lock && track.lock?.commit === lock.commit;
  return {
    ...track,
    lock,
    profile: sameRevision ? track.profile : null,
    diagnostic: lock ? null : track.diagnostic,
  };
});
export const { panels, trials, security, partners, rules, outcomesHash } = snapshot;
export const sources: Record<string, { label: string; hash: string }> = {
  ...snapshot.sources,
  ...register,
  ...Object.fromEntries(
    Object.entries(edition.sources).map(([id, hash]) => [id, { label: id, hash }]),
  ),
  reviews: { label: "White Circle · Clinical RL reviews", hash: edition.policy.hash },
  brief: { label: "Judge executive brief", hash: edition.executive_brief.sha256 },
  archive: { label: "778-session trajectory bundle", hash: edition.trajectories.bundle_sha256 },
  ...Object.fromEntries(
    edition.tracks.flatMap((t) => [
      ...(t.phases ?? []).map(
        (p, i) =>
          [
            t.id + i,
            {
              label: t.id + " · " + ["Training", "Tokenization", "Data processing"][i],
              hash: p.sha256,
            },
          ] as const,
      ),
      ...((t as { cpu_phases?: { sha256: string }[] }).cpu_phases ?? []).map(
        (p, i) =>
          [
            t.id + "_cpu" + i,
            {
              label: t.id + " · " + ["Tokenization (16 CPUs)", "Data processing (16 CPUs)"][i],
              hash: p.sha256,
            },
          ] as const,
      ),
      ...(t.hash
        ? [[t.id, { label: t.id + " · Clinical comparison", hash: t.hash }] as const]
        : []),
    ]),
  ),
};
export type Trial = (typeof trials)[number];
export const fmt = (n: number | null | undefined, dp = 3) =>
  n == null
    ? "—"
    : n.toLocaleString("en-US", { minimumFractionDigits: dp, maximumFractionDigits: dp });
export const qLabel = (q: number) =>
  q < 0.001 ? "<0.001" : q >= 0.0495 && q < 0.05 ? "<0.050" : fmt(q);
export const signed = (x: number, digits = 4) =>
  (x > 0 ? "+" : x < 0 ? "−" : "") + fmt(Math.abs(x), digits);
export const range = (v: number[], digits = 3) =>
  "[" + v.map((x) => fmt(x, digits)).join(", ") + "]";
export const idLabel = (s: string) => s.replace("x", " × ");
export const keys = ["optimization", "forecasts", "partners", "brief", "trials", "code"];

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
