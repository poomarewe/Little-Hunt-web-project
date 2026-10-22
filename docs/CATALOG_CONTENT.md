# Catalog content

`server/seed-assets/product-details.json` contains the 50 authored sample product profiles, aligned with the photo order in `catalog.json`. Names, baht prices, dimensions, capacities and descriptions are realistic demonstration content, not verified specifications from the photographers or manufacturers. Photo credits are appended from the original manifest. Review specifications against actual stock before using the catalog for real sales.

Fresh database seeds use these profiles. Seeding still preserves existing product edits.

To preview updates to existing products:

```powershell
npm run catalog:refresh -w server
```

To save an intentionally reviewed refresh:

```powershell
npm run catalog:refresh -w server -- --apply
```

The command updates products matched by their bundled photo URL and leaves unrelated uploads alone. It keeps product IDs, SKUs and photo URLs, retains the brand on custom-SKU products, and updates names, descriptions, prices and categories in one transaction. Existing order snapshots are not rewritten. Before applying, it saves the prior product records to a timestamped `docs/catalog-before-refresh-*.json` backup. These backups are gitignored. The refresh is an explicit maintenance operation and never runs during deployment.
