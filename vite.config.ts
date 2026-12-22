import vinext from "vinext";
import { defineConfig } from "vite";
import hostingConfig from "./.openai/hosting.json";
import { readExecutionProfile } from "./scripts/execution-profile.mjs";
import { configureToolEnvironment } from "./scripts/tool-environment.mjs";
import { sites } from "./scripts/vite/sites-vite-plugin";
import { connectorPreview } from "./scripts/vite/connector-preview-plugin.mjs";

const SITE_CREATOR_PLACEHOLDER_DATABASE_ID =
  "00000000-0000-4000-8000-000000000000";

const { d1, r2 } = hostingConfig;

// macOS Seatbelt blocks FSEvents, so Codex previews need polling for HMR.
const isCodexSeatbeltSandbox = process.env.CODEX_SANDBOX === "seatbelt";
const managedLinux = readExecutionProfile() === "managed-linux";

const env = process.env;

// Real values come from the deploy environment; secrets are set with wrangler, not here.
const localBindingConfig = {
  name: env.CLOUDFLARE_WORKER_NAME || "estateroiet-api",
  vars: {
    SITE_URL: env.SITE_URL || "https://alekryker.github.io/Estateroiet",
    API_ORIGIN: env.ESTATE_API_BASE || "",
    ALLOWED_ORIGINS: env.ALLOWED_ORIGINS || "https://alekryker.github.io",
  },
  main: "./worker/index.ts",
  compatibility_flags: ["nodejs_compat"],
  // Serve files only by exact name, so /admin reaches the sign-in route instead of admin.html.
  assets: { html_handling: "none" as const },
  d1_databases: d1
    ? [
        {
          binding: d1,
          database_name: env.CLOUDFLARE_D1_DATABASE_NAME || "estateroiet",
          database_id: env.CLOUDFLARE_D1_DATABASE_ID || SITE_CREATOR_PLACEHOLDER_DATABASE_ID,
          // Relative to the generated dist/server/wrangler.json.
          migrations_dir: "../../drizzle",
        },
      ]
    : [],
  // Optional: without a bucket, files are kept in D1 (lib/estate/files.ts).
  r2_buckets: r2 && env.CLOUDFLARE_R2_BUCKET
    ? [
        {
          binding: r2,
          bucket_name: env.CLOUDFLARE_R2_BUCKET,
        },
      ]
    : [],
};

export default defineConfig(async ({ command }) => {
  configureToolEnvironment(process.cwd());

  // Wrangler snapshots its log path while the Cloudflare plugin is imported.
  const { cloudflare } = await import("@cloudflare/vite-plugin");

  return {
    server: {
      ...(managedLinux
        ? { host: "0.0.0.0", allowedHosts: ["terminal.local"] }
        : {}),
      ...(isCodexSeatbeltSandbox
        ? { watch: { useFsEvents: false, usePolling: true } }
        : {}),
    },
    plugins: [
      vinext(),
      sites({ mockAuth: false }),
      connectorPreview(),
      cloudflare({
        viteEnvironment: { name: "rsc", childEnvironments: ["ssr"] },
        inspectorPort: false,
        config: {
          ...localBindingConfig,
          ...(command === "serve"
            ? {
                services: [
                  {
                    binding: "CONNECTORS",
                    service: "sites-connector-preview",
                    entrypoint: "ConnectorPreview",
                  },
                ],
              }
            : {}),
        },
        ...(command === "serve"
          ? {
              auxiliaryWorkers: [
                {
                  config: {
                    name: "sites-connector-preview",
                    main: "./scripts/connector-preview/worker.mjs",
                    compatibility_date: "2026-05-15",
                  },
                },
              ],
            }
          : {}),
      }),
    ],
  };
});
