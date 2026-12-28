import { removeUrlProtocol } from '@/utility/url';
import type { NextConfig } from 'next';
import { RemotePattern } from 'next/dist/shared/lib/image-config';
import path from 'path';
import fs from 'fs';

const VERCEL_BLOB_STORE_ID = process.env.BLOB_READ_WRITE_TOKEN?.match(
  /^vercel_blob_rw_([a-z0-9]+)_[a-z0-9]+$/i,
)?.[1].toLowerCase();

const HOSTNAME_VERCEL_BLOB = VERCEL_BLOB_STORE_ID
  ? `${VERCEL_BLOB_STORE_ID}.public.blob.vercel-storage.com`
  : undefined;

const HOSTNAME_CLOUDFLARE_R2 =
  process.env.NEXT_PUBLIC_CLOUDFLARE_R2_PUBLIC_DOMAIN;

const HOSTNAME_AWS_S3 =
  process.env.NEXT_PUBLIC_AWS_S3_BUCKET &&
  process.env.NEXT_PUBLIC_AWS_S3_REGION
    // eslint-disable-next-line max-len
    ? `${process.env.NEXT_PUBLIC_AWS_S3_BUCKET}.s3.${process.env.NEXT_PUBLIC_AWS_S3_REGION}.amazonaws.com`
    : undefined;

const HOSTNAME_TENCENT_COS =
  process.env.NEXT_PUBLIC_TENCENT_COS_CUSTOM_DOMAIN
  || (process.env.NEXT_PUBLIC_TENCENT_COS_BUCKET &&
      process.env.NEXT_PUBLIC_TENCENT_COS_REGION
    ? `${process.env.NEXT_PUBLIC_TENCENT_COS_BUCKET}.cos.${process.env.NEXT_PUBLIC_TENCENT_COS_REGION}.myqcloud.com`
    : undefined);

const HOSTNAME_MINIO =
  process.env.NEXT_PUBLIC_MINIO_DOMAIN;
const MINIO_PORT =
  process.env.NEXT_PUBLIC_MINIO_PORT;
const MINIO_USE_SSL =
  process.env.NEXT_PUBLIC_MINIO_DISABLE_SSL !== '1';

const generateRemotePattern = (
  hostname: string,
  port?: string,
  useSSL = true,
): RemotePattern => ({
  protocol: useSSL ? 'https' : 'http',
  hostname: removeUrlProtocol(hostname)!,
  port,
  pathname: '/**',
});

const remotePatterns: RemotePattern[] = [
  {
    protocol: 'https',
    hostname: 'api.qrserver.com',
    port: '',
    pathname: '/v1/create-qr-code/**',
  },
];

if (HOSTNAME_VERCEL_BLOB) {
  remotePatterns.push(generateRemotePattern(HOSTNAME_VERCEL_BLOB));
}
if (HOSTNAME_CLOUDFLARE_R2) {
  remotePatterns.push(generateRemotePattern(HOSTNAME_CLOUDFLARE_R2));
}
if (HOSTNAME_AWS_S3) {
  remotePatterns.push(generateRemotePattern(HOSTNAME_AWS_S3));
}
if (HOSTNAME_MINIO) {
  remotePatterns.push(generateRemotePattern(
    HOSTNAME_MINIO,
    MINIO_PORT,
    MINIO_USE_SSL,
  ));
}
if (HOSTNAME_TENCENT_COS) {
  remotePatterns.push(generateRemotePattern(HOSTNAME_TENCENT_COS));
}

const LOCALE = process.env.NEXT_PUBLIC_LOCALE || 'en-us';
const LOCALE_ALIAS = './date-fns-locale-alias';
const LOCALE_DYNAMIC = `i18n/locales/${LOCALE}`;

const IMAGE_QUALITY =
  process.env.NEXT_PUBLIC_IMAGE_QUALITY
    ? parseInt(process.env.NEXT_PUBLIC_IMAGE_QUALITY)
    : 75;

const nextConfig: NextConfig = {
  // Increase timeout for static page generation during build (default 60s)
  staticPageGenerationTimeout: 90,
  images: {
    // Use custom loader for Tencent COS CI image processing
    // Falls back to default /_next/image for non-COS images
    loader: 'custom',
    loaderFile: './src/platforms/image-loader.ts',
    // Cap candidates at 2048w (drop the default 3840w). Large photos are
    // rendered at IMAGE_WIDTH_LARGE = 1000 CSS px, so a 3840w candidate is
    // never needed, and leaving it in lets a DPR-3 display download a 3840px
    // image for a 1000px slot.
    deviceSizes: [640, 750, 828, 1080, 1200, 1920, 2048],
    imageSizes: [200],
    qualities: [75, IMAGE_QUALITY],
    remotePatterns,
    minimumCacheTTL: 31536000,
    contentDispositionType: 'inline',
  },
  serverExternalPackages: ['exifr'],
  turbopack: {
    resolveAlias: {
      [LOCALE_ALIAS]: `@/${LOCALE_DYNAMIC}`,
    },
  },
  webpack: (config, { dev }) => {
    config.resolve.alias = {
      ...config.resolve.alias,
      [LOCALE_ALIAS]: path.resolve(__dirname, `src/${LOCALE_DYNAMIC}`),
    };

    if (!dev) {
      const compiledCss = path.resolve(
        __dirname,
        '.next/cache/tailwind.compiled.css',
      );
      if (!fs.existsSync(compiledCss)) {
        throw new Error(
          // eslint-disable-next-line max-len
          `Missing ${compiledCss}. Run "pnpm build:css" before "next build" (use "pnpm build").`,
        );
      }
      config.resolve.alias['../tailwind.css$'] = compiledCss;
    }

    return config;
  },
};

module.exports = process.env.ANALYZE === 'true'
  ? require('@next/bundle-analyzer')()(nextConfig)
  : nextConfig;
