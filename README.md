# CometWeb Carbon Badge

**A carbon estimate for every page.** Carbon Badge is a small badge for your site's footer that estimates the CO₂e of each page load from what the visitor's browser downloaded, and shows how it got the number. It's an estimate based on the Sustainable Web Design Model and doesn't certify anything.

![A page or API result becomes a carbon estimate with its method and status; missing data stays N/D.](docs/media/overview.svg)

[![MIT](https://img.shields.io/badge/license-MIT-034C32)](LICENSE)
[![Website](https://img.shields.io/badge/website-carbon--badge.cometweb.io-05F29B)](https://carbon-badge.cometweb.io/)

It is a web component with zero runtime dependencies, light and dark themes and three visual variants. The lightweight embed has an **11,000 B gzip initial-load CI budget**; the full SDK has a **14,600 B** budget. The badge documents a **SWDM v4 first-load lite approximation** for a first document load: it is not a full visitor/cache model, an ESG certificate or a claim of a web-wide percentile. Product page: [cometweb.io/carbon-badge](https://cometweb.io/carbon-badge).

## Add it in one minute

Paste this where the badge should appear. No account, API key, cookies or tracking.

```html
<script type="module"
  src="https://cdn.jsdelivr.net/npm/@cometweb/carbon-badge@2.1.0/dist/cometweb-carbon-badge.esm.js"
  integrity="sha384-tMBySjMpLgZfr0mVhMY2/9Cjv3GDjxR3Yn0JErqhi/a+Y3xjV7xD8tFhqbDcq23/"
  crossorigin="anonymous"></script>
<cometweb-carbon-badge theme="light" mode="estimate"></cometweb-carbon-badge>
```

The same file is served from `https://cometweb.io/scripts/carbon-badge/2.1.0/cometweb-carbon-badge.esm.js` with the same hash. It is the single-file SDK, so one SRI hash covers all of its JavaScript. Use `theme="dark"` on dark backgrounds, and see [Choose a look](#choose-a-look) for the smaller variants.

With a bundler:

```bash
npm i @cometweb/carbon-badge
```

```js
import '@cometweb/carbon-badge/embed';
```

### Website builders

Paths depend on your theme and plan; the idea is always the same: the `<script>` once per page, the `<cometweb-carbon-badge>` tag where the badge should show.

- **WordPress:** add the `<script>` to the footer with a header and footer code plugin, then put `<cometweb-carbon-badge theme="light" mode="estimate"></cometweb-carbon-badge>` in a Custom HTML block or footer widget.
- **Shopify:** Online Store → Themes → Edit code → `theme.liquid`, paste the whole snippet just before `</body>`, or use a Custom Liquid section in the footer.
- **Webflow:** Site settings → Custom code → Footer code for the `<script>`, and an Embed element for the badge tag.
- **Wix:** Settings → Custom code, paste the whole snippet at the end of the body. Avoid the HTML embed element: it runs in an iframe and would measure only that iframe.

If the page loads third-party tags that hide their size (analytics, tag managers, pixels), the badge shows "At least X g" or N/D instead of a letter. That is expected: it never guesses hidden sizes.

## Free embed: local by default

The default badge measures the current page in the visitor's browser. It makes **no score API requests**, starts no server scans, and reads or writes no localStorage or cookies. Loading a hosted script still creates an ordinary request to that file's hosting provider; self-host it to avoid that dependency.

The copy-ready snippet is above and on the [installation page](https://cometweb.io/carbon-badge#install). To self-host the lightweight split build, serve the complete `dist/embed/` folder:

```html
<script type="module" src="/vendor/carbon-badge/2.1.0/carbon-badge.js"></script>
<cometweb-carbon-badge theme="dark"></cometweb-carbon-badge>
```

No account, API key or URL setup is needed. Local estimates describe this page load, not an average visitor or an entire website. Missing navigation timing, hidden resource sizes or a timing-buffer overflow produce **N/D**, with no letter grade. Incomplete data does not mean zero emissions. When every observed resource size is known, cache hits and conditional revalidations use a separately labelled resource-size estimate. Actual network transfer remains a separate metric. SPA route changes cannot reuse the previous document timing as a new page score.

A late-loaded badge with 250 or more existing resource entries also stays ungraded: the default timing buffer may already have lost entries. This conservative guard can show N/D even if the host enlarged its buffer. Entries cleared or discarded by other scripts before initialization cannot be reconstructed.

For a hosted script, use a versioned directory and the exact entry SRI from its verified release manifest. Cross-origin delivery needs `Access-Control-Allow-Origin: *` on every module; exposing its timing also needs `Timing-Allow-Origin: *`. Entry SRI does not verify dynamically imported chunks. Use the single-file SDK when one SRI must cover all JavaScript. Do not invent a hash or assume a candidate version is already on npm/CDN.

## See the component

| Light | Dark | No measurement |
| :---: | :---: | :---: |
| ![Light theme: pale green grade tile, emissions value and subtle attribution.](docs/media/badge-light.png) | ![Dark theme: solid dark green surface and pale green grade tile.](docs/media/badge-dark.png) | ![Unavailable measurement: N/D with a reason and a recovery action where possible.](docs/media/badge-unavailable.png) |

These are component screenshots with synthetic fixture data, not measurements of a live website.

## Choose a look

| Variant | Light | Dark |
| --- | --- | --- |
| `default` — card | ![Default light card](docs/media/badge-light.png) | ![Default dark card](docs/media/badge-dark.png) |
| `compact` — small strip | ![Compact light strip](docs/media/badge-compact-light.png) | ![Compact dark strip](docs/media/badge-compact-dark.png) |
| `minimal` — footer signature | ![Minimal light signature](docs/media/badge-minimal-light.png) | ![Minimal dark signature](docs/media/badge-minimal-dark.png) |

```html
<cometweb-carbon-badge variant="compact" theme="light" mode="estimate"></cometweb-carbon-badge>
<cometweb-carbon-badge variant="minimal" theme="dark" mode="estimate"></cometweb-carbon-badge>
```

Omit `variant` for the default card. All variants retain the estimate, measured host/path, source/status and attribution. `minimal` has a transparent background: use the light theme on a light surface and dark on a dark surface. Changing the variant does not fetch a new measurement.

## Build from source

For contributors, or to self-host the code from `main`. Building needs Node.js 22 or newer.

```bash
git clone https://github.com/CometWeb-io/Carbon-Badge.git
cd Carbon-Badge
npm ci
npm run build
```

Copy the entire `dist/embed/` folder to `/vendor/carbon-badge/<version>/`, preserving `chunks/` and file names, then add:

```html
<script type="module" src="/vendor/carbon-badge/<version>/carbon-badge.js"></script>
<cometweb-carbon-badge theme="light" mode="estimate"></cometweb-carbon-badge>
```

With a bundler, keep dynamic imports as separate chunks in production to retain the initial-load saving.

## Package entry points

All entry points belong to one npm package and share its version.

| Import | Purpose | Production gzip budget |
| --- | --- | ---: |
| `@cometweb/carbon-badge/embed` | ESM side effect: registers the component; API/cache code loads only in a visible API or snapshot mode | 11,000 B initially / 15,100 B with all network chunks |
| `@cometweb/carbon-badge/api` | API client and response parser, without registering the component; ESM and CommonJS | 3,500 B per format |
| `@cometweb/carbon-badge` | Existing full SDK with named exports and automatic registration; single-file ESM and UMD | 14,600 B per format |

The embed is a side-effect entry with no public named exports. Use the root SDK for `CometWebCarbonBadge`, scoring helpers or programmatic registration, and `/api` for `fetchSingleFlight`, `parseApiResponse`, API URL validation and retry-delay helpers. Existing root imports keep their API.

Local mode never requests the optional module. API/snapshot mode loads it once per page; subsequent badge instances and reloads reuse the browser's module cache. The complete network embed has a 15,100 B gzip budget, slightly larger than the single-file SDK budget. Splitting reduces initial local loading, not every integration's total download.

Publish each embed directory as one immutable version. Copying only the entry, renaming it, or changing just its query string can break relative module resolution or mix versions. Serve all JavaScript with a JavaScript MIME type. CSP `script-src` must permit the module origin; network modes additionally need `connect-src https://app.cometweb.io`. `dist/release-manifest.json` records the module graph and every artifact's hash/SRI, including the optional chunk; chunk file names alone are not an integrity guarantee.

## Choose a mode

| Mode | Data source | Setup |
| --- | --- | --- |
| `estimate` (default) | Current page Resource Timing and simplified SWDM v4 calculation | No account, network score request or storage |
| `snapshot` (advanced) | Published CometWeb measurement | Set `snapshot-id`; requires a working publication/proof service |
| `api` (advanced) | CometWeb public carbon-badge endpoint | Explicit `mode="api"`; reads an owner-published result by URL, without starting a scan |

An unavailable measurement displays **N/D**, not a made-up A+ score. A remote URL in API mode never falls back to estimating the host page. API mode is an external service dependency; the component's MIT license does not guarantee service availability.

## Common options

```html
<cometweb-carbon-badge
  mode="estimate"
  variant="compact"
  theme="light">
</cometweb-carbon-badge>
```

`green-host` is a legacy attribute and is ignored in local mode. The badge does not verify hosting claims, so a local estimate always uses `greenHostingFactor = 0`. Letters follow the SWD v4 digital carbon rating; a percentile appears only when supplied by the API.

| Attribute | Default | Description |
| --- | --- | --- |
| `url` | current page URL | Published page URL to look up in API mode; public identity is origin + pathname (query and fragment always stripped) |
| `snapshot-id` | — | Published CometWeb public ID; selects snapshot mode when `mode` is omitted |
| `mode` | `estimate` or `snapshot` with ID | `snapshot` — published result; `api` — published result lookup; `estimate` — client-side SWDM v4 first-load lite |
| `variant` | `default` | `default` card, `compact` strip or `minimal` transparent signature; changes do not reload data |
| `theme` | `dark` | Allowlisted: `dark` or `light` |
| `cache-ttl` | `720` | Client cache TTL for cacheable API responses only; published snapshots and `Cache-Control: no-store` are always fetched again |
| `green-host` | `false` | Legacy, ignored in local mode |
| `lang` | document language | `pl` or `en`; other languages use English |
| `loading` | lazy in network modes | `eager` fetches immediately; local measurement always starts after page quiescence |
| `nonce` | — | Host-provided CSP nonce for the fallback style element |

Do not combine `snapshot-id` with `mode="api"` or `mode="estimate"`: the badge shows **N/D** without starting a scan or calculating a local grade. Omit `mode` or use `mode="snapshot"` for a published ID. An empty `snapshot-id` also shows **N/D**.

`api-url` / `api-key` are not public attributes. Only explicitly selected network modes talk to `https://app.cometweb.io/api`. Local mode makes no result requests.

## Modes and provenance

- **`snapshot`** fetches `GET /public/carbon-badge/id/{public_id}`. It never starts a URL scan. Invalid, missing, mismatching, malformed, stale, partial or revoked snapshots render **N/D**. The client requires the response to identify the same published snapshot with valid measurement and freshness dates.
- **`api`** fetches `GET /public/carbon-badge`. Invalid or empty payloads render **N/D**. A remote `url` never falls back to estimating the host page. Published results are rechecked on each load so a revoked snapshot cannot be shown from local storage.
- URL mode removes every query parameter. If a backend snapshot is indexed by a semantic query (for example `?item=123`), embed its `snapshot-id`; the query-free URL request will not select that snapshot.
- An API result labeled `cometweb_scan` keeps that measurement source. It is not treated as a published snapshot, even if the payload includes a public ID or evidence URL.
- An unrecognized or malformed `measurement_source` renders **N/D** instead of being relabeled `api`. Source-less legacy API responses retain the `api` fallback.
- **`estimate`** waits for page quiescence, measures transfer with Resource Timing, then applies `swdm-v4-lite-first-load-v1` to observed network transfer. Loads with known cached bodies use `swdm-v4-lite-resource-sizes-v1`, labelled as an estimate from resource sizes. DOM size is never used as a carbon score. Missing timing renders **N/D**.

Cheap published snapshot read on the server: `GET /api/public/carbon-badge/id/{public_id}` — no HTTP re-scan.

### Footer label

| Condition | Footer text |
| --- | --- |
| Published snapshot returns `status: ready` over the network, a public ID, fresh dates, and an evidence URL bound to `/carbon-badge/{publicId}` on an allowlisted CometWeb origin | **Published by CometWeb** |
| Estimate mode, stale/partial/revoked/unknown result, or untrusted/missing evidence | **Powered by CometWeb** |

## Scoring and methodology

Letters follow the [SWD v4 digital carbon rating](https://sustainablewebdesign.org/digital-carbon-ratings/), the same thresholds as CO2.js 0.19 (`SWDMV4_RATINGS`). Each threshold includes its upper value, so 0.040 g is still A+ and 0.0401 g is A.

| Letter | CO₂e / page load |
| --- | ---: |
| A+ | ≤ 0.040 g |
| A | ≤ 0.079 g |
| B | ≤ 0.145 g |
| C | ≤ 0.209 g |
| D | ≤ 0.278 g |
| E | ≤ 0.359 g |
| F | > 0.359 g |

Where the letter comes from:

- **Published snapshot and API modes.** The CometWeb API grades the page and sends the letter with `grade_scale: "swd_v4_rating"` and `formula_version: "swd_v4_co2js_0_19"`. The badge shows that letter as sent and does not re-grade the grams. A response that names an unknown `grade_scale` renders N/D. The API still sends `score_model_id: "carbon-badge-bands-v1"` so that 2.0.x badges keep working.
- **Older API responses** without `grade_scale` keep the former CometWeb bands (`carbon-badge-bands-v1`: A+ < 0.10 g, A < 0.20 g, B < 0.40 g, C < 0.70 g, D < 1.00 g, F from 1.00 g), exactly as before.
- **Local estimate.** The badge computes the grams with the SWD v4 per-byte formula below and grades them on the SWD v4 scale.

The grams use the SWD v4 per-byte model (CO2.js 0.19 `perByte`, decimal GB = 10⁹ bytes):

```text
CO₂e = data_GB × (E_operational + E_embodied) × grid_intensity

E_operational = 0.055 × (1 − greenHostingFactor) + 0.059 + 0.080 kWh/GB
E_embodied = 0.012 + 0.013 + 0.081 kWh/GB
grid_intensity = 494 gCO₂e/kWh
```

`data_GB` uses `bytes / 1,000,000,000`. In estimate mode, `green-host="true"` is ignored and does not change `greenHostingFactor` (always 0 in local estimate mode). See the [full reference](docs/reference.md) for the complete contract.

## Privacy and trust

URL query parameters and fragments are never retained in badge identity, requests, cache keys or event URLs. The removed `allow-query` attribute is ignored. The page pathname is still visible to an explicitly selected remote API: never use those modes for private pages.

“Published” describes the source of a snapshot, not domain ownership, independent verification or certification. `originMatched` only reports an API placement check; it is `null` when absent or not obtained over the network. No missing proof URL is manufactured from a public ID.

## Events

| Event | When |
| --- | --- |
| `cometweb:badge-load` | Data rendered (`detail`: url, co2Grams, score, measurementSource, retrievalSource, status, formulaId, scoreModelId, published, originMatched, …) |
| `cometweb:badge-error` | Measurement failed (`detail`: sanitized `url`, `mode`, `reason`, `status`, resource visibility counts) |

```js
document.querySelector('cometweb-carbon-badge')
  ?.addEventListener('cometweb:badge-load', (event) => {
    console.log(event.detail.score, event.detail.co2Grams, event.detail.status);
  });
```

## Build and test

```bash
npm ci
npm run build
npm test
npm run typecheck
npm run typecheck:test
npm run clean && NODE_ENV=production npm run build
npm run size:check
npm run security:audit
NODE_ENV=production npm run sri
npm run pack:consumer
npm run test:e2e
npm pack --dry-run
```

Pull requests also run CodeQL and dependency review. Pushes to `main` produce a CycloneDX SBOM and an attested package artifact; the workflow does not publish to npm automatically.

For a locally running production build of the installation page, run
`BADGE_MARKETING_ORIGIN=http://127.0.0.1:4186 npm run test:marketing`.
This checks exact artifact bytes, cross-origin delivery with SRI, the EN/PL
configurator and narrow layouts in Chromium, Firefox and WebKit. It is separate
from package E2E and does not publish or deploy anything. The manually dispatched `marketing-gate.yml` workflow tests the HTTPS origin configured in the repository variable `BADGE_MARKETING_ORIGIN`. Publication requires a successful run on the exact release commit and a matching receipt no older than seven days. Stage the matching installer before running that gate; unrelated OSS pull requests do not need a live installation site.

See [CHANGELOG.md](./CHANGELOG.md) for release notes.

[MIT license](LICENSE) · [Changelog](CHANGELOG.md) · [Product page](https://cometweb.io/carbon-badge)

## Freshness, accessibility and response limits

API and snapshot modes wait until the badge is within 200 px of the viewport; use `loading="eager"` when an immediate request is required. Browsers without IntersectionObserver fetch immediately. A result with `validUntil` is rechecked at expiry; an error, revoked or expired response removes the grade. Local instances share one document URL watcher. It handles popstate/hashchange immediately and polls once per second for History API changes. SPA navigation invalidates the previous first-load result. A persisted pageshow event rechecks a restored badge, including network publication status. Background throttling can delay that check; call `reload()` for immediate invalidation. It cannot reconstruct a separate route measurement.

Set `lang="pl"` for Polish or `lang="en"` for English. Numbers and dates follow that locale; changing language or variant does not request new data. Supporting text is at least 12 px; reduced motion and forced colors are supported. The transparent minimal variant needs a matching host background. The browser suite checks all themes/variants at 200% zoom, RTL, axe rules and a nonce-based strict CSP fallback. Automated checks do not replace screen-reader user testing.

For a nonce-based `style-src`, provide the same nonce on the component, for example `<cometweb-carbon-badge nonce="SERVER_NONCE" lang="pl"></cometweb-carbon-badge>`. Generate a fresh nonce per response; do not copy the fixture nonce. Policies that forbid both constructable styles and nonce-bearing inline styles need a different integration.

Measurement URLs are limited to 4096 characters after normalization; snapshot IDs to 64 hex characters. Network responses have a 65536-byte decoded body cap and an end-to-end timeout (8 seconds in the component). Redirects are rejected. Concurrent identical GETs share a read-only envelope; distinct options and mutations do not share it. Disconnecting one badge cancels only its subscription, and the final subscriber aborts the upstream request.

See [the reference](docs/reference.md), [versioned model factors](docs/model-factors.json) and [provider response schema](docs/api-response.schema.json). The schema describes the producer contract; the consumer retains documented legacy compatibility. This repository has not established acceptance against the deployed backend for this candidate.

The [security boundaries](docs/security-boundaries.md) describe trusted inputs, failure behavior and verification limits. Python serializer and URL-identity fixtures live in `docs/fixtures/`; they use synthetic data and contain no customer records.
