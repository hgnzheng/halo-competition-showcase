import { createFileRoute } from "@tanstack/react-router";
import App from "@/chronos/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Halo 1.3.0 Training Speed & Clinical Forecasting (Chronos)" },
      {
        name: "description",
        content:
          "14 December 2026 results on Halo 1.3.0 training speed, pre-cutoff clinical trial forecasting, and live White Circle policy reviews.",
      },
      { property: "og:title", content: "Halo 1.3.0 Training Speed & Clinical Forecasting (Chronos)" },
      {
        property: "og:description",
        content:
          "14 December 2026 results on Halo 1.3.0 training speed, pre-cutoff clinical trial forecasting, and live White Circle policy reviews.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});
