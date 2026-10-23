# Local performance review — 23 October 2026

Changes are local and have not been pushed. Baseline source: commit `71ba426`.

## What changed

- The catalog and shared navigation remain available immediately. Account, cart/orders, administration, product details, and information pages load their JavaScript when opened.
- Product details moved to a separate file so importing the catalog does not import the detail page too.
- Route loading has an accessible loading state. A failed page download offers a reload action while leaving navigation usable.
- A cart read now retrieves its header, ordered items, quantity, and exact decimal total in one database statement. Member draft lookup is included in that same statement.
- Transactions, member/cart locks, ownership checks, immutable purchase snapshots, authentication, rate limits, and database pool limits are preserved. No schema migration is required.

## Measured results

| Measurement | Before | After |
| --- | ---: | ---: |
| Initial JavaScript, uncompressed | 510,977 bytes | 305,425 bytes |
| Initial JavaScript, gzip | 134,388 bytes | 96,053 bytes |
| Authenticated nonempty cart GET: SQL statements including authentication | 5 | 2 |
| Authenticated order GET: SQL statements including authentication | 4 | 2 |
| Checkout: statements including authentication and transaction control | 12 | 10 |
| All statements in 85 complete shopping journeys | 5,610 | 4,505 |
| Simulated mobile first contentful paint, median of 5 | 1,684 ms | 1,408 ms |
| Simulated mobile first card plus fonts ready, median of 5 | 2,213 ms | 1,951 ms |

Initial JavaScript fell 40.2% before compression and 28.5% after gzip. The HTTP exercise used 19.7% fewer SQL statements. The mobile fixture's median first contentful paint improved 16.4%; its card-and-font readiness improved 11.8%.

These are different measurements, not an overall production speedup claim. Code splitting defers downloads rather than removing every deferred byte. A customer who opens every page will eventually download additional chunks.

## HTTP exercise

Both versions ran the same stages: 10, 25, then 50 concurrent simulated shoppers, each completing one journey. Each version executed 1,020 requests and created exactly 85 confirmed test orders with zero failed journeys. Every journey covered browsing, searching, product details, sign-in, adding two products, cart reading, quantity updates, checkout, order reading, duplicate-checkout rejection, and an empty draft afterward. Exact decimal totals were asserted, including `19.95 × 2 + 0.10 × 3 = 40.20`.

The runner creates an in-memory PGlite database, seeds its own test accounts and products, and exercises the real Express routes over loopback HTTP. It never uses the running app's database or saved accounts. Its per-request SQL counter includes authentication and transaction statements. Authentication uses the existing bcrypt cost of 11. HTTP rate limiting is disabled only inside this disposable exercise, so all simulated users can share one local IP.

PGlite uses a serialized single connection in this harness. This checks correctness under overlapping requests and provides repeatable statement counts; it does not reproduce PostgreSQL multi-connection contention, production network latency, serverless scaling, or production pool saturation. Pauses are accelerated to 300–500 ms. This is not evidence of a 50-user production capacity limit or guarantee.

Overall elapsed time barely changed (50-user stage: 11,140 ms before, 11,009 ms after). Simultaneous bcrypt sign-ins dominate the tail latency; there was no reduction in password hashing strength. Individual endpoint timings also vary between runs, so SQL counts and payload sizes are stronger evidence than a single endpoint latency comparison. No pool-size increase was made without production pool-wait measurements.

## Browser checks

The built production client was checked in headless Chromium with an isolated mocked API, so no real account or order was modified. Verified:

- The guest shop downloads no account, cart/orders, or admin route chunk.
- Guest cart access redirects to sign-in; registration and sign-in navigation work.
- A product detail route downloads on demand and Add to Cart works after sign-in.
- Mobile quantities/totals update, summary expands, the total toggle stays transparent, and checkout remains above bottom navigation.
- Checkout confirmation opens order details with the expected quantity and total.
- The profile route loads at desktop width; no horizontal overflow or uncaught browser error was observed.
- A separate component test simulates a failed route import, verifies the recovery message, and navigates successfully back to the catalog.

Cold page loading used five alternating baseline/optimized pairs, with a new browser context for every run. Settings: 390 × 844 viewport, 100 ms simulated latency, 1.5 Mbps download, and 4× CPU slowdown. Both builds used the same fixed product/API fixture and local Vite preview. Preview transfers JavaScript without gzip in this exercise; the gzip measurements above are separate. Real product-image transfers and real database response times are excluded. These are laboratory measurements, not collected customer web vitals.

## Repeat the measurements

From the repository root, build before measuring the bundle:

```powershell
npm run build -w client -- --manifest
npm run perf:bundle -- review
npm run perf:load -- review
```

The commands write `review-bundle.json` and `review-load.json` into this directory. Use a new label to preserve the recorded baseline and optimized results. Running the baseline label on modified source does not restore the old code. The original measurements are kept in the adjacent JSON files, including the mobile-loading samples and browser-check results.

Run `npm test` and `npm run build` for the complete regression and build checks. A staging test against a separate real PostgreSQL database would be needed before making production concurrency claims.
