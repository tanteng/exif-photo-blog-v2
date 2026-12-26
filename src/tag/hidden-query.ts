import { safelyQuery } from '@/db/query';
import { sql } from '@/platforms/postgres';

// Tags live in `photos.tags` (varchar[]) — there is no tag table. Hidden
// state is therefore stored in a side table that only holds the tags which
// are currently hidden, mirroring `albums.hidden` for albums.
//
// Hidden means "omitted from the homepage category sidebar" only. The tag
// page, its OG image and every other list stay reachable by direct link.

export const createHiddenTagsTable = () =>
  sql`
    CREATE TABLE IF NOT EXISTS hidden_tags (
      tag TEXT PRIMARY KEY,
      updated_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP,
      created_at TIMESTAMP WITH TIME ZONE DEFAULT CURRENT_TIMESTAMP
    )
  `;

export const getHiddenTags = () =>
  safelyQuery(() => sql<{ tag: string }>`
    SELECT tag FROM hidden_tags ORDER BY tag ASC
  `.then(({ rows }) => rows.map(({ tag }) => tag))
  , 'getHiddenTags');

export const isTagHidden = (tag: string) =>
  safelyQuery(() => sql<{ tag: string }>`
    SELECT tag FROM hidden_tags WHERE tag=${tag} LIMIT 1
  `.then(({ rows }) => rows.length > 0)
  , 'isTagHidden');

export const setTagHidden = (tag: string, hidden: boolean) =>
  safelyQuery(() => hidden
    ? sql`
      INSERT INTO hidden_tags (tag)
      VALUES (${tag})
      ON CONFLICT (tag) DO UPDATE SET
        updated_at=${(new Date()).toISOString()}
    `
    : sql`
      DELETE FROM hidden_tags WHERE tag=${tag}
    `
  , 'setTagHidden');

// Keeps hidden state attached to the tag when it is renamed globally,
// otherwise the new name would silently become visible again.
export const renameHiddenTag = (tag: string, updatedTag: string) =>
  safelyQuery(() => sql`
    DELETE FROM hidden_tags WHERE tag=${updatedTag}
  `.then(() => sql`
    UPDATE hidden_tags SET
      tag=${updatedTag},
      updated_at=${(new Date()).toISOString()}
    WHERE tag=${tag}
  `), 'renameHiddenTag');

export const deleteHiddenTag = (tag: string) =>
  safelyQuery(() => sql`
    DELETE FROM hidden_tags WHERE tag=${tag}
  `, 'deleteHiddenTag');
