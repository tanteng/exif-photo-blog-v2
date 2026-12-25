import { NextResponse } from 'next/server';
import { getPhotoSearchIndex } from '@/photo/query';

/**
 * GET /api/search-index
 *
 * Build-time generated, public search index for the Cmd+K menu. Replaces the
 * former keyword search, which ran an unindexed `ILIKE` scan against Postgres
 * on every keystroke and was reachable without authentication.
 *
 * `force-static` makes Next.js run this once during `next build` and emit the
 * JSON as a prerendered artifact under `.next/server/app/api/search-index`,
 * so requests never touch the database. This matters for deployment: deploy.sh
 * builds in a separate directory and only moves `.next` back into place, so
 * anything written to `public/` at build time would be discarded.
 *
 * The response contains title/caption/tags of public photos — the same text
 * already rendered into each photo's detail page HTML. Hidden photos are
 * excluded by the query.
 */

export const dynamic = 'force-static';

export async function GET() {
  try {
    const index = await getPhotoSearchIndex();
    return NextResponse.json(index, {
      headers: {
        // Revalidate hourly at the CDN edge; content only changes on deploy,
        // and deploy.sh purges the whole host anyway.
        'Cache-Control': 'public, max-age=3600, s-maxage=3600',
      },
    });
  } catch (error) {
    console.error('[api/search-index] Error:', error);
    return NextResponse.json([], { status: 500 });
  }
}
