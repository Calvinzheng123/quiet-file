# Static deployment
The local build requires no hosted backend. Estimated incremental hosting charge is $0 within [Cloudflare Pages Free limits](https://developers.cloudflare.com/pages/platform/limits/) of 500 builds per month, 20,000 files and 25 MiB per asset. This build has 112 files including an optional offline analysis output, roughly 20 MB total, with its largest file below 7 MiB. Custom domains may cost extra. Do not publish before clearing the launch checklist.

1. Use Node 22.14 and npm ci in a clean checkout. Run npm run data followed by npm run validate. Start npm run dev and in a second terminal run npm run browser and npm run live.
2. After explicit authorization, follow [Cloudflare Pages Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/). Run the following in the checkout, selecting a unique project name if needed.

```sh
npx wrangler login
npx wrangler pages project create quiet-file --production-branch main
npx wrangler pages deploy dist --project-name quiet-file --branch main
```

3. Serve at the origin root with directory indexes, HTTPS and application/wasm. Never upload the repository root. Check /profile/, /library/, /positions/, a bookmarked story and engine loading. Keep previous deployment available for rollback. Repeat only the deploy command for future verified builds.

## Optional relay
Only after provider access is cleared, configure an existing Cloudflare-managed hostname on Pages. Copy wrangler.example.toml to a local configuration, set SITE_ORIGIN to the exact HTTPS origin and assign a unique rate limit namespace. Add a top-level routes array for only the hostname's /public-chess/* path with the matching zone_name. Keep workers_dev disabled. Deploy with npx wrangler deploy --config wrangler.toml after approval, build using QF_PROXY=1 npm run build and publish that dist. Confirm the UI discloses the relay. Test invalid routes, 429s, upstream failures and the four endpoints. The relay was unit tested only. A relay cannot guarantee upstream access.

[Workers Free](https://developers.cloudflare.com/workers/platform/limits/) lists 100,000 requests/day and 10 ms CPU per request. The [rate limit binding](https://developers.cloudflare.com/workers/runtime-apis/bindings/rate-limit/) is local and approximate. The example caps both shared traffic and each IP at 30 requests per minute per location. [Developer Platform terms](https://www.cloudflare.com/service-specific-terms-developer-platform/) allow provider throttling. No billing or deployment was activated.

## Software notices
Keep the original Inter and piece credits and site.js notices. Stockfish.js 17.1.0 lite single-thread is copied unmodified with AUTHORS and Copying.txt, loaded only on demand as a separate UCI worker. The site links the [corresponding upstream revision](https://github.com/nmrugg/stockfish.js/tree/602fd7e1a571a2be71f242942db90483731f2a1f) from the engine panel and About. Verify continuous source, build script and network availability for the precise binary under [GPLv3 section 6](https://www.gnu.org/licenses/gpl-3.0.en.html#section6) before distribution. Mirror corresponding source if necessary. Preserve the notices on every release.
