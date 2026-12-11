import { createFileRoute } from "@tanstack/react-router";
import App from "@/chronos/App";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "CHRONOS · Post-training research" },
      {
        name: "description",
        content:
          "Berkeley’s December 2026 research release on training speed, clinical trial forecasts and secure code evaluation.",
      },
      { property: "og:title", content: "CHRONOS · Post-training research" },
      {
        property: "og:description",
        content:
          "Berkeley’s December 2026 research release on training speed, clinical trial forecasts and secure code evaluation.",
      },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: App,
});
