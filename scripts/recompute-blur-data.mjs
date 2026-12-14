#!/usr/bin/env node
/**
 * Recompute every photo's blurData placeholder into the new compact format
 * (16px wide, quality 35, NO EXIF metadata).
 *
 * Background (2026-12-14 perf investigation):
 *   The old generateBase64() called .withMetadata(), which embedded ~20KB of
 *   EXIF into every blur placeholder. Photo detail pages serialize ~27 Photo
 *   objects into the RSC navigation payload, so a single click shipped
 *   ~700KB of base64 blur data. Stripping EXIF + shrinking to 16px cuts each
 *   placeholder from ~24KB to ~0.4KB.
 *
 * This script derives the new placeholder FROM THE EXISTING blurData (which
 * is already a blurred JPEG of the photo) — no need to re-download originals
 * from COS. Visually identical, vastly cheaper.
 *
 * Usage (run ON the server, inside /opt/exif-photo-blog so .env + deps load):
 *   node --env-file=.env scripts/recompute-blur-data.mjs --dry-run
 *   node --env-file=.env scripts/recompute-blur-data.mjs           # real run
 *   node --env-file=.env scripts/recompute-blur-data.mjs --limit 20
 *
 * Safe by design:
 *   - --dry-run reports sizes; no downloads, no DB writes.
 *   - Only updates rows whose blur_data starts with a data:image/jpeg URI.
 *   - Idempotent: already-compact placeholders (<=1KB) are skipped.
 */

import { Pool } from 'pg';
import sharp from 'sharp';

const DRY_RUN = process.argv.includes('--dry-run');
const limitArg = process.argv.indexOf('--limit');
const LIMIT = limitArg !== -1 ? parseInt(process.argv[limitArg + 1], 10) : 0;

const IMAGE_WIDTH_BLUR = 16;
const QUALITY = 35;
const SKIP_IF_B64_LEN_BELOW = 1500; // already compact -> skip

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

const recompute = async b64 => {
  const raw = Buffer.from(b64.split(',')[1], 'base64');
  const out = await sharp(raw)
    .resize(IMAGE_WIDTH_BLUR)
    .modulate({ saturation: 1.15 })
    .blur(1)
    .toFormat('jpeg', { quality: QUALITY })
    .toBuffer();
  return { data: `data:image/jpeg;base64,${out.toString('base64')}`, bytes: out.length };
};

(async () => {
  const where = `blur_data IS NOT NULL AND blur_data LIKE 'data:image/jpeg;base64,%'`;
  const { rows } = await pool.query(
    `SELECT id, length(blur_data) AS b64_len, blur_data FROM photos
     WHERE ${where}
     ORDER BY length(blur_data) DESC
     ${LIMIT ? `LIMIT ${LIMIT}` : ''}`,
  );
  console.log(`Found ${rows.length} photos with blur_data${DRY_RUN ? ' (DRY RUN)' : ''}`);

  let before = 0, after = 0, updated = 0, skipped = 0, failed = 0;

  for (const { id, b64_len, blur_data } of rows) {
    if (b64_len <= SKIP_IF_B64_LEN_BELOW) {
      skipped++;
      continue;
    }
    try {
      const { data, bytes } = await recompute(blur_data);
      before += b64_len;
      after += data.length;
      if (!DRY_RUN) {
        await pool.query('UPDATE photos SET blur_data = $1 WHERE id = $2', [data, id]);
        updated++;
      }
      if (rows.length <= 30 || updated % 100 === 0) {
        console.log(`  ${id}: ${b64_len} -> ${data.length} b64 chars (${bytes} bytes jpeg)`);
      }
    } catch (e) {
      failed++;
      console.warn(`  ${id}: FAILED: ${e.message}`);
    }
  }

  console.log(`\nSkipped (already compact): ${skipped}`);
  console.log(`Failed: ${failed}`);
  console.log(`Total base64 chars: ${before} -> ${after} (${(before / after).toFixed(1)}x smaller)`);
  console.log(DRY_RUN
    ? `DRY RUN complete — no DB writes. Would update ${rows.length - skipped - failed} rows.`
    : `Done. Updated ${updated} rows.`);
  await pool.end();
})().catch(e => {
  console.error(e);
  process.exit(1);
});
