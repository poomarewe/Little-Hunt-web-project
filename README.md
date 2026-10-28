# Little Haunt

A responsive storefront and admin application built with React, TypeScript, Express, and PostgreSQL. A university project demonstrating REST APIs, role-based access, image uploads, and transactional purchase confirmation.

![Storefront](docs/screenshots/english-manrope-storefront.png)

## Features

- Searchable photo catalog with brand/category filters, masonry layout, and Load more.
- Product details, quantity controls, quick add, optimistic cart updates with rollback, and stacked notifications.
- Registration with live validation, login/logout, profile name and photo updates.
- Cart quantity changes, item removal, clearing, purchase confirmation, searchable/sortable order history.
- Admin product/image editing, member listing, account creation, role/status changes, and per-member purchase history.
- Unified admin workspace at `/admin`, with confirmed-order sales revenue, daily charts, recent orders, and top products for the last 7, 30, or 90 Bangkok calendar days. Sales use historical order prices and represent order values rather than collected payments.
- Server-enforced permissions, revocable sessions, immutable confirmed purchases, and stored purchase names/prices.
- Restrained white/red styling, Manrope with IBM Plex Sans Thai fallback, and selected Phosphor outline icons.

## Local setup

Requirements: Node.js **24 LTS**, npm, and a PostgreSQL database (local PostgreSQL or Supabase).

```powershell
npm ci
Copy-Item server/.env.example server/.env
```

Edit `server/.env`: set `DATABASE_URL` and a private `JWT_SECRET` of at least 32 characters. For Supabase, use its PostgreSQL session-pooler connection URI, URL-encode the database password, and prefer verified TLS. Configure `DATABASE_CA_PATH` when needed. Never use a Supabase HTTPS project URL as `DATABASE_URL`.

Generate a secret locally:

```powershell
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

Initialize your own database:

```powershell
npm run db:migrate
npm run db:seed
npm run admin:create
npm run dev
```

The admin command prompts for credentials. No default live admin account is shipped. The seed creates **50 demo products** with bundled photos and explicit sample pricing. Re-running it preserves existing products and edits. It does not copy the developer's live database, accounts, orders, or personal uploads.

- Website: http://127.0.0.1:5173/home
- Interactive API documentation: http://127.0.0.1:3000/api/docs
- OpenAPI JSON: http://127.0.0.1:3000/api/openapi.json
- API/database health: `/api/health` and `/api/health/db`

## Verification

```powershell
npm run typecheck
npm test
npm run build
```

Tests use a disposable PostgreSQL engine and temporary upload folders; they do not require production database credentials. GitHub Actions runs these checks on pushes and pull requests.

## Vercel deployment

The root `vercel.json` configures one Services project for the Vite frontend and Express API. See [the deployment guide](docs/VERCEL_DEPLOYMENT.md) for routing, Supabase Storage setup, private environment variables, existing-photo migration, and local `vercel dev -L` checks. Service names and public paths are pending owner confirmation.

## Production

`npm start` runs the built Express API. Serve `client/dist` with a React-route fallback to `index.html`, and forward `/api` to Express on the same origin. The Vite development proxy is not a production server. Configure HTTPS, `NODE_ENV=production`, allowed origins, reverse-proxy trust, database backups, and a durable `UPLOAD_DIR`. Local development stores uploads on the filesystem; Vercel uses the configured private Supabase Storage bucket.

GitHub hosts this source repository; uploading it does **not** deploy the Express/PostgreSQL application. GitHub Pages alone cannot run the backend.

## Project notes

- [Implementation](docs/IMPLEMENTATION.md)
- [Verification](docs/VERIFICATION.md)
- [Security/configuration](SECURITY.md)
- [GitHub upload checklist](docs/GITHUB_UPLOAD.md)
- [Photo credits](docs/unsplash-photo-credits.md)

The Thai user guide under `docs/` is an earlier draft and needs current screenshots and the presentation cover before printing.

## Scope and assets

Purchase confirmation records an order; it does not charge money. Payment processing, shipping, inventory, email verification, and password recovery are outside this project's current scope.

Bundled demo photos include source/author references in `server/seed-assets/catalog.json` and the photo credits. Phosphor's MIT notice and font license notices are included under `client/public/`. The full downloaded icon archive, old class-project source, original photo folder, private environment files, and runtime uploads are excluded from Git. No license for the project's own source code has been selected.
