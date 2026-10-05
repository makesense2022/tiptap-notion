# SEO and AI discovery

The confirmed production origin is `https://tiptap-editor-ochre.vercel.app`,
verified against the existing Vercel project on 2026-10-06. `SITE_URL` can override
that default for an explicitly selected production host.

`site.foundation.json` owns the origin, description, route list and output
folders. `pnpm run build:demo` finalizes actual HTML in `dist-demo`: canonical,
Open Graph, Twitter Card, WebSite JSON-LD, robots, sitemap and AI discovery files
must all use the same production origin. The existing WebP OG asset is reused;
its PNG and SVG sources remain under `docs/assets`.

The only indexable product route is `/`. `/portfolio-privacy.html` retains
`noindex`; private editor text and imported documents never enter the sitemap or
AI files. The demo is a client-rendered React application; the editable document
is not a public article. `llms.txt`, `llms-full.txt` and
`site-content-index.json` describe the public demo and do not establish indexing
or AI citations.

## Google Search Console

1. Add `https://tiptap-editor-ochre.vercel.app` as a URL-prefix property.
2. Set the HTML-tag token as `GOOGLE_SITE_VERIFICATION` on the hosting provider;
   leave it blank if no verification token has been supplied.
3. After deployment, check the raw homepage HTML, then click Verify in Search
   Console.
4. Submit `/sitemap.xml` and verify that it and `/robots.txt` return 200.
5. Inspect Search Console property settings and search reports in that account.

Ownership verification, sitemap submission and search indexing require their own
evidence. Deployment and a successful build do not complete these actions.
