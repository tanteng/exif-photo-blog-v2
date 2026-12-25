/**
 * Build-time static search index.
 *
 * Public keyword search used to run `CONCAT(title, ' ', caption, ' ',
 * semantic_description) ILIKE '%q%'` against Postgres on every keystroke.
 * `EXPLAIN` showed a `Seq Scan on photos` — no index, and no authentication
 * (see `areOptionsSensitive`, which only inspects `hidden`).
 *
 * Instead of querying the database at request time, generate a small JSON
 * index at build time and filter it in the browser. Measured on 2026-12-25
 * with 917 photos: 201 KB raw, 52 KB gzipped. Zero origin load, and the file
 * is served from an immutable hashed path so EdgeOne can cache it forever.
 *
 * Trade-off: newly uploaded photos appear in search after the next deploy.
 */

import type { Photo } from '.';
import { parse } from 'date-fns';
import {
  DATE_FORMAT_POSTGRES,
  formatDateFromPostgresString,
} from '@/utility/date';

export type PhotoSearchIndexEntry = {
  id: string
  /** title */
  t: string
  /** caption */
  c: string
  /** tags */
  g: string[]
  /**
   * takenAtNaive, full "yyyy-MM-dd HH:mm:ss" — PhotoDate parses it with
   * DATE_FORMAT_POSTGRES, so a date-only string would render as Invalid Date
   */
  d: string
  /** aspectRatio */
  a: number
  /** url */
  u: string
  /** extension */
  e: string
  /** blurData is intentionally omitted: ~1KB/photo would triple the index */
}

/**
 * Normalizes text for substring matching, mirroring the previous
 * `ILIKE '%q%'` semantics (case-insensitive, matches anywhere in the string).
 */
export const normalizeForSearch = (text: string) =>
  text.toLocaleLowerCase();

/**
 * Matches an index entry against a query.
 *
 * Covers title, caption and tags. Tags are an addition over the old SQL
 * search, which never looked at them — searching "咖啡" or "夕阳" now works.
 *
 * The query is normalized here rather than by the caller, so this is safe to
 * call directly with raw user input.
 */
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

/**
 * Rebuilds the subset of `Photo` that result rows actually read: title,
 * date and thumbnail. `blurData` is absent (omitted from the index to keep it
 * small), so thumbnails load without a blur-up placeholder.
 */
export const photoFromSearchIndexEntry = (
  entry: PhotoSearchIndexEntry,
): Photo => {
  // entry.d is "yyyy-MM-dd HH:mm:ss" (Postgres naive); parse as local time
  const takenAt = parse(entry.d, DATE_FORMAT_POSTGRES, new Date());
  return {
    id: entry.id,
    url: entry.u,
    extension: entry.e,
    aspectRatio: entry.a,
    title: entry.t || undefined,
    caption: entry.c || undefined,
    tags: entry.g,
    takenAt,
    takenAtNaive: entry.d,
    takenAtNaiveFormatted: formatDateFromPostgresString(entry.d),
    updatedAt: takenAt,
    createdAt: takenAt,
  } as Photo;
};
