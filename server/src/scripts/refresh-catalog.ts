import { mkdir, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { createDatabasePool } from '../db/pool.js';
import { refreshCatalogContent } from '../services/catalog-content.js';
const db = createDatabasePool();
if (!db) throw new Error('Set DATABASE_URL before refreshing the catalog.');
const apply = process.argv.includes('--apply');
try {
  const plan = await refreshCatalogContent(db, {
    apply,
    backup: async (rows) => {
      const directory = new URL('../../../docs/', import.meta.url);
      await mkdir(directory, { recursive: true });
      const file = new URL(`catalog-before-refresh-${Date.now()}.json`, directory);
      await writeFile(file, JSON.stringify(rows, null, 2), { flag: 'wx' });
      console.log(`Backup saved: ${fileURLToPath(file)}`);
    },
  });
  console.log(
    JSON.stringify(
      plan.map(({ before, after }) => ({
        sku: before.sku,
        name: after.name,
        price: after.price,
        category: after.category,
      })),
      null,
      2,
    ),
  );
  console.log(
    `${apply ? 'Updated' : 'Previewed'} ${plan.length} products. ${apply ? 'Product IDs, SKUs, photos and order records preserved.' : 'No database records changed. Use --apply to save.'}`,
  );
} catch (error) {
  console.error('Catalog refresh failed; transaction rolled back.', {
    code: (error as { code?: string }).code,
  });
  process.exitCode = 1;
} finally {
  await db.end();
}
