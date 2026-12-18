import { ImageResponse } from 'next/og';

/**
 * next/og's `ImageResponse` streams its PNG body and never sets a
 * `Content-Length`, so route handlers emit `Transfer-Encoding: chunked`.
 *
 * A chunked response has no known total length, which means nginx cannot
 * answer `Range` requests against it (it falls back to `200` + full body).
 * EdgeOne does ranged origin-pull (`Range: bytes=0-1048575`), so it would
 * read one slice, abort the connection, and hand the client a truncated
 * image — the "first OG image fetch fails, second succeeds" symptom.
 *
 * Buffering the PNG and re-emitting it with an explicit `Content-Length`
 * lets nginx/EdgeOne serve and slice it correctly.
 */
export const ImageResponseWithContentLength = async (
  ...args: ConstructorParameters<typeof ImageResponse>
) => {
  const imageResponse = new ImageResponse(...args);

  const body = await imageResponse.arrayBuffer();

  const headers = new Headers(imageResponse.headers);
  headers.set('Content-Length', String(body.byteLength));

  return new Response(body, {
    status: imageResponse.status,
    statusText: imageResponse.statusText,
    headers,
  });
};
