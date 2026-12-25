import { NextRequest, NextResponse } from 'next/server';
import { auth } from '@/auth/server';
import { getPhotos } from '@/photo/query';
import { getPhotosCached } from '@/photo/cache';
import { PhotoQueryOptions, areOptionsSensitive } from '@/db';

/**
 * JSON API for photo fetching. Supports two methods:
 *
 * GET  /api/photos?q=<URL-encoded JSON PhotoQueryOptions>
 *      Cacheable by CDN (EdgeOne). URL is the cache key.
 *
 * POST /api/photos
 *      Body: JSON-serialized PhotoQueryOptions
 *      Fallback for browsers that need JSON body (legacy).
 *
 * Returns: Photo[] as JSON
 */

function parseOptions(raw: Record<string, unknown>): PhotoQueryOptions {
  const { query: _query, ...rest } = raw;
  return {
    ...rest,
    takenBefore: rest.takenBefore
      ? new Date(rest.takenBefore as string) : undefined,
    takenAfterInclusive: rest.takenAfterInclusive
      ? new Date(rest.takenAfterInclusive as string) : undefined,
    updatedBefore: rest.updatedBefore
      ? new Date(rest.updatedBefore as string) : undefined,
  } as PhotoQueryOptions;
}

// Keyword search is admin-only (photo chooser in admin forms). This endpoint
// is public, so reject `query` outright: it would otherwise allow anyone to
// run an unindexed ILIKE scan across every photo row.
const hasQuery = (raw: unknown) =>
  typeof raw === 'object' && raw !== null &&
  (raw as Record<string, unknown>).query !== undefined &&
  (raw as Record<string, unknown>).query !== null;

async function handleRequest(options: PhotoQueryOptions) {
  if (areOptionsSensitive(options)) {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        { error: 'Unauthorized' },
        { status: 401 },
      );
    }
  }

  const photos = areOptionsSensitive(options)
    ? await getPhotos(options)
    : await getPhotosCached(options);

  // Public responses get a Cache-Control header so EdgeOne can cache them.
  // Sensitive responses (admin-only) must not be cached.
  if (!areOptionsSensitive(options)) {
    return NextResponse.json(photos, {
      headers: {
        'Cache-Control': 'public, max-age=300, s-maxage=300',
      },
    });
  }

  return NextResponse.json(photos);
}

export async function GET(request: NextRequest) {
  try {
    const q = request.nextUrl.searchParams.get('q');
    if (!q) {
      return NextResponse.json(
        { error: 'Missing "q" query parameter' },
        { status: 400 },
      );
    }
    const raw = JSON.parse(q);
    if (hasQuery(raw)) {
      return NextResponse.json(
        { error: 'Keyword search is not available on this endpoint' },
        { status: 400 },
      );
    }
    return handleRequest(parseOptions(raw));
  } catch (error) {
    console.error('[api/photos GET] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    if (hasQuery(body)) {
      return NextResponse.json(
        { error: 'Keyword search is not available on this endpoint' },
        { status: 400 },
      );
    }
    return handleRequest(parseOptions(body));
  } catch (error) {
    console.error('[api/photos POST] Error:', error);
    return NextResponse.json(
      { error: 'Internal server error' },
      { status: 500 },
    );
  }
}
