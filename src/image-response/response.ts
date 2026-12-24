import { ImageResponse } from 'next/og';
import sharp from 'sharp';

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
 *
 * satori only emits PNG, which averages ~1.04MB per 1080x608 OG image
 * (909 photos ≈ 940MB in `.next`, plus the same again in every retained
 * `.next-old` snapshot, plus nginx's `og_cache`). Re-encoding to JPEG at
 * q85 brings the same image to ~143KB (-89%) with no visible loss, which
 * shrinks disk, nginx cache, CDN transfer and crawler download alike.
 * Verified: OG output is fully opaque (alpha min/max 255/255), so dropping
 * the alpha channel is safe. JPEG rather than WebP for crawler compatibility.
 *
 * Re-encoding failures fall back to the original PNG so a transient sharp
 * error can never blank out a share image.
 */
const JPEG_QUALITY = 85;

export const ImageResponseWithContentLength = async (
  ...args: ConstructorParameters<typeof ImageResponse>
) => {
  const imageResponse = new ImageResponse(...args);

  const png = await imageResponse.arrayBuffer();

  let body: BodyInit = png;
  let contentType = 'image/png';

  try {
    const jpeg = await sharp(Buffer.from(png))
      .jpeg({ quality: JPEG_QUALITY, mozjpeg: true })
      .toBuffer();
    body = new Uint8Array(jpeg);
    contentType = 'image/jpeg';
  } catch (error) {
    console.error('Error re-encoding OG image to JPEG, serving PNG', error);
  }

  const headers = new Headers(imageResponse.headers);
  headers.set('Content-Type', contentType);
  headers.set('Content-Length', String(body.byteLength));

  return new Response(body, {
    status: imageResponse.status,
    statusText: imageResponse.statusText,
    headers,
  });
};
