# Implementation

## Architecture

React/TypeScript and React Router call the Express REST API through same-origin `/api` requests. PostgreSQL stores members, products, brands, categories, draft/confirmed carts, line items, and revocable authentication sessions. Migrations live in `server/migrations`.

The client uses Tailwind CSS v4, shared semantic colors, Manrope/IBM Plex Sans Thai, a delayed-expansion icon sidebar, a sticky blurred search header, and mobile bottom navigation. Login/register hide the shop navigation/footer. Account, cart, orders, and admin pages share quiet controls and thin dividers.

## Data integrity and access

Express checks the active session and current role/status for protected requests. Member identities and product prices are derived on the server. Admin access changes revoke affected sessions, and the last active administrator cannot be removed through role/status changes.

Checkout runs in a transaction with row locks and snapshots purchase names/prices. Confirmed headers and line items are protected against updates/deletes by database rules. Members can only read their own orders; admins can inspect member history.

Public catalog responses have a short client cache and detail prefetching. Cart interactions update visually immediately and roll back on errors. Confirmation waits for the server response. Order line items load on expansion.

## Assets and reproducibility

The seed reads 50 optimized demo photos and metadata from `server/seed-assets`, without requiring the original class project or live uploads. Existing SKU matches are preserved. Source/author credits are retained. Runtime uploads stay out of Git.

## Boundaries

Local uploads use the filesystem. Vercel uses an optional private Supabase Storage adapter, while image URLs stay under `/api/uploads`. See `VERCEL_DEPLOYMENT.md` for configuration and migration. No payment, shipping, inventory, password recovery, or email verification is implemented. Tests use PGlite; they do not replace production PostgreSQL/network testing.
