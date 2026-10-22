# Verification - 22 October 2026

## Current automated checks

- Both TypeScript checks pass.
- Client: 43 tests pass across 8 test files.
- Server: 19 tests pass across 3 test files.
- Both production builds pass.
- GitHub Actions is configured to run type checks, tests, and builds on pushes and pull requests. Its first remote run has not happened yet.

Tests cover client search/filter/load-more behavior, navigation, live authentication validation, optimistic cart rollback, stacked notifications, order search/sorting, and loading order items on expansion. Server tests cover permissions, ownership, sessions, product/image management, checkout integrity, concurrency, and database migrations.

The repository seed is tested against a fresh disposable database: 50 products and bundled photo files are created; running it again does not duplicate products or overwrite existing product names. Tests do not connect to the live Supabase database.

## Browser observations from the redesign

Customer and admin layouts were checked at 390px, 768px, and 1440px with isolated preview data. Order history's new expandable cards and product details were checked in the desktop browser. This does not substitute for a complete final manual acceptance run after cloning/deployment.

## Upload preparation

Git excludes private environment files, runtime uploads, reference projects, original photo folders, icon archives, local catalog backups, and historical screenshots. Only selected screenshots using public/demo views are included. A scan of candidate text files found no copies of the configured private database URL/JWT secret or matching GitHub-token/private-key patterns. Pattern scanning cannot guarantee the absence of every possible secret.

No live account, product, order, or permission changes were performed for upload preparation. The README and implementation notes reflect the current application. The Thai printed user guide still needs its final screenshot/cover update.

## Presentation still to verify

- Complete member and admin browser walkthrough from a fresh clone.
- Checkout confirmation prompt and confirmed-order protection demonstration.
- Professor-accessible API documentation URL.
- Printed user guide with group names/student IDs, current screenshots, and a rehearsed 30-minute presentation.
