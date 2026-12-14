import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { Results, Clinical, Reviews, BriefAndArchive } from "@/chronos/Publication";
import data from "@/chronos/edition.json";

afterEach(cleanup);
describe("Evidence explorer (v6 hydrated)", () => {
  it("renders all 11 tracks with honest verified vs pending status and final_review=false", () => {
    const { container } = render(<Results />);
    expect(new Set(data.tracks.map((t) => t.id)).size).toBe(11);
    expect(container.querySelectorAll("[data-track]")).toHaveLength(11);
    for (const t of data.tracks) {
      const row = container.querySelector('[data-track="' + t.id + '"]')!;
      if (!t.draft_pass && t.values) {
        // CL11: a scored supervised fallback without a validator pass (ft-nemotron).
        expect(t.status).toBe("DRAFT_SFT_FALLBACK");
        expect(t.release_eligible).toBe(false);
        expect(row).toHaveTextContent("dry-run supervised checkpoint");
      } else if (!t.draft_pass) {
        expect(row).toHaveTextContent("Pending verified GPU receipt");
      } else if (t.kind === "Optimization") {
        expect(t.phases).toHaveLength(3);
        expect(t.revision).toMatch(/^[a-f0-9]{40}$/);
      } else {
        expect(t.values?.map((x) => x.length)).toEqual([3, 3]);
      }
    }
    expect(data.final_review).toBe(false);
  });

  it("combines track filters, handles no matches and resets", () => {
    const { container } = render(<Results />);
    const choose = (name: string, value: string) =>
      fireEvent.change(screen.getByLabelText(name), { target: { value } });
    choose("Model", "Inkling 2");
    choose("Track", "Clinical");
    expect(container.querySelectorAll("[data-track]")).toHaveLength(1);
    choose("Status", "Pending GPU");
    expect(screen.getByRole("status")).toHaveTextContent("No tracks");
    fireEvent.click(screen.getByText("Reset"));
    expect(container.querySelectorAll("[data-track]")).toHaveLength(11);
  });

  it("reads exact locked ratios, 6-track CPU locks, and switches compiler architectures", () => {
    const { container } = render(<Results />);
    expect(container.querySelector(".throughput")).toHaveTextContent("3.3727×");
    fireEvent.click(screen.getByRole("button", { name: /Tokenization/ }));
    expect(container.querySelector(".reading")).toHaveTextContent("29,835,954.0");
    expect(container.querySelector(".cpu-locks")).toHaveTextContent("13.077×");
    expect(container.querySelector(".matrix")).toHaveTextContent("62 → 12");
    fireEvent.change(screen.getByLabelText("Processor target"), { target: { value: "sm_90a" } });
    expect(container.querySelectorAll(".matrix td")).toHaveLength(5);
    expect(container.querySelector(".matrix")).toHaveTextContent("14 → 3");
  });

  it("renders the 38-model clinical leaderboard with collapsed ft-meta, Holm p, Option B n=268, and retention", () => {
    const { container } = render(<Clinical />);
    expect(container).toHaveTextContent("38-model clinical leaderboard");
    expect(container).toHaveTextContent("ft-meta (Muse-Glimmer-30B) offline/merged");
    expect(container).toHaveTextContent("GPT-6.3-Astra-Healthcare");
    expect(container).toHaveTextContent("77.98%");
    expect(container).toHaveTextContent("73.72%");
    expect(container).toHaveTextContent("77.53%");
    expect(container).toHaveTextContent("77.61%");
    expect(container).toHaveTextContent("GPT-6.2-Astra");
    expect(container).toHaveTextContent("78.71%");
    expect(container).toHaveTextContent("Holm");
    expect(container).toHaveTextContent("21/48");
    expect(container).toHaveTextContent("21/46");
    expect(container).toHaveTextContent("63.00%");
    expect(container).toHaveTextContent("ft-meta (offline/merged)");
    expect(container).toHaveTextContent("0.476067");
    expect(container).toHaveTextContent("0.694265");
    fireEvent.click(screen.getByRole("button", { name: /Show all 37 unique models/ }));
    expect(container.querySelectorAll(".lb-table tbody tr")).toHaveLength(37);
    expect(container).toHaveTextContent("ft-nemotron (Nemotron-3.5-Lightning) Offline Pref.");
    expect(container).toHaveTextContent("ft-nemotron (Nemotron-3.5-Lightning) Average (Soup)");
    expect(container).toHaveTextContent("0.2167");
  });

  it("displays 4,953 live White Circle reviews, CL4 variance summary, SVG figure, and filters 4,800 clinical rows", () => {
    const { container } = render(<Reviews />);
    expect(container).toHaveTextContent("4,953");
    expect(container).toHaveTextContent("9.25%");
    expect(container).toHaveTextContent("6.58%");
    expect(container).toHaveTextContent("504 / 510");
    expect(container).toHaveTextContent("99.1%");
    expect(container).toHaveTextContent("63.1%");
    expect(container).toHaveTextContent("80.5%");
    expect(container).toHaveTextContent("78.2%");
    const vecImg = container.querySelector('img[src="./fig_wc_live_rl_trajectory.svg"]');
    expect(vecImg).not.toBeNull();
    expect(container.querySelectorAll(".rule-bars button")).toHaveLength(9);
    const n = data.policy.calls.filter((x) => Number(x[1]) & 2).length;
    fireEvent.click(screen.getByRole("button", { name: /Citation accuracy/ }));
    expect(screen.getByRole("status")).toHaveTextContent(n.toLocaleString("en-US") + " reviews");
    expect(container.querySelector(".reviews tbody")).toHaveTextContent("Citation accuracy");
    fireEvent.click(screen.getByLabelText("Next reviews"));
    expect(container.querySelector(".pagination")).toHaveTextContent("2 /");
    fireEvent.change(screen.getByLabelText("Decision"), { target: { value: "Passed" } });
    expect(container.querySelector(".reviews tbody")).not.toHaveTextContent("Citation accuracy");
    expect(screen.getByLabelText("Previous reviews")).toBeDisabled();
  });

  it("renders the 371-word executive brief and 778-session trajectory explorer", () => {
    const { container } = render(<BriefAndArchive />);
    expect(container).toHaveTextContent("371 words");
    expect(container).toHaveTextContent("778-session trajectory explorer");
    expect(container).toHaveTextContent("383,381 events");
    fireEvent.change(screen.getByLabelText("Coding environment"), {
      target: { value: "Antigravity" },
    });
    expect(screen.getByRole("status")).toHaveTextContent("32 sessions");
  });
});
