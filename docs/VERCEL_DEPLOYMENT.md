# Vercel Services deployment

## Services and routing (pending owner confirmation)

The root `vercel.json` defines `client` (Vite, root `client`) and `server` (Express, root `server`). `/api` and `/api/*` route to the backend with their original paths preserved. The final catch-all routes other requests to the frontend, which has explicit SPA fallbacks for the current client route families (home, products, cart, orders, profile, login, register, and admin). Static assets keep their original URLs. Add a fallback rule if a new top-level client route is introduced.

Both services are publicly routed. Authentication and role checks still protect sensitive API operations. There are no internal-only application services and no service bindings: the Vite frontend is static and the browser fetches same-origin `/api` URLs. The Express service talks to external PostgreSQL and Supabase Storage, not another Vercel service. Runtime-only binding URLs must not be embedded in the browser bundle or read during a Vite build.

## Prepare the existing Supabase project

1. Keep the existing PostgreSQL database and migration history. Deployment does not create accounts, seed a live database, or automatically run migrations.
2. Create a **private** Storage bucket. You choose the bucket name; `shop-images` is a suggested name, not a hardcoded assumption. Set its allowed MIME type to `image/webp` and an appropriate size limit (5 MB is sufficient for the normalized images).
3. The server uses the project's service-role key to upload/download. Do not add public upload policies or expose that key through `VITE_*` variables.
4. Photo URLs remain `/api/uploads/<filename>`. The server serves images to the browser using its private Storage connection. Images were already publicly viewable through these application URLs; a private bucket does not make the app's image endpoint authenticated.

## Vercel environment variables

Configure these in Vercel for the environments that should connect to this database:

| Variable | Value |
| --- | --- |
| `DATABASE_URL` | Supabase transaction-pooler URI (port 6543), with verified TLS |
| `JWT_SECRET` | Private, stable secret of at least 32 characters |
| `SUPABASE_URL` | The existing project's HTTPS URL |
| `SUPABASE_SERVICE_ROLE_KEY` | Backend-only Supabase secret key (`sb_secret_...`) or legacy `service_role` key |
| `SUPABASE_STORAGE_BUCKET` | The private bucket you created |
| `FRONTEND_ORIGINS` | Exact HTTPS origin(s) allowed to make writes, comma-separated if needed |

Vercel supplies `NODE_ENV=production` and `VERCEL=1`; do not create a binding URL variable manually. Scope live database/storage credentials deliberately: preview deployments that share them can modify the same records. A separate preview database and bucket provide isolation.

Use **Transaction pooler** from Supabase's Connect dialog for Vercel. Session pooling reserves a database connection for each connected client and can exhaust the session connection limit across warm deployments. Application transactions use a checked-out `pg` client, and the app does not use named prepared statements or session-level features, so transaction pooling supports its queries. On Vercel each process opens at most three connections, waits up to ten seconds for a connection, closes idle connections after five seconds, rotates connections after sixty seconds, and registers `attachDatabasePool` so idle connections are cleaned up before suspension. Local development keeps its five-connection pool; local migration tools can retain the session URI. The browser retries a failed GET/HEAD once after 350 ms for network failures and HTTP 500/502/503/504. Writes and permission errors are never retried automatically.

The code trusts one proxy hop only on Vercel so HTTPS same-origin checks and Secure cookies work. No broad CORS policy is added. Existing local development keeps its filesystem upload behavior when no Storage variables are set.

## Existing images

The 50 bundled catalog photos and seven legacy demo image aliases are served from versioned seed assets, so they work without copying runtime uploads or publishing a database dump.

Existing custom uploads (including profile photos) remain only on the development machine until migrated. To inspect the number without uploading:

```powershell
npm run images:migrate -w server
```

After adding the Storage variables to your local private `server/.env`, explicitly copy the custom photos:

```powershell
npm run images:migrate -w server -- --apply
```

The copy preserves filenames/URLs, skips existing objects, and does not delete local files or change database records. Run this before relying on existing custom photos on the deployed site. If a referenced custom image is missing, the UI uses its existing fallback. Never use `/tmp` as permanent image storage.

The frontend accepts up to **4 MB on Vercel** to stay below the platform request-body ceiling. Local development retains 5 MB. API image decoding/normalization remains enforced on the server.

For the upload setup, open Supabase **Storage → New bucket**, name it `shop-images` (or your chosen bucket name), leave it private, allow `image/webp`, and set the bucket file limit to 5 MB. In Vercel Production environment variables, set `SUPABASE_URL` to the project's HTTPS URL, `SUPABASE_SERVICE_ROLE_KEY` to a backend secret key from **Settings → API Keys** (or the legacy service-role key), and `SUPABASE_STORAGE_BUCKET` to the exact bucket name. Save all three, then redeploy once. Never use the publishable/anon key for this server storage client or put the secret under a `VITE_*` name. The server handles storage authorization; no public upload policy is needed.

## Local verification

Keep `"type": "module"` in both the repository root and server `package.json`. The backend entrypoint is explicitly `src/app.mts` (compiled as `app.mjs`), and its function includes the server package metadata. This prevents relying only on package-scope detection when Vercel packages the entrypoint. A deployment that reports `Cannot use import statement outside a module` for `app.js` is still using the old entrypoint or packaging.

From the repository root:

```powershell
npm ci
npm run typecheck
npm test
npm run build
npx vercel@65.0.0 dev -L
```

CLI 65.0.0 was used for the local routing check; an unpinned latest install hit an unavailable upstream dependency during verification.

`-L` runs services without linking/deploying and does not download Vercel environment variables. Configure local private environment variables when database/storage access is required. Check `/home`, a direct product URL, `/api/health`, `/api/health/db`, `/api/docs/`, Swagger CSS/JS assets, catalog photos, and a login/cart round trip.

The normal `npm run dev` workflow remains available. Its localhost Vite proxy is local development only and is not used to route deployed traffic.

## Deploy after confirmation

Push the reviewed changes, refresh the Vercel import, and import as one Services project from the repository root. Do not import only one service. Add the required environment variables and deploy. Verify that API responses are JSON rather than the SPA HTML, uploads persist after a new deployment, and direct client routes work on refresh.

An actual cloud deployment and live Storage operation need the configured project secrets and owner confirmation; automated tests use disposable databases and a mocked Storage client.

## Verified locally

`vercel dev -L` served frontend deep links as HTML, Vite JavaScript as JavaScript, the Manrope font as `font/woff2`, the API as JSON, Swagger assets as CSS/JavaScript, and bundled catalog images as WebP. Unknown API routes stayed JSON 404 responses. The Windows watcher emitted permission warnings, so hot reload on this machine is not a deployment guarantee; routing checks succeeded.

Both TypeScript checks, both production builds, and 91 tests passed (67 client, 24 server). Storage tests used a mocked private bucket client. No cloud deployment, bucket creation, live photo upload, or live database migration was performed.
