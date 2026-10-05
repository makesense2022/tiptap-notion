# Analytics

The demo uses PostHog Website Fleet (project 646771), `site_id=tiptap-editor`.
The confirmed Vercel production origin is `https://tiptap-editor-ochre.vercel.app`.
The library distribution does not load demo analytics.

## Actual demo events

| Event | Trigger | Meaning |
| --- | --- | --- |
| `$pageview` | First visible public page; one owner in `public/site-foundation.js` | Demo visit |
| `scroll_depth` | 50% or 90% scroll on a scrollable page, once per visit | Reading depth |
| `material_download` | Clicking **导出 JSON** in `src/App.tsx`, `content_id=export` | Browser download intent |
| `outbound_clicked` | An external HTTP(S) link click | Outbound destination domain |
| `client_error` | Uncaught error or unhandled rejection | Error type and fingerprint |

Snapshots and JSON imports are local UI operations. There is no tool-completion,
purchase, library-adoption, or document-saved event. A download click does not
prove that a file reached the user's disk. Export is deduplicated per route
visit by the existing shared collector.

## Configuration and privacy

Production variables: `POSTHOG_KEY` (project ingestion key), `POSTHOG_HOST`,
`POSTHOG_MODE=production`, `SITE_URL`, and optional `GOOGLE_SITE_VERIFICATION`.
Use the existing ingestion key through provider environment settings; never
commit a personal API token, local credentials, or generated runtime config.

`public/site-foundation-config.js` is generated during the build and ignored by
Git. The PostHog SDK has one initialization owner; automatic pageview capture,
autocapture, and session recording are disabled. The existing legacy collector
and its opt-out remain available; its deployment inventory is separate from the
current build's `/site-release.json`.

Localhost, deployment previews, bots, webdriver, DNT/GPC, private paths, and
opted-out browsers are excluded from production capture. Only the configured
production origin is allowed. Editor text, selections, imported files, filenames,
search text, query parameters, error messages, and stacks are omitted.

## Validation

Run `pnpm run typecheck`, `pnpm run build`, `pnpm test`, and
`pnpm run build:demo`. The existing tests cover public converter exports, demo
import validation, and a library build without demo analytics. Demo finalization
must report `dist-demo` as an output. Compare the deployed `/site-release.json`
with GitHub `main` and the HTML/JS/CSS hashes from the local demo output.

Build success and deployment readiness do not establish event delivery. Inspect
real production browser requests and PostHog events separately before reporting
analytics acceptance. Filter analysis to `site_id=tiptap-editor` and
`environment=production`.
