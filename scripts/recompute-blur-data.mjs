#!/usr/bin/env node
/**
 * Recompute every photo's blurData placeholder from the ORIGINAL image URL.
 *
 * Why from the original? The previous version of this script re-derived the
 * placeholder from the existing 16px blurData. Upscaling 16px -> 64px just
 * blurs an already-blurred blob and cannot restore composition. This version
 * downloads each original (via COS CI at 200px to save bandwidth) and feeds
 * it through the exact same sharp pipeline as src/photo/server.ts:blurImage.
 *
 * Background (2026-12-14 perf investigation):
 *   - Old generateBase64() embedded ~20KB EXIF via .withMetadata() in every
 *     placeholder -> detail-page RSC payload carried ~700KB of base64.
 *   - First fix: 16px/q35/no metadata, but 16px upscaled to 1000px is a color
 *     blob and made the blur -> real photo fade look abrupt.
 *   - This version: 64px/q60/blur(2)/no metadata. Recognizable composition,
 *     still ~0.8KB per placeholder (~10KB across 13 detail-page photos).
 *
 * Usage (run ON the server, inside /opt/exif-photo-blog so .env + deps load):
 *   node --env-file=.env scripts/recompute-blur-data.mjs --dry-run
 *   node --env-file=.env scripts/recompute-blur-data.mjs --dry-run --limit 20
 *   node --env-file=.env scripts/recompute-blur-data.mjs           # real run
 *   node --env-file=.env scripts/recompute-blur-data.mjs --limit 20
 *
 * Safe by design:
 *   - --dry-run downloads + generates + reports sizes, but performs NO DB writes.
 *   - Only updates rows whose blur_data starts with a data:image/jpeg URI.
 *   - Idempotent: skips rows already at ~64px size (b64 > 700 chars); pass
 *     --force to regenerate every row regardless.
 *   - Bounded concurrency (default 8) with retries, so COS isn't hammered.
 */

import { Pool } from 'pg';
import sharp from 'sharp';

const DRY_RUN = process.argv.includes('--dry-run');
const FORCE = process.argv.includes('--force');
const argValue = name => {
  const i = process.argv.indexOf(name);
  return i !== -1 ? parseInt(process.argv[i + 1], 10) : undefined;
};
const LIMIT = argValue('--limit') || 0;
const CONCURRENCY = argValue('--concurrency') || 8;
const RETRIES = 3;
const SKIP_IF_B64_LEN_ABOVE = 700; // already ~64px/q60; regenerate with --force

// Keep in sync with src/photo/server.ts:blurImage
const IMAGE_WIDTH_BLUR = 64;
const QUALITY = 60;
const SHARP_BLUR = 2;
const COS_FETCH_WIDTH = 200; // COS CI pre-scale: ~5KB vs ~1.4MB original
const COS_FETCH_QUALITY = 80;

if (!process.env.POSTGRES_URL) {
  console.error('POSTGRES_URL is not set (run with --env-file=.env)');
  process.exit(1);
}

const stripSslMode = url => url.replace(/([?&])sslmode=[^&]*&?/g, '$1').replace(/[?&]$/, '');

const pool = new Pool({
  connectionString: stripSslMode(process.env.POSTGRES_URL),
  ...(process.env.DISABLE_POSTGRES_SSL !== '1' && { ssl: true }),
  connectionTimeoutMillis: 10000,
  max: 4,
});

const fetchWithRetry = async (url, attempt = 0) => {
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return Buffer.from(await res.arrayBuffer());
  } catch (e) {
    if (attempt >= RETRIES - 1) throw e;
    await new Promise(r => setTimeout(r, 500 * (attempt + 1)));
    return fetchWithRetry(url, attempt + 1);
  }
};

// Prefer COS CI to fetch a 200px version: same source pixels, 99% less bandwidth.
// For non-COS URLs, fall back to the full original.
const sourceUrl = url => url.includes('assets.tanteng.space')
  ? `${url}?imageMogr2/auto-orient/thumbnail/${COS_FETCH_WIDTH}x/quality/${COS_FETCH_QUALITY}/strip`
  : url;

const generate = async buffer => {
  const out = await sharp(buffer)
    .resize(IMAGE_WIDTH_BLUR)
    .modulate({ saturation: 1.15 })
    .blur(SHARP_BLUR)
    .toFormat('jpeg', { quality: QUALITY })
    .toBuffer();
  return { data: `data:image/jpeg;base64,${out.toString('base64')}`, bytes: out.length };
};

(async () => {
  const { rows } = await pool.query(
    `SELECT id, url, length(blur_data) AS b64_len FROM photos
     WHERE blur_data IS NOT NULL AND blur_data LIKE 'data:image/jpeg;base64,%'
       AND url IS NOT NULL AND url <> ''
     ORDER BY id
     ${LIMIT ? `LIMIT ${LIMIT}` : ''}`,
  );
  console.log(`Found ${rows.length} photos${DRY_RUN ? ' (DRY RUN)' : ''}`);
  console.log(`Params: ${IMAGE_WIDTH_BLUR}px / q${QUALITY} / blur(${SHARP_BLUR}) / no metadata`);
  console.log(`Fetch: COS CI ${COS_FETCH_WIDTH}px pre-scale | concurrency ${CONCURRENCY}\n`);

  let before = 0, after = 0, updated = 0, skipped = 0, failed = 0, processed = 0;
  const failures = [];

  const worker = async queue => {
    while (queue.length) {
      const job = queue.shift();
      if (!job) return;
      processed++;
      const { id, url, b64_len } = job;
      if (!FORCE && b64_len > SKIP_IF_B64_LEN_ABOVE) {
        skipped++;
        if (processed <= 20) console.log(`  [${processed}/${rows.length}] ${id}: skipped (already ~64px, ${b64_len} chars)`);
        continue;
      }
      try {
        const buf = await fetchWithRetry(sourceUrl(url));
        const { data, bytes } = await generate(buf);
        before += b64_len;
        after += data.length;

        // Already at target? (e.g. re-running after a successful pass)
        if (!DRY_RUN && data !== undefined) {
          await pool.query('UPDATE photos SET blur_data = $1 WHERE id = $2', [data, id]);
          updated++;
        }
        if (processed <= 20 || processed % 100 === 0) {
          console.log(
            `  [${processed}/${rows.length}] ${id}: ${b64_len} -> ${data.length} b64 chars (${bytes}B jpeg)`,
          );
        }
      } catch (e) {
        failed++;
        failures.push(`${id}: ${e.message}`);
        console.warn(`  [${processed}/${rows.length}] ${id}: FAILED: ${e.message}`);
      }
    }
  };

  const queue = [...rows];
  await Promise.all(Array.from({ length: Math.min(CONCURRENCY, queue.length) }, () => worker(queue)));

  console.log(`\nSkipped: ${skipped}`);
  console.log(`Failed: ${failed}`);
  if (failures.length) console.log('Failures:\n' + failures.map(f => '  ' + f).join('\n'));
  console.log(`Total base64 chars: ${before.toLocaleString()} -> ${after.toLocaleString()}`);
  console.log(DRY_RUN
    ? `DRY RUN complete — no DB writes. Would update ${rows.length - failed} rows.`
    : `Done. Updated ${updated} rows.`);
  await pool.end();
  if (failed) process.exitCode = 1;
})().catch(e => {
  console.error(e);
  process.exit(1);
});
