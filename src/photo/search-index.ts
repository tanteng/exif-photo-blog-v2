// Build-time static search index.
//
// Public keyword search used to run `CONCAT(title, ' ', caption, ' ',
// semantic_description) ILIKE '%q%'` against Postgres on every keystroke.
// `EXPLAIN` showed a `Seq Scan on photos` — no index, and no authentication
// (see `areOptionsSensitive`, which only inspects `hidden`).
//
// Instead of querying the database at request time, generate a small JSON
// index at build time and filter it in the browser. Measured 2026-12-25
// with 918 photos: 218 KB raw, 56 KB gzipped. Zero origin load —
// `/api/search-index` is a `force-static` route, so EdgeOne caches it.
//
// Trade-off: newly uploaded photos appear in search after the next deploy.

import type { Photo } from '.';
import { parse } from 'date-fns';
import { DATE_FORMAT_POSTGRES } from '@/utility/date';

// Keys are abbreviated: they repeat once per photo and dominate the
// uncompressed payload.
export type PhotoSearchIndexEntry = {
  id: string
  // title
  t: string
  // caption
  c: string
  // tags
  g: string[]
  // takenAtNaive, full "yyyy-MM-dd HH:mm:ss" — PhotoDate parses it with
  // DATE_FORMAT_POSTGRES, so a date-only string would render as Invalid Date
  d: string
  // aspectRatio
  a: number
  // url
  u: string
  // blurData is intentionally omitted: ~1KB/photo would triple the index
};

// Mirrors the previous `ILIKE '%q%'` semantics: case-insensitive, matches
// anywhere in the string.
const normalizeForSearch = (text: string) =>
  text.toLocaleLowerCase();

// Covers title, caption and tags. Tags are an addition over the old SQL
// search, which never looked at them — searching "咖啡" works now.
// The query is normalized here rather than by the caller, so this is safe
// to call directly with raw user input.
export const matchesSearchIndexEntry = (
  entry: PhotoSearchIndexEntry,
  query: string,
) => {
  const queryNormalized = normalizeForSearch(query.trim());
  if (!queryNormalized) { return false; }
  return (
    normalizeForSearch(entry.t).includes(queryNormalized) ||
    normalizeForSearch(entry.c).includes(queryNormalized) ||
    entry.g.some(tag => normalizeForSearch(tag).includes(queryNormalized))
  );
};

export const searchPhotoIndex = (
  index: PhotoSearchIndexEntry[],
  query: string,
  limit?: number,
) => {
  if (!normalizeForSearch(query.trim())) { return []; }
  const matches = index.filter(entry =>
    matchesSearchIndexEntry(entry, query));
  return limit ? matches.slice(0, limit) : matches;
};

// Rebuilds only the `Photo` fields result rows read: title, date and
// thumbnail. `blurData` is absent (omitted from the index to keep it small),
// so thumbnails load without a blur-up placeholder.
export const photoFromSearchIndexEntry = (
  entry: PhotoSearchIndexEntry,
): Photo => {
  // entry.d is Postgres naive time; parse as local
  const takenAt = parse(entry.d, DATE_FORMAT_POSTGRES, new Date());
  return {
    id: entry.id,
    url: entry.u,
    aspectRatio: entry.a,
    title: entry.t || undefined,
    takenAt,
    takenAtNaive: entry.d,
  } as Photo;
};
