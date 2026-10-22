# Catalog browsing

The storefront stores a shuffle seed in tab session storage. The seed survives refresh and navigation, and a new browser-tab session generates a new seed. The optional `seed` query parameter on `GET /api/products` orders products by a deterministic, parameterized hash and retains existing filters and 12-item pagination. Callers that omit the seed keep the existing creation order.

Scrolling within 600 px of the gallery's bottom automatically loads the next page, then cycles through the session's catalog again. There is no Load more button. The heading shows the number of distinct products; repeated display slots do not create products or database records. Previously fetched pages are reused for subsequent cycles, so continued browsing does not repeatedly query the database. Loading is guarded against duplicate requests, and errors pause automatic loading until the user retries. Reload to pick up catalog changes after a completed cycle.

The gallery assigns products to the shortest of three desktop columns, two tablet columns or one mobile column. Bundled photo dimensions reserve the natural image ratio before decoding. A shared intersection observer renders only nearby groups, replacing distant groups with their measured height. Focused groups remain mounted for keyboard navigation. Cached pages retain one set of product objects, while repeated groups reference those objects.

At desktop widths (1024 px and up), the page footer is hidden and its shared content appears only in the expanded navigation rail. It follows the rail's existing delayed-hover and immediate-keyboard-focus behavior. Mobile and tablet pages retain their existing footer.
