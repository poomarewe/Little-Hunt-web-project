import { readdir, readFile } from 'node:fs/promises';
import path from 'node:path';
import { env } from '../config/env.js';
import { supabaseImageStorage } from '../services/image-storage.js';
try {
  const files = (await readdir(env.uploadDir)).filter(
    (file) =>
      /^[a-zA-Z0-9][a-zA-Z0-9_-]*\.webp$/.test(file) &&
      !/^(unsplash-\d+|demo-[1-7])\.webp$/.test(file),
  );
  if (!process.argv.includes('--apply'))
    console.log(
      `${files.length} local custom photos found. Nothing uploaded. Run with --apply after configuring Supabase Storage to copy them.`,
    );
  else {
    if (!env.supabaseUrl || !env.supabaseKey || !env.supabaseBucket) throw new Error('config');
    const storage = supabaseImageStorage(env.supabaseUrl, env.supabaseKey, env.supabaseBucket);
    let copied = 0,
      skipped = 0;
    for (const file of files) {
      if (await storage.read(file)) {
        skipped++;
        continue;
      }
      await storage.save(file, await readFile(path.join(env.uploadDir, file)));
      copied++;
    }
    console.log(
      `Migration complete: ${copied} copied, ${skipped} already present. Local files and database records were not changed.`,
    );
  }
} catch {
  console.error(
    'Image migration failed. Check the upload directory and Supabase Storage configuration. No secrets have been printed.',
  );
  process.exitCode = 1;
}
