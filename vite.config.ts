// @lovable.dev/vite-tanstack-config already includes the following — do NOT add them manually
// or the app will break with duplicate plugins:
//   - TanStack devtools (dev-only, first), tanstackStart, viteReact, tailwindcss, tsConfigPaths,
//     nitro (build-only using cloudflare as a default target), VITE_* env injection, @ path alias,
//     React/TanStack dedupe, error logger plugins, and sandbox detection (port/host/strictPort).
// Never set ssr.external or resolve.external: the Worker has no runtime module resolution, so
// the build fails. Never add compression (compressPublicAssets, vite-plugin-compression):
// hosting already compresses at the edge.
// You can pass additional config via defineConfig({ vite: { ... }, etc... }) if needed.
import { defineConfig } from "@lovable.dev/vite-tanstack-config";

import type { ConfigEnv } from "vite";

const lovable = defineConfig({
  vite: {
    resolve: { tsconfigPaths: true },
    build: { chunkSizeWarningLimit: 700 },
  },
  plugins: [
    {
      name: "nitro-rolldown-output",
      enforce: "post",
      config(config) {
        // Nitro sets both the old Rollup flag and Vite 8's equivalent split configuration.
        const output = config.environments?.["nitro"]?.build?.rolldownOptions?.output;
        if (
          output &&
          !Array.isArray(output) &&
          output.codeSplitting &&
          output.inlineDynamicImports === false
        ) {
          delete output.inlineDynamicImports;
        }
      },
    },
  ],
  tanstackStart: {
    prerender: { enabled: true, crawlLinks: false },
    // Redirect TanStack Start's bundled server entry to src/server.ts (our SSR error wrapper).
    // nitro/vite builds from this
    server: { entry: "server" },
  },
});

export default async (env: ConfigEnv) => {
  // Preview the static release locally. TanStack still needs its server during prerender.
  if (env.isPreview && process.env["TSS_PRERENDERING"] !== "true") {
    return { build: { outDir: ".output/public" } };
  }
  const config = await lovable(env);
  // Vite 8 resolves the tsconfig aliases natively.
  config.plugins = (config.plugins ?? []).filter(
    (plugin) => !(plugin && "name" in plugin && plugin.name === "vite-tsconfig-paths"),
  );
  return config;
};
